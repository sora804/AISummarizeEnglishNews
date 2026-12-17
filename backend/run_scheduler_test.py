import pytest

import run_scheduler


def runScheduler_success_test(monkeypatch):
    calls = []
    monkeypatch.setattr(run_scheduler, "loadSettings", lambda: calls.append("settings"))
    monkeypatch.setattr(run_scheduler.db, "CreateTable", lambda: calls.append("table"))
    monkeypatch.setattr(run_scheduler, "createRealDependencies", lambda: "deps")
    monkeypatch.setattr(run_scheduler, "scheduler", lambda deps: calls.append(deps))

    run_scheduler.runScheduler()

    assert calls == ["settings", "table", "deps"]


def runScheduler_error_test(monkeypatch):
    calls = []

    def failToLoadSettings():
        raise ValueError("missing environment variables")

    monkeypatch.setattr(run_scheduler, "loadSettings", failToLoadSettings)
    monkeypatch.setattr(run_scheduler, "scheduler", lambda deps: calls.append(deps))

    # 設定が無ければ例外を出し、取得は動かさない
    with pytest.raises(ValueError):
        run_scheduler.runScheduler()
    assert calls == []
