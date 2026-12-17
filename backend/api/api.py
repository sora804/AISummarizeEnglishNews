import logging
from dataclasses import asdict

from fastapi import APIRouter, HTTPException

from services.dependencies import HandlerDependencies
from services.services import getHandler


def getRouter(dependencies: HandlerDependencies) -> APIRouter:
    """
    GET /articles を持つルーターを作る(成功200、検査失敗500)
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
            return [asdict(item) for item in getHandler(dependencies)]
        except Exception:
            logging.exception("GET /articles に失敗しました")
            raise HTTPException(status_code=500, detail="internal error")

    return router
