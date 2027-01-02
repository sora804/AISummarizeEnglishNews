import threading
from datetime import datetime, timedelta, timezone
from email.utils import format_datetime
from http.server import BaseHTTPRequestHandler, HTTPServer

import pytest

from domain.fetch import createArticleId
from domain.models import Article
from infra import rssReader

# 本物のRSSの形に合わせた、項目1件のXML(公開日時は RFC 822 形式)
ITEM_XML = (
    "<item><title>{title}</title><link>{link}</link>"
    "<description>{body}</description>{pubDate}</item>"
)
FEED_XML = '<?xml version="1.0"?><rss version="2.0"><channel><title>t</title>{items}</channel></rss>'
RECENT_HOURS = 1
OLD_HOURS = 48


def makeItem(title: str, link: str, publishedAt: datetime | None) -> str:
    # 本文は、どのテストでも同じ固定値(引数を3つ以内にするため)
    body = "Body"
    pubDate = (
        f"<pubDate>{format_datetime(publishedAt)}</pubDate>" if publishedAt else ""
    )
    return ITEM_XML.format(title=title, link=link, body=body, pubDate=pubDate)


def makeFeed(*items: str) -> str:
    return FEED_XML.format(items="".join(items))


def hoursAgo(hours: int) -> datetime:
    return datetime.now(timezone.utc) - timedelta(hours=hours)


@pytest.fixture
def feedServer():
    """
    決めたRSSを返す、手元のHTTPサーバー(外部サイトを呼ばないため)。/feed はRSS、それ以外は404
    """

    state = {"feedText": ""}

    class Handler(BaseHTTPRequestHandler):
        def do_GET(self):
            if self.path != "/feed":
                self.send_response(404)
                self.end_headers()
                return
            self.send_response(200)
            self.send_header("Content-Type", "application/rss+xml; charset=utf-8")
            self.end_headers()
            self.wfile.write(state["feedText"].encode("utf-8"))

        def log_message(self, *args):
            pass

    server = HTTPServer(("127.0.0.1", 0), Handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    state["baseUrl"] = f"http://127.0.0.1:{server.server_port}"
    yield state
    server.shutdown()
    server.server_close()


def parseRssEntries_success_test():
    publishedAt = hoursAgo(RECENT_HOURS)
    feedText = makeFeed(makeItem("Title A", "https://a.example/1", publishedAt))

    entries = rssReader.parseRssEntries(feedText)

    assert len(entries) == 1
    assert entries[0]["title"] == "Title A"
    assert entries[0]["body"] == "Body"
    assert entries[0]["url"] == "https://a.example/1"
    # 公開日時はタイムゾーン付き
    assert entries[0]["publishedAt"].tzinfo is not None
    assert abs(entries[0]["publishedAt"] - publishedAt) < timedelta(seconds=1)


def parseRssEntries_missing_fields_test():
    # 公開日時が無い項目は None。題名や本文が無い項目は空文字(保存の可否は domain が決める)
    feedText = makeFeed(
        makeItem("Title", "https://a.example/1", None),
        "<item><link>https://a.example/2</link></item>",
    )

    entries = rssReader.parseRssEntries(feedText)

    assert entries[0]["publishedAt"] is None
    assert (entries[1]["title"], entries[1]["body"]) == ("", "")


@pytest.mark.parametrize("feedText", ["", "not xml", "<html><body>x</body></html>"])
def parseRssEntries_error_test(feedText):
    with pytest.raises(ValueError):
        rssReader.parseRssEntries(feedText)


def fetchRssArticles_success_test(feedServer):
    link = "https://a.example/recent"
    feedServer["feedText"] = makeFeed(
        makeItem("Recent", link, hoursAgo(RECENT_HOURS)),
        makeItem("Old", "https://a.example/old", hoursAgo(OLD_HOURS)),
    )

    articles = rssReader.fetchRssArticles(feedServer["baseUrl"] + "/feed")

    # 24時間以内の記事だけ。idは記事のURLのハッシュ
    assert articles == [Article(createArticleId(link), "Recent", "Body")]


def fetchRssArticles_skips_unreadable_time_test(feedServer):
    # 公開日時が読み取れない項目は飛ばす
    feedServer["feedText"] = makeFeed(makeItem("NoTime", "https://a.example/1", None))

    assert rssReader.fetchRssArticles(feedServer["baseUrl"] + "/feed") == []


def fetchRssArticles_error_test(feedServer):
    # RSSの取得に失敗(404)すれば、通信の例外(OSErrorの仲間)
    with pytest.raises(OSError):
        rssReader.fetchRssArticles(feedServer["baseUrl"] + "/missing")


def parseRssEntries_strips_query_test():
    # 記事のURLの「?」以降(計測用のパラメータ)は除く。同じ記事のURLを1つにそろえるため
    feedText = makeFeed(
        makeItem(
            "Title",
            "https://a.example/1?at_medium=RSS&amp;at_campaign=rss",
            hoursAgo(RECENT_HOURS),
        )
    )

    assert rssReader.parseRssEntries(feedText)[0]["url"] == "https://a.example/1"


def fetchRssArticles_id_ignores_query_test(feedServer):
    # 「?」以降があってもなくても、同じ記事は同じid
    feedServer["feedText"] = makeFeed(
        makeItem(
            "Recent",
            "https://a.example/1?at_medium=RSS&amp;at_campaign=rss",
            hoursAgo(RECENT_HOURS),
        )
    )

    articles = rssReader.fetchRssArticles(feedServer["baseUrl"] + "/feed")

    assert articles[0].id == createArticleId("https://a.example/1")


def fetchRssArticles_skips_video_test(feedServer):
    # 動画のページの項目は飛ばし、記事のページの項目だけ返す
    articleLink = "https://a.example/news/articles/1"
    feedServer["feedText"] = makeFeed(
        makeItem("Video", "https://a.example/news/videos/1", hoursAgo(RECENT_HOURS)),
        makeItem("Article", articleLink, hoursAgo(RECENT_HOURS)),
    )

    articles = rssReader.fetchRssArticles(feedServer["baseUrl"] + "/feed")

    assert [article.title for article in articles] == ["Article"]
