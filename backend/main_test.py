from fastapi import FastAPI

from main import createApp


def createApp_success_test(dependencies):
    app = createApp(dependencies)

    paths = set(app.openapi()["paths"])

    assert isinstance(app, FastAPI)
    assert "/articles" in paths


def createApp_error_test(dependencies):
    paths = set(createApp(dependencies).openapi()["paths"])

    # 設計書: GETのみで、要約などの別APIは作らない
    assert "/summarize" not in paths
