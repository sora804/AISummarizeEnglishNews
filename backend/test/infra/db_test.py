import os
import uuid
from datetime import datetime, timedelta, timezone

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


def setSummarizedAt(articleId, summarizedAt):
    # 要約日時を指定の時刻にする(古い記事をテストで作るため)
    with db.connectDatabase() as connection:
        connection.execute(
            "UPDATE article SET summarized_at = %s WHERE id = %s",
            (summarizedAt, articleId),
        )


def deleteSummarizedBefore_success_test(articleId):
    now = datetime.now(timezone.utc)
    cutoff = now - timedelta(hours=48)
    oldId, borderId, newId = (
        f"{articleId}-{name}" for name in ("old", "border", "new")
    )
    unsummarizedId = f"{articleId}-unsummarized"
    for savedId in (oldId, borderId, newId, unsummarizedId):
        db.saveArticle(Article(savedId, "title", "body"))
    for summarizedId in (oldId, borderId, newId):
        db.saveSummarizedItem(SummarizedItem(summarizedId, "題名", "要約"))
    setSummarizedAt(oldId, cutoff - timedelta(hours=1))
    setSummarizedAt(borderId, cutoff)  # 境目の時刻も含めて消す
    setSummarizedAt(newId, cutoff + timedelta(hours=1))

    db.deleteSummarizedBefore(cutoff)

    # 境目以前に要約した行だけ消え、新しい行と未要約の行は残る
    assert db.getArticle(oldId) is None
    assert db.getArticle(borderId) is None
    assert db.getArticle(newId) is not None
    assert db.getArticle(unsummarizedId) is not None

    # もう一度呼んでも、残った行は消えない
    db.deleteSummarizedBefore(cutoff)
    assert db.getArticle(newId) is not None


def deleteSummarizedBefore_error_test(unreachableDatabase):
    cutoff = datetime.now(timezone.utc)
    with pytest.raises(Exception):
        db.deleteSummarizedBefore(cutoff)


def deleteSummarizedBefore_naive_error_test(articleId):
    # タイムゾーンが無ければ ValueError。何も消さない
    db.saveArticle(Article(articleId, "title", "body"))
    db.saveSummarizedItem(SummarizedItem(articleId, "題名", "要約"))

    with pytest.raises(ValueError):
        db.deleteSummarizedBefore(datetime(2099, 1, 1))

    assert db.getArticle(articleId) is not None


def getSummarizedItem_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "body"))
    db.saveSummarizedItem(SummarizedItem(articleId, "題名", "要約"))

    items = db.getSummarizedItem(20)

    item = next(item for item in items if item.id == articleId)
    assert (item.title, item.summarizedBody) == ("題名", "要約")
    # 取得日時は、タイムゾーン付きで返す
    assert item.fetchedAt is not None and item.fetchedAt.tzinfo is not None
    assert len(db.getSummarizedItem(1)) == 1  # 件数の上限を守る


def getSummarizedItem_excludesUnsummarized_test(articleId):
    unsummarizedId = f"{articleId}-unsummarized"
    db.saveArticle(Article(articleId, "title", "body"))
    db.saveSummarizedItem(SummarizedItem(articleId, "題名", "要約"))
    # 未要約(summarized_body が NULL)の記事
    db.saveArticle(Article(unsummarizedId, "title", "body"))

    ids = [item.id for item in db.getSummarizedItem(100)]

    assert articleId in ids
    assert unsummarizedId not in ids  # 未要約の記事は一覧に出さない


def getSummarizedItem_error_test():
    assert db.getSummarizedItem(0) == []  # 0件を頼めば空


def getArticleDetail_success_test(articleId):
    db.saveArticle(Article(articleId, "title", "english body"))
    db.saveSummarizedItem(SummarizedItem(articleId, "題名", "要約"))

    detail = db.getArticleDetail(articleId)

    # 5項目(要約と、取得した英語のままの本文の両方)
    assert (detail.id, detail.title, detail.summarizedBody, detail.fetchedBody) == (
        articleId,
        "題名",
        "要約",
        "english body",
    )
    assert detail.fetchedAt.tzinfo is not None


def getArticleDetail_error_test(articleId, monkeypatch):
    # 行が無ければ None
    assert db.getArticleDetail("no-such-id") is None

    # 未要約の記事は、URL指定でも見せないので None
    db.saveArticle(Article(articleId, "title", "body"))
    assert db.getArticleDetail(articleId) is None

    # DBに接続できなければ例外(接続先を、接続できないDBに替える)
    monkeypatch.setenv("DATABASE_URL", "postgresql://invalid:1/none")
    with pytest.raises(Exception):
        db.getArticleDetail("any-id")
