import os
from datetime import datetime

import psycopg

from domain.models import Article, ArticleDetail, SummarizedItem

CREATE_TABLE_SQL = """
CREATE TABLE IF NOT EXISTS fetch_site (
    id SERIAL PRIMARY KEY,
    url TEXT NOT NULL UNIQUE CHECK (url <> '')
);
CREATE TABLE IF NOT EXISTS article (
    id TEXT PRIMARY KEY CHECK (id <> ''),
    title TEXT NOT NULL CHECK (title <> ''),
    fetched_body TEXT NOT NULL CHECK (fetched_body <> ''),
    summarized_body TEXT,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    summarized_at TIMESTAMPTZ
);
"""


def connectDatabase() -> psycopg.Connection:
    """
    環境変数 DATABASE_URL のDBに接続する
    @return: DBの接続(with文で使うと、成功時に確定し、失敗時に取り消す)
    """

    return psycopg.connect(os.environ["DATABASE_URL"])


def CreateTable() -> None:
    """
    fetchSiteテーブルとArticleテーブルを無ければ作る
    @return: なし
    """

    with connectDatabase() as connection:
        connection.execute(CREATE_TABLE_SQL)


def getFetchURL() -> list[str]:
    """
    fetchSiteテーブルの取得先URLを全て返す
    @return: URLの一覧
    """

    with connectDatabase() as connection:
        rows = connection.execute("SELECT url FROM fetch_site ORDER BY id").fetchall()
    return [row[0] for row in rows]


def replaceFetchURL(urls: list[str]) -> None:
    """
    fetchSiteテーブルを、渡した一覧と同じにする(足りないURLを追加し、余分なURLを削除する)
    @param urls: 取得先URLの一覧
    @return: なし。空文字のURLがあれば ValueError。失敗したら何も変えない
    """

    # 空文字のURLは、DBに触る前に断る
    if any(not url for url in urls):
        raise ValueError("取得先URLに空文字があります")

    # 余分なURLを消し、足りないURLを足す。with文の中なので、まとめて1回で確定する
    with connectDatabase() as connection:
        connection.execute(
            "DELETE FROM fetch_site WHERE NOT (url = ANY(%s::text[]))", (urls,)
        )
        for url in urls:
            connection.execute(
                "INSERT INTO fetch_site (url) VALUES (%s) ON CONFLICT (url) DO NOTHING",
                (url,),
            )


def saveArticle(article: Article) -> None:
    """
    記事(id, title, fetchedBody)をArticleテーブルに保存する
    @param article: 保存する記事
    @return: なし。同じidが既にあればエラー
    """

    with connectDatabase() as connection:
        connection.execute(
            "INSERT INTO article (id, title, fetched_body) VALUES (%s, %s, %s)",
            (article.id, article.title, article.fetchedBody),
        )


def getArticle(articleId: str) -> Article | None:
    """
    idでArticleテーブルの1行を取る
    @param articleId: 記事のid
    @return: 記事。無ければNone
    """

    with connectDatabase() as connection:
        row = connection.execute(
            "SELECT id, title, fetched_body, summarized_body FROM article WHERE id = %s",
            (articleId,),
        ).fetchone()
    return None if row is None else Article(*row)


def getArticleIds() -> list[str]:
    """
    Articleテーブルの全idを返す(要約の対象を調べるため)
    @return: idの一覧
    """

    with connectDatabase() as connection:
        rows = connection.execute(
            "SELECT id FROM article ORDER BY fetched_at"
        ).fetchall()
    return [row[0] for row in rows]


def saveSummarizedItem(item: SummarizedItem) -> None:
    """
    要約と翻訳した題名を、同じidの行に保存する
    @param item: 保存する3項目
    @return: なし。idの行が無ければエラー
    """

    with connectDatabase() as connection:
        cursor = connection.execute(
            "UPDATE article SET title = %s, summarized_body = %s, summarized_at = clock_timestamp() "
            "WHERE id = %s",
            (item.title, item.summarizedBody, item.id),
        )
        # 更新された行が無ければ、idが存在しないのでエラーにする
        if cursor.rowcount == 0:
            raise LookupError(f"article not found: {item.id}")


def deleteSummarizedBefore(cutoff: datetime) -> int:
    """
    要約日時が cutoff 以前の行を削除する(未要約の行は消さない)
    @param cutoff: 境目の時刻(タイムゾーン付き)。この時刻以前に要約した行を消す
    @return: 削除した件数。タイムゾーンが無ければ ValueError。失敗したら何も変えない
    """

    # タイムゾーンが無い時刻は、DB側でどの時刻とみなすかがあいまいなため、DBに触る前に断る
    if cutoff.tzinfo is None:
        raise ValueError("境目の時刻には、タイムゾーンが必要です")

    # 要約済みで、要約日時が境目以前の行を消す。with文の中なので、1回で確定する
    with connectDatabase() as connection:
        cursor = connection.execute(
            "DELETE FROM article WHERE summarized_at IS NOT NULL AND summarized_at <= %s",
            (cutoff,),
        )
    return cursor.rowcount


def getSummarizedItem(limit: int) -> list[SummarizedItem]:
    """
    要約済みの記事の id, title, summarizedBody, fetchedAt を新しい順に取る
    @param limit: 最大件数
    @return: 4項目の一覧(未要約の行は含まない。空の項目の検査はしない)
    """

    with connectDatabase() as connection:
        rows = connection.execute(
            "SELECT id, title, summarized_body, fetched_at FROM article "
            "WHERE summarized_body IS NOT NULL AND summarized_body <> '' "
            "ORDER BY fetched_at DESC LIMIT %s",
            (limit,),
        ).fetchall()
    return [SummarizedItem(*row) for row in rows]


def getArticleDetail(articleId: str) -> ArticleDetail | None:
    """
    idの記事1件を、5項目(id, title, summarizedBody, fetchedBody, fetchedAt)で取る(要約済みの記事だけ)
    @param articleId: 記事のid
    @return: 記事1件。行が無い、または未要約なら None(空の項目の検査はしない)
    """

    # 未要約の記事は、URL指定でも見せないので、SQLで除く
    with connectDatabase() as connection:
        row = connection.execute(
            "SELECT id, title, summarized_body, fetched_body, fetched_at FROM article "
            "WHERE id = %s AND summarized_body IS NOT NULL AND summarized_body <> ''",
            (articleId,),
        ).fetchone()
    return None if row is None else ArticleDetail(*row)
