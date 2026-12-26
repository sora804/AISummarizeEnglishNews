import pytest
from fastapi import FastAPI
from fastapi.testclient import TestClient

import main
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


def createRealApp_success_test(monkeypatch):
    # 起動時にテーブルを作る(本物のDBの代わりに、呼ばれた回数を数える)
    calls = []
    monkeypatch.setattr(main.db, "CreateTable", lambda: calls.append("called"))
    app = main.createRealApp()

    with TestClient(app):
        assert calls == ["called"]
    assert "/articles" in set(app.openapi()["paths"])


def createRealApp_error_test(monkeypatch):
    # テーブルを作れなければ、例外で起動を止める
    def failCreateTable():
        raise RuntimeError("db error")

    monkeypatch.setattr(main.db, "CreateTable", failCreateTable)

    with pytest.raises(RuntimeError, match="db error"):
        with TestClient(main.createRealApp()):
            pass
