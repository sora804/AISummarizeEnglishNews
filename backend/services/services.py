import logging
from datetime import datetime, timezone

from domain.fetch import FETCH_SITE_URLS, fetchRule, isRssFeedUrl
from domain.HTTPreq import getDetailRule, getRule
from domain.models import ARTICLE_LIST_LIMIT, Article, ArticleDetail, SummarizedItem
from domain.retention import getRetentionCutoff
from domain.summarize import summarizeRule
from services.dependencies import HandlerDependencies


def getHandler(dependencies: HandlerDependencies) -> list[SummarizedItem]:
    """
    新しい順に20件を取り、4項目が非空か検査して返す
    @param dependencies: 外部部品のまとめ
    @return: 検査済みの一覧。空の項目があれば ValueError
    """

    # DBから新しい順に取る。DBのエラーはそのまま伝える
    items = dependencies.repository.getSummarizedItem(ARTICLE_LIST_LIMIT)

    # 4項目が空でないか検査する。空ならログに書いて、呼び出し元にエラーを伝える
    try:
        return getRule(items)
    except ValueError:
        logging.exception("GETで返す4項目に空があります")
        raise


def getDetailHandler(
    articleId: str, dependencies: HandlerDependencies
) -> ArticleDetail:
    """
    idの記事1件(要約・元ソースのページ用の5項目)を取り、検査して返す(要約済みの記事だけ)
    @param articleId: 記事のid
    @param dependencies: 外部部品のまとめ
    @return: 検査済みの記事1件。無い・未要約なら LookupError、空の項目があれば ValueError
    """

    # DBから1件取る。DBのエラーはそのまま伝える。無い・未要約は、削除済みとして普通に起きる
    detail = dependencies.repository.getArticleDetail(articleId)
    if detail is None:
        raise LookupError(f"article not found: {articleId}")

    # 5項目が空でないか検査する。空ならログに書いて、呼び出し元にエラーを伝える
    try:
        return getDetailRule(detail)
    except ValueError:
        logging.exception(
            "GET /articles/{id} で返す5項目に空があります: id=%s", articleId
        )
        raise


def registerFetchSites(dependencies: HandlerDependencies) -> None:
    """
    取得先URLの一覧(FETCH_SITE_URLS)と同じになるよう、fetchSiteテーブルを更新する
    @param dependencies: 外部部品のまとめ
    @return: なし。失敗は例外のまま伝える
    """

    dependencies.repository.replaceFetchURL(FETCH_SITE_URLS)


def fetchHandler(urls: list[str], dependencies: HandlerDependencies) -> None:
    """
    URLを1つずつ取得して保存し、終わったら summarizeHandler、deleteExpiredArticles の順に動かす
    @param urls: 取得先URLの一覧
    @param dependencies: 外部部品のまとめ
    @return: なし。1件の失敗は記録して次へ進み、例外は外に出さない
    """

    # URLを1つずつ処理する。1つの失敗で全体を止めない
    for url in urls:
        fetchUrl(url, dependencies)

    # 取得が終わったら要約に進む
    summarizeHandler(dependencies)

    # 取得や要約が失敗しても、最後に古い記事を消す
    deleteExpiredArticles(dependencies, datetime.now(timezone.utc))


def fetchUrl(url: str, dependencies: HandlerDependencies) -> None:
    """
    1つのURLから記事を取得し、新しい記事だけ保存する
    @param url: 取得先URL
    @param dependencies: 外部部品のまとめ
    @return: なし。失敗は記録して終了する
    """

    # 記事を取得する。失敗したら記録して、次のURLへ戻る
    try:
        articles = fetchArticles(url, dependencies)
    except Exception:
        logging.exception("取得に失敗しました: %s", url)
        return

    # 記事を1件ずつ保存する
    for article in articles:
        saveArticleIfNew(article, dependencies)


def fetchArticles(url: str, dependencies: HandlerDependencies) -> list[Article]:
    """
    URLの種類に合わせた方法で、記事を取得する(RSSならrssReader、それ以外はscraper)
    @param url: 取得先URL
    @param dependencies: 外部部品のまとめ
    @return: 取得した記事。取得に失敗すれば例外
    """

    # RSSのURLは、RSSの窓口で取る
    if isRssFeedUrl(url):
        return dependencies.rssReader.fetchRssArticles(url)

    # それ以外は、一覧ページをたどる窓口で取る
    return dependencies.scraper.scrapeArticles(url)


def saveArticleIfNew(article: Article, dependencies: HandlerDependencies) -> None:
    """
    記事が新しければ保存する(重複や空の項目がある記事は保存しない)
    @param article: 取得した記事
    @param dependencies: 外部部品のまとめ
    @return: なし。失敗は記録して終了する
    """

    # 保存してよいか、domainの規則で判断する
    try:
        existingArticle = dependencies.repository.getArticle(article.id)
        if not fetchRule(article, existingArticle):
            logging.warning("保存しません(重複または空の項目): id=%s", article.id)
            return

        # 保存する
        dependencies.repository.saveArticle(article)
    except Exception:
        logging.exception("記事の保存に失敗しました: id=%s", article.id)


def summarizeHandler(dependencies: HandlerDependencies) -> None:
    """
    未要約の記事を1件ずつ要約して保存する
    @param dependencies: 外部部品のまとめ
    @return: なし。1件の失敗は記録して次へ進み、例外は外に出さない
    """

    # 全記事のidを取る。失敗したら記録して終了する
    try:
        articleIds = dependencies.repository.getArticleIds()
    except Exception:
        logging.exception("記事のid一覧の取得に失敗しました")
        return

    # 記事を1件ずつ要約する。1件の失敗で全体を止めない
    for articleId in articleIds:
        summarizeArticle(articleId, dependencies)


def summarizeArticle(articleId: str, dependencies: HandlerDependencies) -> None:
    """
    1件の記事を要約して保存する(要約すべきでない記事は何もしない)
    @param articleId: 記事のid
    @param dependencies: 外部部品のまとめ
    @return: なし。失敗は記録して終了する
    """

    # 要約すべき記事か確かめる
    try:
        article = dependencies.repository.getArticle(articleId)
        if article is None or not summarizeRule(article):
            return

        # 要約を依頼して、翻訳した題名と要約を保存する
        translatedTitle, summarizedBody = dependencies.summarizer.summarizeText(
            article.title, article.fetchedBody
        )
        dependencies.repository.saveSummarizedItem(
            SummarizedItem(articleId, translatedTitle, summarizedBody)
        )
    except Exception:
        logging.exception("要約に失敗しました: id=%s", articleId)


def deleteExpiredArticles(dependencies: HandlerDependencies, now: datetime) -> None:
    """
    要約から SUMMARY_RETENTION_HOURS 時間以上たった記事を削除する
    @param dependencies: 外部部品のまとめ
    @param now: 実行時刻(タイムゾーン付き)
    @return: なし。失敗は記録して終了し、例外は外に出さない
    """

    # 境目の時刻を求め、それ以前に要約した記事を消す。失敗したら記録して、次の実行でやり直す
    try:
        cutoff = getRetentionCutoff(now)
        deletedCount = dependencies.repository.deleteSummarizedBefore(cutoff)
        logging.info(
            "古い記事を削除しました: %d件(要約日時が %s 以前)", deletedCount, cutoff
        )
    except Exception:
        logging.exception("古い記事の削除に失敗しました")
