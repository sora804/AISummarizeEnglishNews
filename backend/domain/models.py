from dataclasses import dataclass
from datetime import datetime
from typing import Protocol

# 一覧取得(GET)で返す記事の最大件数。設計書 2system-design.md「新しいのから20件」
ARTICLE_LIST_LIMIT = 20


@dataclass(frozen=True)
class Article:
    """
    DBのArticleテーブル1行(取得した記事)
    @param id: 記事の識別子(重複判定に使う)
    @param title: 記事の題名
    @param fetchedBody: 取得した本文
    @param summarizedBody: 要約。未要約ならNone
    """

    id: str
    title: str
    fetchedBody: str
    summarizedBody: str | None = None


@dataclass(frozen=True)
class SummarizedItem:
    """
    GET /articles で返す4項目のセット
    @param id: 記事の識別子
    @param title: 題名(要約時は日本語に翻訳した題名)
    @param summarizedBody: 日本語の要約(一覧に出すのは要約済みの記事だけなので、必ず文字列)
    @param fetchedAt: 取得日時(タイムゾーン付き)。要約を保存するときは使わないので None でよい
    """

    id: str
    title: str
    summarizedBody: str
    fetchedAt: datetime | None = None


@dataclass(frozen=True)
class ArticleDetail:
    """
    GET /articles/{id} で返す5項目のセット(要約のページと元ソースのページ用)
    @param id: 記事の識別子
    @param title: 題名(日本語に翻訳した題名)
    @param summarizedBody: 日本語の要約
    @param fetchedBody: 取得した英語の本文
    @param fetchedAt: 取得日時(タイムゾーン付き)
    """

    id: str
    title: str
    summarizedBody: str
    fetchedBody: str
    fetchedAt: datetime


class ArticleRepository(Protocol):
    """
    DB操作の窓口。infra/db.py のモジュールがこの形を満たす
    """

    def getFetchURL(self) -> list[str]: ...

    def replaceFetchURL(self, urls: list[str]) -> None: ...

    def getArticle(self, articleId: str) -> Article | None: ...

    def getArticleIds(self) -> list[str]: ...

    def saveArticle(self, article: Article) -> None: ...

    def saveSummarizedItem(self, item: SummarizedItem) -> None: ...

    def deleteSummarizedBefore(self, cutoff: datetime) -> int: ...

    def getSummarizedItem(self, limit: int) -> list[SummarizedItem]: ...

    def getArticleDetail(self, articleId: str) -> ArticleDetail | None: ...


class Summarizer(Protocol):
    """
    要約の窓口。infra/connectAI.py のモジュールがこの形を満たす
    """

    def summarizeText(self, fetchedTitle: str, fetchedBody: str) -> tuple[str, str]: ...


class Scraper(Protocol):
    """
    URLから記事を取る窓口。Scrapyを使う実物はinfra側に置く
    """

    def scrapeArticles(self, url: str) -> list[Article]: ...


class RssReader(Protocol):
    """
    RSSから記事を取る窓口。infra/rssReader.py のモジュールがこの形を満たす
    """

    def fetchRssArticles(self, url: str) -> list[Article]: ...
