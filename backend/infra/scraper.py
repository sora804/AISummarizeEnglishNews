import hashlib
import json
import logging
import re
import subprocess
import sys
from dataclasses import asdict
from datetime import datetime, timezone
from urllib.parse import urlparse

import scrapy
from scrapy.crawler import CrawlerProcess
from scrapy.http import Response

from domain.fetch import isWithinFetchWindow
from domain.models import Article

# 取得先の負荷を抑える設定(設計書7章)
RETRY_TIMES = 2
DOWNLOAD_DELAY = 1.0
ROBOTSTXT_OBEY = True
# 別プロセスの取得を打ち切る秒数
SCRAPE_TIMEOUT_SECONDS = 120
# 記事のURLの形(The Guardian の記事は /<分野>/<年>/<月>/<日>/<見出し>)
ARTICLE_PATH_PATTERN = re.compile(r"^/(?:[a-z0-9-]+/)+\d{4}/[a-z]{3}/\d{2}/[a-z0-9-]+$")
# 文章の記事ではないページ(動画、写真集、音声、ライブ更新)。URLにこの区切りがあれば取らない
NON_ARTICLE_PATH_SEGMENTS = frozenset({"video", "gallery", "audio", "live", "picture"})


def parseArticle(response: Response) -> Article:
    """
    取得したページから記事を1件作る。idはURLのハッシュ(サイトの記事idが無いため)
    @param response: Scrapyが取得したページ
    @return: 記事。題名や本文が取れなければ空文字になる(保存の可否は domain が決める)
    """

    # 題名と本文を取り出す
    title = (response.css("title::text").get() or "").strip()
    paragraphs = [text.strip() for text in response.css("p::text").getall()]
    body = " ".join(text for text in paragraphs if text)

    # URLのハッシュをidにする
    articleId = hashlib.sha256(response.url.encode("utf-8")).hexdigest()
    return Article(articleId, title, body)


def parseArticleLinks(response: Response) -> list[str]:
    """
    一覧ページから、記事のURLを集める
    @param response: Scrapyが取得した一覧ページ
    @return: 記事のURL(絶対URL、重複なし、出てきた順)。無ければ空のリスト
    """

    links: list[str] = []
    for href in response.css("a::attr(href)").getall():
        # 絶対URLにし、ページ内の位置(#以降)は外す
        url = response.urljoin(href).split("#")[0]

        # 記事の形でない、文章の記事でない、または既に集めたURLは飛ばす
        path = urlparse(url).path
        if not ARTICLE_PATH_PATTERN.match(path) or url in links:
            continue
        if NON_ARTICLE_PATH_SEGMENTS.intersection(path.split("/")):
            continue
        links.append(url)
    return links


def parsePublishedAt(response: Response) -> datetime | None:
    """
    記事のページから、公開日時を取り出す
    @param response: Scrapyが取得した記事のページ
    @return: タイムゾーン付きの公開日時。読み取れなければNone
    """

    # 候補を集める。JSON-LD の datePublished、meta の公開日時、time タグの順(time は更新日時のことがあるため最後)
    candidates: list[str] = []
    for script in response.css('script[type="application/ld+json"]::text').getall():
        try:
            data = json.loads(script)
        except ValueError:
            continue
        # JSON-LD は、1件(辞書)の場合と、複数(配列)の場合がある
        entries = data if isinstance(data, list) else [data]
        candidates.extend(
            entry["datePublished"]
            for entry in entries
            if isinstance(entry, dict) and isinstance(entry.get("datePublished"), str)
        )
    candidates.extend(
        response.css('meta[property="article:published_time"]::attr(content)').getall()
    )
    candidates.extend(response.css("time::attr(datetime)").getall())

    # タイムゾーン付きの日時として読めた、最初の候補を返す
    for text in candidates:
        try:
            publishedAt = datetime.fromisoformat(text)
        except ValueError:
            continue
        if publishedAt.tzinfo is not None:
            return publishedAt
    return None


class ArticleSpider(scrapy.Spider):
    """
    引数で受け取ったURLの記事を取得する(URLを固定で書かない)
    """

    name = "article"
    custom_settings = {
        "RETRY_TIMES": RETRY_TIMES,
        "DOWNLOAD_DELAY": DOWNLOAD_DELAY,
        "ROBOTSTXT_OBEY": ROBOTSTXT_OBEY,
    }

    def __init__(self, url: str, **kwargs) -> None:
        """
        取得先URLを開始URLにする
        @param url: 取得先URL
        @param kwargs: Scrapyに渡す追加の引数
        @return: なし
        """

        super().__init__(**kwargs)
        self.start_urls = [url]

    def parse(self, response: Response):
        """
        一覧ページの、記事のリンクをたどる
        @param response: Scrapyが取得した一覧ページ
        @return: 記事のページへのリクエスト
        """

        for link in parseArticleLinks(response):
            yield response.follow(link, callback=self.parseArticlePage)

    def parseArticlePage(self, response: Response):
        """
        記事のページから、記事と公開日時を1件出す
        @param response: Scrapyが取得した記事のページ
        @return: 記事の辞書(Article の項目と publishedAt)
        """

        # 公開日時は、24時間の判定のためだけに付ける(Article には入れない)
        publishedAt = parsePublishedAt(response)
        item = asdict(parseArticle(response))
        item["publishedAt"] = publishedAt.isoformat() if publishedAt else None
        yield item


def runSpider(url: str) -> list[dict]:
    """
    Scrapyで1つのURLを取得する(1プロセスで1回だけ呼べる)
    @param url: 取得先URL
    @return: 記事の辞書の一覧
    """

    items: list[dict] = []

    # 取得した記事を集める。Scrapyのシグナルは弱参照なので、変数に持たせて回収を防ぐ
    def collectItem(item, **kwargs) -> None:
        """
        取得した記事を一覧に足す
        @param item: 取得した記事の辞書
        @param kwargs: Scrapyのシグナルが渡す追加の引数(使わない)
        @return: なし
        """

        items.append(item)

    process = CrawlerProcess()
    crawler = process.create_crawler(ArticleSpider)
    crawler.signals.connect(collectItem, signal=scrapy.signals.item_scraped)
    process.crawl(crawler, url=url)
    process.start()
    return items


def scrapeArticles(url: str) -> list[Article]:
    """
    別プロセスでScrapyを動かし、URLの記事を取る(Twisted reactorを再起動できないため)
    @param url: 取得先URL
    @return: 公開が24時間以内の記事の一覧。一覧ページの取得に失敗すれば例外
    """

    # 別プロセスを動かし、標準出力のJSONを受け取る
    result = subprocess.run(
        [sys.executable, "-m", "infra.scraper", url],
        capture_output=True,
        text=True,
        # 子プロセスのログの文字コードが環境で違っても、読み取りで落ちないようにする
        encoding="utf-8",
        errors="replace",
        check=True,
        timeout=SCRAPE_TIMEOUT_SECONDS,
    )

    # 公開が24時間以内の記事だけ残す。公開日時が読めない記事は飛ばす
    now = datetime.now(timezone.utc)
    articles: list[Article] = []
    for item in json.loads(result.stdout):
        publishedAt = item.pop("publishedAt", None)
        if publishedAt is None:
            logging.info("公開日時が読めないため飛ばします: id=%s", item.get("id"))
            continue
        if not isWithinFetchWindow(datetime.fromisoformat(publishedAt), now):
            continue
        articles.append(Article(**item))
    return articles


if __name__ == "__main__":
    # 別プロセスの入口。取得した記事をJSONで標準出力に書く。
    # ASCII だけで書く(親プロセスとの文字コードの違いで、読み取りに失敗しないため)
    print(json.dumps(runSpider(sys.argv[1])))
