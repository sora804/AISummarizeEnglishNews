from fastapi import FastAPI

from api.api import getRouter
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


# 起動コマンド: uv run uvicorn main:app --env-file .env
app = createApp(createRealDependencies())
