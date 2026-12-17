from fastapi import FastAPI

from api.api import getRouter
from domain.models import Article
from infra import connectAI, db
from services.dependencies import HandlerDependencies


class UnimplementedScraper:
    """
    Scraperの実物ができるまでの仮置き。GETでは使わないため、呼ばれたらエラーにする
    """

    def scrapeArticles(self, url: str) -> list[Article]:
        raise NotImplementedError("Scraperの実物は未実装")


def createApp(dependencies: HandlerDependencies) -> FastAPI:
    """
    FastAPIアプリを作り、ルーターを登録する
    @param dependencies: 外部部品のまとめ
    @return: FastAPIアプリ
    """

    app = FastAPI()
    app.include_router(getRouter(dependencies))
    return app


def createRealDependencies() -> HandlerDependencies:
    """
    本物のinfraをまとめる(配線は起動部で行う。設計書4章ルール2)
    @return: 本物の部品を持つHandlerDependencies
    """

    return HandlerDependencies(db, UnimplementedScraper(), connectAI)


# 起動コマンド: uv run uvicorn main:app
app = createApp(createRealDependencies())
