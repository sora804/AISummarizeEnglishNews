from fastapi import FastAPI

from main import UnimplementedScraper, createApp


def createApp_success_test(dependencies):
    app = createApp(dependencies)

    paths = {route.path for route in app.routes}

    assert isinstance(app, FastAPI)
    assert "/articles" in paths


def createApp_error_test(dependencies):
    client_paths = {route.path for route in createApp(dependencies).routes}

    # 登録していないパスは無い
    assert "/summarize" not in client_paths


def scrapeArticles_error_test():
    import pytest

    with pytest.raises(NotImplementedError):
        UnimplementedScraper().scrapeArticles("https://a.example")
