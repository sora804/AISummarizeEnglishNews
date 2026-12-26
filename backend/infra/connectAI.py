import json
import os

from google import genai
from google.genai import types

# 使うGeminiのモデル名(モデルを変えるときはここだけ直す)
# gemini-2.5-flash は 2026-12-01 に廃止され、公式の移行先がこのモデル(Gemini API の deprecations のページ)
GEMINI_MODEL = "gemini-3.5-flash-lite"

PROMPT_TEMPLATE = (
    "次の英語ニュースを日本語に翻訳・要約してください。"
    'JSONで {{"translatedTitle": 日本語の題名, "summarizedBody": 日本語の要約}} を返してください。\n'
    "題名: {title}\n本文: {body}"
)


def connectGminiAPI() -> genai.Client:
    """
    Gemini APIと接続する(接続のみ担当)
    @return: 接続済みのクライアント。APIキーが無ければエラー
    """

    return genai.Client(api_key=os.environ["GEMINI_API_KEY"])


def summarizeText(fetchedTitle: str, fetchedBody: str) -> tuple[str, str]:
    """
    Geminiに日本語の翻訳題名と要約を依頼する(最初に connectGminiAPI を呼ぶ)
    @param fetchedTitle: 英語の題名
    @param fetchedBody: 英語の本文
    @return: (translatedTitle, summarizedBody)
    """

    # 空の入力はAPIを呼ぶ前に拒否する(費用を無駄にしないため)
    if not fetchedTitle or not fetchedBody:
        raise ValueError("title and body must not be empty")

    # 接続して、JSONで答えるよう依頼する
    client = connectGminiAPI()
    response = client.models.generate_content(
        model=GEMINI_MODEL,
        contents=PROMPT_TEMPLATE.format(title=fetchedTitle, body=fetchedBody),
        config=types.GenerateContentConfig(response_mime_type="application/json"),
    )

    # 応答に本文が無ければ(安全性の遮断など)、解析せずに拒否する
    if response.text is None:
        raise ValueError("response has no text")
    return parseSummaryResponse(response.text)


def parseSummaryResponse(responseText: str) -> tuple[str, str]:
    """
    Geminiの応答(JSON文字列)から、翻訳題名と要約を取り出す
    @param responseText: 応答のJSON文字列
    @return: (translatedTitle, summarizedBody)。JSONでない、または項目が無ければ ValueError
    """

    # JSONの形を確かめる
    answer = json.loads(responseText)
    if not isinstance(answer, dict):
        raise ValueError("response is not a JSON object")

    # 2項目を取り出す
    try:
        return answer["translatedTitle"], answer["summarizedBody"]
    except KeyError as error:
        raise ValueError(f"missing key in response: {error}") from error
