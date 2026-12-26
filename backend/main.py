from collections.abc import AsyncIterator
from contextlib import asynccontextmanager

from fastapi import FastAPI

from api.api import getRouter
from infra import db
from services.dependencies import HandlerDependencies
from wiring import createRealDependencies


def createApp(dependencies: HandlerDependencies) -> FastAPI:
    """
    FastAPIアプリを作り、ルーターを登録する
    @param dependencies: 外部部品のまとめ
    @return: FastAPIアプリ
    """

    app = FastAPI()
    app.include_router(getRouter(dependencies))
    return app


@asynccontextmanager
async def createTablesOnStartup(app: FastAPI) -> AsyncIterator[None]:
    """
    API の起動時に、テーブルが無ければ作る
    @param app: 起動する FastAPI アプリ
    @return: なし。テーブルを作れなければ例外(起動を止める)
    """

    # 起動時にテーブルを用意する。import しただけでは DB に接続しない
    db.CreateTable()
    yield


def createRealApp() -> FastAPI:
    """
    本物のinfraで createApp を呼び、起動時にテーブルを作るようにする
    @return: uvicorn の起動対象になる FastAPI アプリ
    """

    app = createApp(createRealDependencies())
    app.router.lifespan_context = createTablesOnStartup
    return app


# 起動コマンド: uv run uvicorn main:app --env-file .env
app = createRealApp()
