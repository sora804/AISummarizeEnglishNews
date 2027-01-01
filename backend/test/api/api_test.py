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


def getRouter_success_test(client, repository, fakeFetchedAt):
    repository.articles["1"] = Article("1", "題名", "english body", "要約")
    # 未要約の記事が混ざっても、500にせず一覧から除く
    repository.articles["2"] = Article("2", "title", "body", None)

    # GET /articles: 一覧用の4項目
    response = client.get("/articles")
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == [
        {
            "id": "1",
            "title": "題名",
            "summarizedBody": "要約",
            "fetchedAt": fakeFetchedAt.isoformat(),
        }
    ]

    # GET /articles/{id}: 要約と元ソースのページ用の5項目
    response = client.get("/articles/1")
    assert response.status_code == status.HTTP_200_OK
    assert response.json() == {
        "id": "1",
        "title": "題名",
        "summarizedBody": "要約",
        "fetchedBody": "english body",
        "fetchedAt": fakeFetchedAt.isoformat(),
    }


def getRouter_error_test(client, repository):
    # 記事1件: 記事が無ければ 404
    response = client.get("/articles/no-such-id")
    assert response.status_code == status.HTTP_404_NOT_FOUND
    assert response.json() == {"detail": "not found"}

    # 記事1件: 未要約の記事も 404
    repository.articles["2"] = Article("2", "title", "body", None)
    assert client.get("/articles/2").status_code == status.HTTP_404_NOT_FOUND

    # 要約済みなのに題名が空(DBの異常)なら、一覧も記事1件も500。内部の詳細は返さない
    repository.articles["3"] = Article("3", "", "body", "要約")
    assert client.get("/articles").status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    response = client.get("/articles/3")
    assert response.status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert response.json() == {"detail": "internal error"}

    # DBのエラーも500
    repository.shouldFail = True
    assert client.get("/articles").status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    assert (
        client.get("/articles/1").status_code == status.HTTP_500_INTERNAL_SERVER_ERROR
    )

    # GET以外は許可しない
    assert client.post("/articles").status_code == status.HTTP_405_METHOD_NOT_ALLOWED
