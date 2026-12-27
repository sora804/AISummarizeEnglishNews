import hashlib
import json
import subprocess
from datetime import datetime, timedelta, timezone

import pytest
import scrapy
from scrapy.http import HtmlResponse

from domain.models import Article
from infra import scraper

URL = "https://a.example/news/1"
LIST_URL = "https://www.theguardian.com/uk/business"
HTML = "<html><head><title> Title </title></head><body><p>one</p><p> two </p></body></html>"


def makeResponse(html: str, url: str = URL) -> HtmlResponse:
    return HtmlResponse(url=url, body=html, encoding="utf-8")


def makeItem(articleId: str, publishedAt: str | None) -> dict:
    # 別プロセスが出す、記事1件の辞書
    return {
        "id": articleId,
        "title": "t",
        "fetchedBody": "b",
        "summarizedBody": None,
        "publishedAt": publishedAt,
    }


def runReturning(monkeypatch, items: list[dict]) -> None:
    # 別プロセスの代わりに、決めた記事のJSONを返す
    output = json.dumps(items)
    monkeypatch.setattr(
        scraper.subprocess,
        "run",
        lambda *a, **k: subprocess.CompletedProcess(a, 0, output, ""),
    )


def parseArticle_success_test():
    article = scraper.parseArticle(makeResponse(HTML))

    articleId = hashlib.sha256(URL.encode()).hexdigest()
    assert article == Article(articleId, "Title", "one two")


def parseArticle_error_test():
    # 題名も本文も無いページは、空の項目になる(保存の可否は fetchRule が決める)
    article = scraper.parseArticle(makeResponse("<html></html>"))

    assert (article.title, article.fetchedBody) == ("", "")


def scrapeArticles_success_test(monkeypatch):
    now = datetime.now(timezone.utc)
    runReturning(
        monkeypatch,
        [
            # 1時間前の記事は取る
            makeItem("recent", (now - timedelta(hours=1)).isoformat()),
            # 30時間前の記事は捨てる
            makeItem("old", (now - timedelta(hours=30)).isoformat()),
            # 公開日時が読み取れない記事は捨てる
            makeItem("unknown", None),
        ],
    )

    # 公開日時は Article に入れない
    assert scraper.scrapeArticles(LIST_URL) == [Article("recent", "t", "b")]


def scrapeArticles_error_test(monkeypatch):
    def failToRun(*args, **kwargs):
        raise subprocess.CalledProcessError(1, args)

    monkeypatch.setattr(scraper.subprocess, "run", failToRun)
    with pytest.raises(subprocess.CalledProcessError):
        scraper.scrapeArticles(URL)

    # 出力がJSONでなければ ValueError
    monkeypatch.setattr(
        scraper.subprocess,
        "run",
        lambda *a, **k: subprocess.CompletedProcess(a, 0, "not json", ""),
    )
    with pytest.raises(ValueError):
        scraper.scrapeArticles(URL)


GUARDIAN = "https://www.theguardian.com"
LIST_HTML = """
<html><body>
  <a href="/business/2026/dec/26/first-story">one</a>
  <a href="/society/2026/dec/26/second-story">two</a>
  <a href="/business/2026/dec/26/first-story">one again</a>
  <a href="https://www.theguardian.com/business/2026/dec/25/third-story">absolute</a>
  <a href="/uk/business">not an article</a>
  <a href="/business/2026/dec/24/fourth-story#comments">with fragment</a>
  <a href="/science/video/2026/dec/24/a-video">video</a>
  <a href="/money/gallery/2026/dec/26/photos">gallery</a>
  <a href="/football/live/2026/dec/26/match-live">live</a>
</body></html>
"""


def parseArticleLinks_success_test():
    links = scraper.parseArticleLinks(makeResponse(LIST_HTML, LIST_URL))

    # 文章の記事のURLだけを、絶対URLにして、重複なく、出てきた順に返す(動画・写真集・ライブは除く)
    assert links == [
        f"{GUARDIAN}/business/2026/dec/26/first-story",
        f"{GUARDIAN}/society/2026/dec/26/second-story",
        f"{GUARDIAN}/business/2026/dec/25/third-story",
        f"{GUARDIAN}/business/2026/dec/24/fourth-story",
    ]


def parseArticleLinks_error_test():
    # 記事のリンクが無ければ空のリスト(動画だけでも空)
    html = (
        '<html><body><a href="/uk/business">x</a>'
        '<a href="/science/video/2026/dec/24/a-video">v</a></body></html>'
    )
    assert scraper.parseArticleLinks(makeResponse(html, LIST_URL)) == []


def jsonLdHtml(data: str) -> str:
    return (
        f'<html><head><script type="application/ld+json">{data}</script></head></html>'
    )


def parsePublishedAt_success_test():
    # JSON-LD の datePublished を読む(1件の辞書の形)
    html = jsonLdHtml(
        '{"@type":"NewsArticle","datePublished":"2026-12-25T17:00:53.554Z"}'
    )
    assert scraper.parsePublishedAt(makeResponse(html)) == datetime(
        2026, 12, 25, 17, 0, 53, 554000, tzinfo=timezone.utc
    )

    # JSON-LD が配列でも読む(The Guardian の記事ページの形)
    html = jsonLdHtml(
        '[{"@type":"NewsArticle","datePublished":"2026-12-26T09:00:17.000Z"},'
        '{"@type":"WebPage"}]'
    )
    assert scraper.parsePublishedAt(makeResponse(html)) == datetime(
        2026, 12, 26, 9, 0, 17, tzinfo=timezone.utc
    )

    # JSON-LD が無ければ、meta の公開日時を読む
    html = (
        '<html><head><meta property="article:published_time" '
        'content="2026-12-26T09:00:17.000Z"/></head></html>'
    )
    assert scraper.parsePublishedAt(makeResponse(html)) == datetime(
        2026, 12, 26, 9, 0, 17, tzinfo=timezone.utc
    )

    # どちらも無ければ、time タグの datetime を読む
    html = (
        '<html><body><time datetime="2026-12-25T19:26:38.720Z">x</time></body></html>'
    )
    assert scraper.parsePublishedAt(makeResponse(html)) == datetime(
        2026, 12, 25, 19, 26, 38, 720000, tzinfo=timezone.utc
    )


@pytest.mark.parametrize(
    "html",
    [
        # 公開日時が無い
        "<html></html>",
        # JSON-LD が壊れている
        jsonLdHtml("{not json"),
        # 日時の形でない
        jsonLdHtml('{"datePublished":"yesterday"}'),
        # タイムゾーンが無い(24時間の判定があいまいになるため)
        jsonLdHtml('{"datePublished":"2026-12-25T17:00:53"}'),
        # 配列の中に datePublished が無い
        jsonLdHtml('[{"@type":"WebPage"}, "text"]'),
    ],
)
def parsePublishedAt_error_test(html):
    assert scraper.parsePublishedAt(makeResponse(html)) is None


def ArticleSpider_success_test():
    spider = scraper.ArticleSpider(url=LIST_URL)

    # 一覧ページでは、記事のリンクをたどる
    requests = list(spider.parse(makeResponse(LIST_HTML, LIST_URL)))
    assert all(isinstance(request, scrapy.Request) for request in requests)
    assert [request.url for request in requests][:2] == [
        f"{GUARDIAN}/business/2026/dec/26/first-story",
        f"{GUARDIAN}/society/2026/dec/26/second-story",
    ]

    # 記事のページでは、記事と公開日時を1件出す
    html = jsonLdHtml('{"datePublished":"2026-12-25T17:00:53Z"}').replace(
        "</head>", "<title>T</title></head><body><p>body</p></body>"
    )
    items = list(spider.parseArticlePage(makeResponse(html)))
    assert len(items) == 1
    assert (items[0]["title"], items[0]["fetchedBody"]) == ("T", "body")
    assert items[0]["publishedAt"] == "2026-12-25T17:00:53+00:00"


def ArticleSpider_error_test():
    spider = scraper.ArticleSpider(url=LIST_URL)

    # 記事のリンクが無い一覧ページでは、何もたどらない
    html = '<html><body><a href="/uk/business">x</a></body></html>'
    assert list(spider.parse(makeResponse(html, LIST_URL))) == []

    # 公開日時が無い記事は、publishedAt を None にして出す(捨てるのは scrapeArticles)
    items = list(spider.parseArticlePage(makeResponse("<html><title>T</title></html>")))
    assert items[0]["publishedAt"] is None
