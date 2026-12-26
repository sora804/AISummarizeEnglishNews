from datetime import datetime, timedelta

from domain.models import Article

# 取得先URLの一覧。今回は The Guardian の UK business のみ(設計書 2system-design.md「取得先URLの登録」)
FETCH_SITE_URLS = ["https://www.theguardian.com/uk/business"]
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
