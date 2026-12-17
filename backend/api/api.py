from fastapi import APIRouter

from services.dependencies import HandlerDependencies


def getRouter(dependencies: HandlerDependencies) -> APIRouter:
    """
    GET /articles を持つルーターを作る(成功200、検査失敗500)
    @param dependencies: 外部部品のまとめ
    @return: FastAPIのルーター
    """
