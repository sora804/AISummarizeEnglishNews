import pytest
from fastapi import FastAPI, status
from fastapi.testclient import TestClient

from api.api import getRouter
from domain.models import Article


@pytest.fixture
def client(dependencies):
    app = FastAPI()
    app.include_router(getRouter(dependencies))
    return TestClient(app)


def getRouter_success_test(client, repository):
    repository.articles["1"] = Article("1", "題名", "body", "要約")
    # 未要約の記事が混ざっても、500にせず一覧から除く
    repository.articles["2"] = Article("2", "title", "body", None)

    response = client.get("/articles")

    assert response.status_code == status.HTTP_200_OK
    assert response.json() == [{"id": "1", "title": "題名", "summarizedBody": "要約"}]


def getRouter_error_test(client, repository):
    # 要約済みなのに題名が空(DBの異常)なら500
    repository.articles["1"] = Article("1", "", "body", "要約")
    assert client.get("/articles").status_code == status.HTTP_500_INTERNAL_SERVER_ERROR

    # DBのエラーも500
    repository.shouldFail = True
    assert client.get("/articles").status_code == status.HTTP_500_INTERNAL_SERVER_ERROR

    # GET以外は許可しない
    assert client.post("/articles").status_code == status.HTTP_405_METHOD_NOT_ALLOWED
