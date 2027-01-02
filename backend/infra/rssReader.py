import logging
import urllib.request
import xml.etree.ElementTree as ElementTree
from datetime import datetime, timezone
from email.utils import parsedate_to_datetime
from urllib.parse import urlsplit

from domain.fetch import createArticleId, isArticlePageUrl, isWithinFetchWindow
from domain.models import Article

# RSSの取得を打ち切る秒数
FETCH_TIMEOUT_SECONDS = 30
# 取得先に送る名前(特定の個人や環境を含めない)
USER_AGENT = "AISummarizeEnglishNews-RssReader"


def parsePublishedAt(pubDateText: str) -> datetime | None:
    """
    RSSの公開日時(RFC 822形式)を、タイムゾーン付きの日時にする
    @param pubDateText: pubDate の文字列。無ければ空文字
    @return: タイムゾーン付きの日時。読めなければNone(タイムゾーンが無ければUTCとみなす)
    """

    # 空、または形が違うものは読めない
    try:
        publishedAt = parsedate_to_datetime(pubDateText)
    except (TypeError, ValueError):
        return None

    # タイムゾーンが無いものはUTCとみなす(判定がずれないよう、必ず付ける)
    if publishedAt.tzinfo is None:
        return publishedAt.replace(tzinfo=timezone.utc)
    return publishedAt


def removeQuery(url: str) -> str:
    """
    URLの「?」以降(計測用のパラメータなど)を除く
    @param url: 記事のURL
    @return: クエリ文字列を除いたURL。空文字はそのまま空文字
    """

    # 同じ記事のURLを1つにそろえるため、クエリ文字列だけを空にする
    return urlsplit(url)._replace(query="").geturl()


def parseRssEntries(feedText: str) -> list[dict]:
    """
    RSSの文字列から、記事の候補を集める
    @param feedText: RSSのXML文字列
    @return: { title, body, url, publishedAt } の辞書の配列。RSSとして読めなければValueError
    """

    # XMLとして読む。読めなければ ValueError にそろえる
    try:
        root = ElementTree.fromstring(feedText)
    except ElementTree.ParseError as error:
        raise ValueError("RSSとして読めません") from error

    # RSS 2.0 の形(rss タグ)でなければ、RSSではない
    if root.tag != "rss":
        raise ValueError("RSS 2.0 の形ではありません")

    # 項目ごとに、題名・本文・URL・公開日時を取り出す。無い項目は空文字、日時はNone
    entries = []
    for item in root.iter("item"):
        entries.append(
            {
                "title": (item.findtext("title") or "").strip(),
                "body": (item.findtext("description") or "").strip(),
                "url": removeQuery((item.findtext("link") or "").strip()),
                "publishedAt": parsePublishedAt(item.findtext("pubDate") or ""),
            }
        )
    return entries


def fetchRssArticles(url: str) -> list[Article]:
    """
    RSSのURLを取得し、公開が24時間以内の記事を返す
    @param url: RSSのURL
    @return: 記事の配列。取得に失敗すれば例外
    """

    # RSSを取得する。失敗(通信エラー、404など)は、そのまま例外にする
    request = urllib.request.Request(url, headers={"User-Agent": USER_AGENT})
    with urllib.request.urlopen(request, timeout=FETCH_TIMEOUT_SECONDS) as response:
        feedText = response.read().decode("utf-8")

    # 24時間以内の項目だけ、記事にする。公開日時が読めない項目、URLが空の項目は飛ばす
    now = datetime.now(timezone.utc)
    articles = []
    for entry in parseRssEntries(feedText):
        if entry["publishedAt"] is None or not entry["url"]:
            logging.warning("RSSの項目を飛ばします(公開日時またはURLが無い): %s", url)
            continue
        if not isArticlePageUrl(entry["url"]):
            logging.info("RSSの項目を飛ばします(動画のページ): %s", entry["url"])
            continue
        if not isWithinFetchWindow(entry["publishedAt"], now):
            continue
        articles.append(
            Article(createArticleId(entry["url"]), entry["title"], entry["body"])
        )
    return articles
