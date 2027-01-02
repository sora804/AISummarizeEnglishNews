from datetime import datetime, timezone

import pytest

from domain.models import Article, ArticleDetail, SummarizedItem
from services.dependencies import HandlerDependencies

# 偽のDBが記事に付ける取得日時(テストで値を比べられるよう固定する)
FAKE_FETCHED_AT = datetime(2026, 12, 28, 8, 0, tzinfo=timezone.utc)


class FakeRepository:
    """
    メモリ上のDB代用。テストで本物のDBを使わないために使う
    """

    def __init__(self) -> None:
        self.urls: list[str] = []
        self.articles: dict[str, Article] = {}
        self.summarizedAt: dict[str, datetime] = {}
        self.requestedLimits: list[int] = []
        self.shouldFail = False

    def getFetchURL(self) -> list[str]:
        if self.shouldFail:
            raise RuntimeError("db error")
        return list(self.urls)

    def replaceFetchURL(self, urls: list[str]) -> None:
        if self.shouldFail:
            raise RuntimeError("db error")
        self.urls = list(urls)

    def getArticle(self, articleId: str) -> Article | None:
        return self.articles.get(articleId)

    def getArticleIds(self) -> list[str]:
        return list(self.articles)

    def saveArticle(self, article: Article) -> None:
        self.articles[article.id] = article

    def saveSummarizedItem(self, item: SummarizedItem) -> None:
        old = self.articles[item.id]
        self.articles[item.id] = Article(
            old.id, item.title, old.fetchedBody, item.summarizedBody
        )
        self.summarizedAt[item.id] = datetime.now(timezone.utc)

    def deleteSummarizedBefore(self, cutoff: datetime) -> int:
        if self.shouldFail:
            raise RuntimeError("db error")
        expiredIds = [
            articleId
            for articleId, summarizedAt in self.summarizedAt.items()
            if summarizedAt <= cutoff
        ]
        for articleId in expiredIds:
            self.articles.pop(articleId, None)
            del self.summarizedAt[articleId]
        return len(expiredIds)

    def getSummarizedItem(self, limit: int) -> list[SummarizedItem]:
        self.requestedLimits.append(limit)
        if self.shouldFail:
            raise RuntimeError("db error")
        # 本物の db と同じく、要約済みの記事だけを返す
        items = [
            SummarizedItem(a.id, a.title, a.summarizedBody, FAKE_FETCHED_AT)
            for a in self.articles.values()
            if a.summarizedBody
        ]
        return items[:limit]

    def getArticleDetail(self, articleId: str) -> ArticleDetail | None:
        if self.shouldFail:
            raise RuntimeError("db error")
        # 本物の db と同じく、無い記事と未要約の記事は None
        article = self.articles.get(articleId)
        if article is None or not article.summarizedBody:
            return None
        return ArticleDetail(
            article.id,
            article.title,
            article.summarizedBody,
            article.fetchedBody,
            FAKE_FETCHED_AT,
        )


class FakeScraper:
    """
    URLごとに決めた記事を返す、または例外を出す代用。外部サイトを呼ばないために使う
    """

    def __init__(self) -> None:
        self.articlesByUrl: dict[str, list[Article]] = {}
        self.failingUrls: set[str] = set()

    def scrapeArticles(self, url: str) -> list[Article]:
        if url in self.failingUrls:
            raise RuntimeError("scrape error")
        return self.articlesByUrl.get(url, [])


class FakeRssReader:
    """
    RSSのURLごとに決めた記事を返す、または例外を出す代用。外部サイトを呼ばないために使う
    """

    def __init__(self) -> None:
        self.articlesByUrl: dict[str, list[Article]] = {}
        self.failingUrls: set[str] = set()
        self.requestedUrls: list[str] = []

    def fetchRssArticles(self, url: str) -> list[Article]:
        self.requestedUrls.append(url)
        if url in self.failingUrls:
            raise RuntimeError("rss error")
        return self.articlesByUrl.get(url, [])


class FakeSummarizer:
    """
    Gemini APIの代用。決めた題名の記事だけ失敗させられる
    """

    def __init__(self) -> None:
        self.failingTitles: set[str] = set()

    def summarizeText(self, fetchedTitle: str, fetchedBody: str) -> tuple[str, str]:
        if fetchedTitle in self.failingTitles:
            raise RuntimeError("gemini error")
        return (f"JA:{fetchedTitle}", f"要約:{fetchedBody}")


@pytest.fixture
def fakeFetchedAt() -> datetime:
    return FAKE_FETCHED_AT


@pytest.fixture
def repository() -> FakeRepository:
    return FakeRepository()


@pytest.fixture
def scraper() -> FakeScraper:
    return FakeScraper()


@pytest.fixture
def rssReader() -> FakeRssReader:
    return FakeRssReader()


@pytest.fixture
def summarizer() -> FakeSummarizer:
    return FakeSummarizer()


@pytest.fixture
def dependencies(request: pytest.FixtureRequest) -> HandlerDependencies:
    # 引数を3つ以内に保つため、4つの偽部品は request から取り出す(各fixtureと同じ実体が渡る)
    return HandlerDependencies(
        request.getfixturevalue("repository"),
        request.getfixturevalue("scraper"),
        request.getfixturevalue("rssReader"),
        request.getfixturevalue("summarizer"),
    )
