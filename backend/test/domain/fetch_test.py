import hashlib
from datetime import datetime, timedelta, timezone

import pytest

from domain.fetch import (
    FETCH_SITE_URLS,
    FETCH_WINDOW_HOURS,
    RSS_FEED_URLS,
    createArticleId,
    fetchRule,
    isArticlePageUrl,
    isRssFeedUrl,
    isWithinFetchWindow,
)
from domain.models import Article


def fetchRule_success_test():
    assert fetchRule(Article("1", "title", "body"), None) is True


@pytest.mark.parametrize(
    "scrapedArticle, existingArticle",
    [
        # 同じidがDBにある
        (Article("1", "title", "body"), Article("1", "old", "old")),
        # 空の項目がある
        (Article("1", "", "body"), None),
        (Article("1", "title", ""), None),
        (Article("", "title", "body"), None),
    ],
)
def fetchRule_error_test(scrapedArticle, existingArticle):
    assert fetchRule(scrapedArticle, existingArticle) is False


NOW = datetime(2026, 12, 27, 8, 0, tzinfo=timezone.utc)


@pytest.mark.parametrize(
    "publishedAt",
    [
        # 1時間前
        NOW - timedelta(hours=1),
        # ちょうど24時間前(境界は含む)
        NOW - timedelta(hours=FETCH_WINDOW_HOURS),
        # 実行時刻と同じ
        NOW,
        # 日本時間で書いた、1時間前(タイムゾーンが違っても正しく比べる)
        (NOW - timedelta(hours=1)).astimezone(timezone(timedelta(hours=9))),
    ],
)
def isWithinFetchWindow_success_test(publishedAt):
    assert isWithinFetchWindow(publishedAt, NOW) is True


@pytest.mark.parametrize(
    "publishedAt",
    [
        # 24時間より前
        NOW - timedelta(hours=FETCH_WINDOW_HOURS, seconds=1),
        # 未来
        NOW + timedelta(minutes=1),
    ],
)
def isWithinFetchWindow_error_test(publishedAt):
    assert isWithinFetchWindow(publishedAt, NOW) is False


def isWithinFetchWindow_naive_error_test():
    # タイムゾーンが無ければ ValueError(比べ方があいまいになるため)
    naive = datetime(2026, 12, 27, 7, 0)
    with pytest.raises(ValueError):
        isWithinFetchWindow(naive, NOW)
    with pytest.raises(ValueError):
        isWithinFetchWindow(NOW, naive)


RSS_URL = "https://feeds.example/news.rss"
# SHA-256の16進文字列の長さ
ARTICLE_ID_LENGTH = 64


def isRssFeedUrl_success_test(monkeypatch):
    monkeypatch.setattr("domain.fetch.RSS_FEED_URLS", [RSS_URL])

    assert isRssFeedUrl(RSS_URL) is True


@pytest.mark.parametrize("url", ["https://other.example/list", ""])
def isRssFeedUrl_error_test(monkeypatch, url):
    # RSSの一覧に無いURLと、空文字はFalse
    monkeypatch.setattr("domain.fetch.RSS_FEED_URLS", [RSS_URL, ""])

    assert isRssFeedUrl(url) is False


def createArticleId_success_test():
    url = "https://a.example/news/1"

    # URLのSHA-256の16進64文字(scraper.py と同じ計算)
    assert createArticleId(url) == hashlib.sha256(url.encode("utf-8")).hexdigest()
    assert len(createArticleId(url)) == ARTICLE_ID_LENGTH


def createArticleId_error_test():
    with pytest.raises(ValueError):
        createArticleId("")


GUARDIAN_URL = "https://www.theguardian.com/uk/business"
BBC_BUSINESS_RSS = "https://feeds.bbci.co.uk/news/business/rss.xml"
BLOOMBERG_MARKETS_RSS = "https://feeds.bloomberg.com/markets/news.rss"
BLOOMBERG_ECONOMICS_RSS = "https://feeds.bloomberg.com/economics/news.rss"


def fetchSiteUrls_success_test():
    # The Guardian(スクレイピング)と、RSSで取る3件が、取得先の一覧に入っている
    assert FETCH_SITE_URLS == [
        GUARDIAN_URL,
        BBC_BUSINESS_RSS,
        BLOOMBERG_MARKETS_RSS,
        BLOOMBERG_ECONOMICS_RSS,
    ]


def rssFeedUrls_success_test():
    # RSSで取るのは3件だけ。取得先の一覧に、すべて含まれる
    assert RSS_FEED_URLS == [
        BBC_BUSINESS_RSS,
        BLOOMBERG_MARKETS_RSS,
        BLOOMBERG_ECONOMICS_RSS,
    ]
    assert set(RSS_FEED_URLS) <= set(FETCH_SITE_URLS)


def rssFeedUrls_error_test():
    # The Guardian は一覧ページをたどるので、RSSとして取らない
    assert isRssFeedUrl(GUARDIAN_URL) is False


def isArticlePageUrl_success_test():
    assert (
        isArticlePageUrl("https://www.bloomberg.com/news/articles/2027-01-02/a") is True
    )
    assert isArticlePageUrl("https://www.bbc.co.uk/news/articles/c1") is True
    # 区切りの一部に video という文字があるだけなら、動画ではない
    assert isArticlePageUrl("https://a.example/news/articles/videogame-sales") is True


@pytest.mark.parametrize(
    "url",
    [
        "https://www.bloomberg.com/news/videos/2027-01-02/a-video",
        "https://www.bbc.co.uk/news/video/c1",
        "",
    ],
)
def isArticlePageUrl_error_test(url):
    assert isArticlePageUrl(url) is False
