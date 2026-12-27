import pytest

from infra import settings


@pytest.fixture(autouse=True)
def skipDotenvFile(monkeypatch):
    # 実際の .env を読まないようにする
    monkeypatch.setattr(settings, "load_dotenv", lambda: None)


def loadSettings_success_test(monkeypatch):
    monkeypatch.setenv("GEMINI_API_KEY", "key")
    monkeypatch.setenv("DATABASE_URL", "postgresql://x/y")
    monkeypatch.setenv("SCHEDULE_CRON", "0 8 * * *")

    assert settings.loadSettings() == settings.Settings(
        "key", "postgresql://x/y", "0 8 * * *"
    )


@pytest.mark.parametrize("missingKey", settings.REQUIRED_KEYS)
def loadSettings_error_test(monkeypatch, missingKey):
    for key in settings.REQUIRED_KEYS:
        monkeypatch.setenv(key, "value")
    monkeypatch.delenv(missingKey)

    with pytest.raises(ValueError, match=missingKey):
        settings.loadSettings()
