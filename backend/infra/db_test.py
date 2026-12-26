import os
import uuid

import pytest

from domain.models import Article, SummarizedItem
from infra import db


@pytest.fixture(autouse=True)
def useTestDatabase(monkeypatch):
    # 本番DBを壊さないため、必ず news_test を指す(NEWS_TEST_DATABASE_URL 例: postgresql://.../news_test)
    monkeypatch.setenv("DATABASE_URL", os.environ["NEWS_TEST_DATABASE_URL"])
    db.CreateTable()


@pytest.fixture
def articleId():
    # テスト間でデータが干渉しないよう、毎回別のidを使う
    return f"test-{uuid.uuid4()}"


@pytest.fixture
def unreachableDatabase(monkeypatch):
    # 接続できないDBを指す(接続失敗のテスト用)
    monkeypatch.setenv("DATABASE_URL", "postgresql://invalid:1/none")


def CreateTable_success_test(articleId):
    db.CreateTable()  # 2回呼んでも失敗せず、テーブルが使える
    db.CreateTable()

    db.saveArticle(Article(articleId, "title", "body"))
    assert db.getArticle(articleId) is not None


def CreateTable_error_test(unreachableDatabase):
    with pytest.raises(Exception):
        db.CreateTable()


def getFetchURL_success_test():
    assert isinstance(db.getFetchURL(), list)


def getFetchURL_error_test(unreachableDatabase):
    with pytest.raises(Exception):
        db.getFetchURL()


def replaceFetchURL_success_test():
    urlA, urlB, urlC = (f"https://{name}.example/{uuid.uuid4()}" for name in "abc")

    db.replaceFetchURL([urlA, urlB])
    assert db.getFetchURL() == [urlA, urlB]

    # 一覧に無いURLは削除し、足りないURLは追加する
    db.replaceFetchURL([urlB, urlC])
    assert db.getFetchURL() == [urlB, urlC]

    # 2回呼んでも同じ結果
    db.replaceFetchURL([urlB, urlC])
    assert db.getFetchURL() == [urlB, urlC]

    # 空の一覧なら、全部消える
    db.replaceFetchURL([])
    assert db.getFetchURL() == []


def replaceFetchURL_error_test(unreachableDatabase):
    with pytest.raises(Exception):
        db.replaceFetchURL(["https://a.example"])


def replaceFetchURL_empty_url_error_test():
    url = f"https://a.example/{uuid.uuid4()}"
    db.replaceFetchURL([url])

    # 空文字のURLがあれば ValueError で、テーブルは変えない
    with pytest.raises(ValueError):
        db.replaceFetchURL(["https://b.example", ""])
    assert db.getFetchURL() == [url]


def saveArticle_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))

    assert db.getArticle(articleId) == Article(articleId, "title", "body", None)


def saveArticle_error_test(articleId):
    # 同じidは保存できない
    db.saveArticle(Article(articleId, "title", "body"))
    with pytest.raises(Exception):
        db.saveArticle(Article(articleId, "other", "other"))

    # titleが空なら保存できない
    with pytest.raises(Exception):
        db.saveArticle(Article(f"{articleId}-empty", "", "body"))


def getArticle_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))

    assert db.getArticle(articleId) == Article(articleId, "title", "body", None)


def getArticle_error_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))

    assert db.getArticle(articleId) is not None  # 在るidは取れる
    assert db.getArticle("no-such-id") is None  # 無いidはNone


def getArticleIds_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))

    assert articleId in db.getArticleIds()


def getArticleIds_error_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))

    assert "no-such-id" not in db.getArticleIds()


def saveSummarizedItem_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))

    db.saveSummarizedItem(SummarizedItem(articleId, "題名", "要約"))

    assert db.getArticle(articleId) == Article(articleId, "題名", "body", "要約")


def saveSummarizedItem_error_test():
    # 該当するidの行が無ければエラー
    with pytest.raises(Exception):
        db.saveSummarizedItem(SummarizedItem("no-such-id", "題名", "要約"))


def getSummarizedItem_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))
    db.saveSummarizedItem(SummarizedItem(articleId, "題名", "要約"))

    items = db.getSummarizedItem(20)

    assert SummarizedItem(articleId, "題名", "要約") in items
    assert len(db.getSummarizedItem(1)) == 1  # 件数の上限を守る


def getSummarizedItem_error_test():
    assert db.getSummarizedItem(0) == []  # 0件を頼めば空
