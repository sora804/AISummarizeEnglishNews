import hashlib
from datetime import datetime, timedelta
from urllib.parse import urlsplit

from domain.models import Article

# RSSで取るURLの一覧。BBC の business、Bloomberg の markets・economics(設計書 2system-design.md「取得の範囲(RSSで取るサイト)」)
RSS_FEED_URLS: list[str] = [
    "https://feeds.bbci.co.uk/news/business/rss.xml",
    "https://feeds.bloomberg.com/markets/news.rss",
    "https://feeds.bloomberg.com/economics/news.rss",
]
# 取得先URLの一覧。The Guardian の UK business(一覧ページをスクレイピング)と、RSSで取るURL(設計書 2system-design.md「取得先URLの登録」)
FETCH_SITE_URLS = ["https://www.theguardian.com/uk/business", *RSS_FEED_URLS]
# 動画のページのURLの区切り。この区切りがあるURLは、記事として取らない(RSS用。設計書 2system-design.md)
VIDEO_PATH_SEGMENTS = frozenset({"video", "videos"})
# 取る記事の範囲(時間)。公開からこの時間以内の記事だけ取る
FETCH_WINDOW_HOURS = 24


def isWithinFetchWindow(publishedAt: datetime, now: datetime) -> bool:
    """
    公開日時が、実行時刻から FETCH_WINDOW_HOURS 以内か判断する
    @param publishedAt: 記事の公開日時(タイムゾーン付き)
    @param now: 実行時刻(タイムゾーン付き)
    @return: 以内ならTrue。古い、または未来ならFalse。タイムゾーンが無ければ ValueError
    """

    # タイムゾーンが無いと、日本時間とUTCの差で判定がずれるため、受け付けない
    if publishedAt.tzinfo is None or now.tzinfo is None:
        raise ValueError("公開日時と実行時刻には、タイムゾーンが必要です")

    # 実行時刻から FETCH_WINDOW_HOURS 前まで(境界を含む)。未来の日時は含めない
    oldestAllowed = now - timedelta(hours=FETCH_WINDOW_HOURS)
    return oldestAllowed <= publishedAt <= now


def fetchRule(scrapedArticle: Article, existingArticle: Article | None) -> bool:
    """
    取得した記事をDBに保存してよいか判断する
    @param scrapedArticle: Scrapyで取得した記事
    @param existingArticle: 同じidでDBにある記事。無ければNone
    @return: 保存してよければTrue(id重複、title・本文が空ならFalse)
    """

    # 同じidがDBにあれば保存しない
    if existingArticle is not None:
        return False

    # 空の項目があれば保存しない
    return bool(
        scrapedArticle.id and scrapedArticle.title and scrapedArticle.fetchedBody
    )


def isRssFeedUrl(url: str) -> bool:
    """
    URLがRSSのフィードか判断する
    @param url: 取得先URL
    @return: RSS_FEED_URLS に含まれればTrue。空文字はFalse
    """

    # 空文字はRSSの一覧に入っていても、URLとして扱わない
    if not url:
        return False

    return url in RSS_FEED_URLS


def createArticleId(url: str) -> str:
    """
    記事のURLから、Article の id を作る
    @param url: 記事のURL
    @return: URLのSHA-256の16進64文字。urlが空ならValueError
    """

    # 空のURLからidを作ると、別の記事と同じidになるため、受け付けない
    if not url:
        raise ValueError("記事のURLが空です")

    # URLのハッシュをidにする(サイトの記事idが無いため)
    return hashlib.sha256(url.encode("utf-8")).hexdigest()


def isArticlePageUrl(url: str) -> bool:
    """
    記事のページのURLか判断する(動画のページは記事ではない)
    @param url: 記事のURL
    @return: URLの区切りに video、videos があればFalse。空文字もFalse
    """

    # 空のURLは、記事のページとして扱わない
    if not url:
        return False

    # 「/」で分けた区切りに、動画の区切りがあれば記事ではない(区切りの一部に video があるだけなら動画ではない)
    segments = urlsplit(url).path.split("/")
    return not VIDEO_PATH_SEGMENTS & set(segments)
