from datetime import datetime, timedelta, timezone

import pytest

from domain.fetch import FETCH_SITE_URLS
from domain.models import ARTICLE_LIST_LIMIT, Article, ArticleDetail
from services.services import (
    deleteExpiredArticles,
    fetchHandler,
    fetchUrl,
    getDetailHandler,
    getHandler,
    registerFetchSites,
    summarizeHandler,
)

URL_A = "https://a.example"
URL_B = "https://b.example"
URL_FAILING = "https://failing.example"
NOW = datetime(2026, 12, 27, 8, 0, tzinfo=timezone.utc)


def getHandler_success_test(dependencies, repository, fakeFetchedAt):
    # 上限を超える数の記事があっても、返すのは20件まで
    for n in range(ARTICLE_LIST_LIMIT + 5):
        repository.articles[str(n)] = Article(str(n), f"題名{n}", "body", f"要約{n}")

    items = getHandler(dependencies)

    assert len(items) == ARTICLE_LIST_LIMIT
    # 未要約の記事は、一覧に含めない
    repository.articles["unsummarized"] = Article("unsummarized", "t", "b", None)
    assert "unsummarized" not in [item.id for item in getHandler(dependencies)]
    assert (
        items[0].id,
        items[0].title,
        items[0].summarizedBody,
        items[0].fetchedAt,
    ) == (
        "0",
        "題名0",
        "要約0",
        fakeFetchedAt,
    )


def getHandler_error_test(dependencies, repository):
    # 要約済みなのに題名が空(DBの異常)なら ValueError
    repository.articles["1"] = Article("1", "", "body", "要約")
    with pytest.raises(ValueError):
        getHandler(dependencies)

    # DBのエラーはそのまま伝える
    repository.shouldFail = True
    with pytest.raises(RuntimeError):
        getHandler(dependencies)


def getDetailHandler_success_test(dependencies, repository, fakeFetchedAt):
    repository.articles["1"] = Article("1", "題名", "english body", "要約")

    # 5項目を返す(要約と、取得した本文の両方)
    assert getDetailHandler("1", dependencies) == ArticleDetail(
        "1", "題名", "要約", "english body", fakeFetchedAt
    )


def getDetailHandler_error_test(dependencies, repository):
    # 記事が無ければ LookupError
    with pytest.raises(LookupError):
        getDetailHandler("no-such-id", dependencies)

    # 未要約の記事も LookupError(一覧に出ない記事は見せない)
    repository.articles["unsummarized"] = Article("unsummarized", "t", "b", None)
    with pytest.raises(LookupError):
        getDetailHandler("unsummarized", dependencies)

    # 要約済みなのに題名が空(DBの異常)なら ValueError
    repository.articles["broken"] = Article("broken", "", "body", "要約")
    with pytest.raises(ValueError):
        getDetailHandler("broken", dependencies)

    # DBのエラーはそのまま伝える
    repository.shouldFail = True
    with pytest.raises(RuntimeError):
        getDetailHandler("1", dependencies)


def fetchHandler_success_test(dependencies, repository, scraper):
    scraper.articlesByUrl[URL_A] = [Article("1", "t1", "b1")]
    scraper.articlesByUrl[URL_B] = [Article("2", "t2", "b2")]

    fetchHandler([URL_A, URL_B], dependencies)

    # 全URLの記事を保存し、終わったら要約まで動く
    assert set(repository.articles) == {"1", "2"}
    assert repository.articles["1"].summarizedBody == "要約:b1"
    assert repository.articles["2"].summarizedBody == "要約:b2"


def fetchHandler_error_test(dependencies, repository, scraper):
    # 準備: 要約済みの既存記事(要約で書き換わらないように)
    repository.articles["dup"] = Article("dup", "old", "old", "既存の要約")
    # 準備: 重複する記事の次に、新しい記事がある
    scraper.articlesByUrl[URL_A] = [
        Article("dup", "new", "new"),
        Article("1", "t1", "b1"),
    ]
    # 準備: 取得に失敗するURLの次に、新しい記事のURLがある
    dependencies.scraper.failingUrls.add(URL_FAILING)
    scraper.articlesByUrl[URL_B] = [Article("2", "t2", "b2")]

    fetchHandler([URL_FAILING, URL_A, URL_B], dependencies)

    # 重複は上書きせず、次の記事は保存する
    assert repository.articles["dup"].title == "old"
    assert "1" in repository.articles
    # 取得失敗のURLの後も、次のURLを処理する
    assert "2" in repository.articles

    # URLが空でも、未要約の記事の要約は動く
    repository.articles["3"] = Article("3", "t3", "b3")
    fetchHandler([], dependencies)
    assert repository.articles["3"].summarizedBody == "要約:b3"


def summarizeHandler_success_test(dependencies, repository):
    repository.articles["1"] = Article("1", "t1", "b1")

    summarizeHandler(dependencies)

    saved = repository.articles["1"]
    assert (saved.title, saved.summarizedBody) == ("JA:t1", "要約:b1")


def summarizeHandler_error_test(dependencies, repository, summarizer):
    # 準備: 要約済み、Geminiが失敗する記事、通常の記事
    repository.articles["done"] = Article("done", "t0", "b0", "既存の要約")
    repository.articles["bad"] = Article("bad", "bad", "b1")
    repository.articles["good"] = Article("good", "good", "b2")
    dependencies.summarizer.failingTitles.add("bad")

    summarizeHandler(dependencies)

    # 要約済みは飛ばす。失敗した記事は未要約のまま。その次の記事は要約する
    assert repository.articles["done"].summarizedBody == "既存の要約"
    assert repository.articles["bad"].summarizedBody is None
    assert repository.articles["good"].summarizedBody == "要約:b2"


def addSummarizedArticle(repository, articleId, summarizedAt):
    # 指定の時刻に要約した記事を、代用DBに入れる
    repository.articles[articleId] = Article(articleId, "題名", "body", "要約")
    repository.summarizedAt[articleId] = summarizedAt


def deleteExpiredArticles_success_test(dependencies, repository):
    addSummarizedArticle(repository, "old", NOW - timedelta(hours=49))
    addSummarizedArticle(repository, "border", NOW - timedelta(hours=48))
    addSummarizedArticle(repository, "new", NOW - timedelta(hours=47))
    repository.articles["unsummarized"] = Article("unsummarized", "t", "b")

    deleteExpiredArticles(dependencies, NOW)

    # 48時間前(境目を含む)以前に要約した記事だけ消える。新しい記事と未要約の記事は残る
    assert set(repository.articles) == {"new", "unsummarized"}


def deleteExpiredArticles_error_test(dependencies, repository):
    addSummarizedArticle(repository, "old", NOW - timedelta(hours=49))

    # DBが失敗しても、例外は外に出さず、記事も消えない
    repository.shouldFail = True
    deleteExpiredArticles(dependencies, NOW)
    assert "old" in repository.articles

    # タイムゾーンが無い時刻でも、例外は外に出さず、記事も消えない
    repository.shouldFail = False
    deleteExpiredArticles(dependencies, datetime(2026, 12, 27, 8, 0))
    assert "old" in repository.articles


def fetchHandler_delete_success_test(dependencies, repository):
    # 準備: 49時間前に要約した記事と、47時間前に要約した記事
    addSummarizedArticle(
        repository, "old", datetime.now(timezone.utc) - timedelta(hours=49)
    )
    addSummarizedArticle(
        repository, "new", datetime.now(timezone.utc) - timedelta(hours=47)
    )

    fetchHandler([], dependencies)

    # 取得と要約の後で、古い記事が消える
    assert set(repository.articles) == {"new"}


def fetchHandler_delete_error_test(dependencies, repository):
    # 準備: 古い要約済みの記事。取得は失敗し、要約も1件失敗する
    addSummarizedArticle(
        repository, "old", datetime.now(timezone.utc) - timedelta(hours=49)
    )
    repository.articles["bad"] = Article("bad", "bad", "body")
    dependencies.summarizer.failingTitles.add("bad")
    dependencies.scraper.failingUrls.add(URL_FAILING)

    fetchHandler([URL_FAILING], dependencies)

    # 取得と要約が失敗しても、削除まで進む。要約に失敗した記事は消えずに残る
    assert set(repository.articles) == {"bad"}


def registerFetchSites_success_test(dependencies, repository):
    # 一覧に無いURLは消え、一覧と同じになる
    repository.urls = ["https://old.example"]

    registerFetchSites(dependencies)

    assert repository.urls == FETCH_SITE_URLS

    # 2回呼んでも同じ結果
    registerFetchSites(dependencies)
    assert repository.urls == FETCH_SITE_URLS


def registerFetchSites_error_test(dependencies, repository):
    # DBのエラーは、例外のまま伝える
    repository.shouldFail = True
    with pytest.raises(RuntimeError, match="db error"):
        registerFetchSites(dependencies)


RSS_URL = "https://feeds.example/news.rss"


@pytest.fixture
def rssConfigured(monkeypatch):
    # RSSで取るURLを、テスト用の1件にする(引数を3つ以内に保つため、fixtureにまとめる)
    monkeypatch.setattr("domain.fetch.RSS_FEED_URLS", [RSS_URL])


def fetchUrl_rss_success_test(rssConfigured, dependencies, rssReader):
    # RSSのURLは rssReader で取り、scraper は使わない。保存は同じ流れ
    rssReader.articlesByUrl[RSS_URL] = [Article("r1", "title", "body")]
    dependencies.scraper.failingUrls.add(RSS_URL)

    fetchUrl(RSS_URL, dependencies)

    assert rssReader.requestedUrls == [RSS_URL]
    assert "r1" in dependencies.repository.articles


def fetchUrl_scraper_success_test(rssConfigured, dependencies, rssReader):
    # RSSでないURLは scraper で取り、rssReader は使わない
    dependencies.scraper.articlesByUrl[URL_A] = [Article("s1", "title", "body")]

    fetchUrl(URL_A, dependencies)

    assert rssReader.requestedUrls == []
    assert "s1" in dependencies.repository.articles


def fetchUrl_rss_error_test(rssConfigured, dependencies, rssReader):
    # RSSの取得に失敗しても、例外は外に出さず、何も保存しない。scraper には回さない
    rssReader.failingUrls.add(RSS_URL)
    dependencies.scraper.articlesByUrl[RSS_URL] = [Article("s1", "title", "body")]

    fetchUrl(RSS_URL, dependencies)

    assert dependencies.repository.articles == {}
