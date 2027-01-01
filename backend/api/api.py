import logging
from dataclasses import asdict

from fastapi import APIRouter, HTTPException, status

from services.dependencies import HandlerDependencies
from services.services import getHandler, getSourceHandler


def getRouter(dependencies: HandlerDependencies) -> APIRouter:
    """
    GET /articles と GET /articles/{id} を持つルーターを作る(成功200、見つからない404、検査失敗500)
    @param dependencies: 外部部品のまとめ
    @return: FastAPIのルーター
    """

    router = APIRouter()

    # 記事の一覧を返す。失敗は内部の詳細を出さず、500だけ返す
    @router.get("/articles")
    def listArticles() -> list[dict]:
        """
        新しい順の記事一覧を返す
        @return: 記事の辞書の一覧。失敗時は HTTP 500
        """

        try:
            # 取得日時は、タイムゾーン付きのISO 8601文字列(例: +00:00)で返す
            return [
                {
                    **asdict(item),
                    # getRule が None を弾くので、ここでは型を絞るためだけの分岐
                    "fetchedAt": item.fetchedAt.isoformat() if item.fetchedAt else None,
                }
                for item in getHandler(dependencies)
            ]
        except Exception:
            logging.exception("GET /articles に失敗しました")
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="internal error",
            )

    # 記事1件(要約と元ソース)を返す。無い・未要約は404、それ以外の失敗は内部の詳細を出さず500
    @router.get("/articles/{articleId}")
    def getArticleSource(articleId: str) -> dict:
        """
        idの記事1件を、要約・元ソースのページ用の5項目で返す
        @param articleId: 記事のid
        @return: 記事1件の辞書。無ければ HTTP 404、失敗時は HTTP 500
        """

        try:
            source = getSourceHandler(articleId, dependencies)
            return {**asdict(source), "fetchedAt": source.fetchedAt.isoformat()}
        except LookupError:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND, detail="not found"
            )
        except Exception:
            logging.exception("GET /articles/%s に失敗しました", articleId)
            raise HTTPException(
                status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                detail="internal error",
            )

    return router
