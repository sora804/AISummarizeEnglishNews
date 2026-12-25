import json
from types import SimpleNamespace

import pytest

from infra import connectAI


class FakeGeminiClient:
    """
    Gemini APIの代用。応答は {"translatedTitle", "summarizedBody"} のJSON文字列とする
    """

    def __init__(self, responseText: str | None) -> None:
        self.models = SimpleNamespace(
            generate_content=lambda **kwargs: SimpleNamespace(text=responseText)
        )


@pytest.fixture
def fakeGemini(monkeypatch):
    def install(responseText: str | None) -> None:
        monkeypatch.setattr(
            connectAI.genai, "Client", lambda **kwargs: FakeGeminiClient(responseText)
        )

    monkeypatch.setenv("GEMINI_API_KEY", "dummy-key")
    return install


def connectGminiAPI_success_test(fakeGemini, monkeypatch):
    createdClients = []
    fakeGemini("{}")
    originalClient = connectAI.genai.Client
    monkeypatch.setattr(
        connectAI.genai,
        "Client",
        lambda **kwargs: createdClients.append(kwargs) or originalClient(**kwargs),
    )

    connectAI.connectGminiAPI()

    assert len(createdClients) == 1


def connectGminiAPI_error_test(monkeypatch):
    monkeypatch.delenv("GEMINI_API_KEY", raising=False)

    with pytest.raises(Exception):
        connectAI.connectGminiAPI()


def summarizeByGemini_success_test(fakeGemini):
    fakeGemini(json.dumps({"translatedTitle": "日本語題名", "summarizedBody": "要約"}))

    assert connectAI.summarizeByGemini("title", "body") == ("日本語題名", "要約")


def summarizeByGemini_error_test(fakeGemini):
    # 応答がJSONでなければ ValueError
    fakeGemini("JSONではない応答")
    with pytest.raises(ValueError):
        connectAI.summarizeByGemini("title", "body")

    # 応答に本文が無ければ ValueError
    fakeGemini(None)
    with pytest.raises(ValueError):
        connectAI.summarizeByGemini("title", "body")

    # 入力が空なら ValueError
    fakeGemini("{}")
    with pytest.raises(ValueError):
        connectAI.summarizeByGemini("", "")


def parseSummaryResponse_success_test():
    text = json.dumps({"translatedTitle": "題名", "summarizedBody": "要約"})

    assert connectAI.parseSummaryResponse(text) == ("題名", "要約")


@pytest.mark.parametrize(
    "text",
    [
        "JSONではない",  # JSONでない
        "[1, 2]",  # オブジェクトでない
        '{"translatedTitle": "題名"}',  # 要約が無い
    ],
)
def parseSummaryResponse_error_test(text):
    with pytest.raises(ValueError):
        connectAI.parseSummaryResponse(text)
