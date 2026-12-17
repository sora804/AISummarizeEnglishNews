from google import genai


def connectGminiAPI() -> None:
    """
    Gemini APIと接続する(接続のみ担当)
    @return: なし。APIキーが無ければエラー
    """


def summarizeByGemini(fetchedTitle: str, fetchedBody: str) -> tuple[str, str]:
    """
    Geminiに日本語の翻訳題名と要約を依頼する(最初に connectGminiAPI を呼ぶ)
    @param fetchedTitle: 英語の題名
    @param fetchedBody: 英語の本文
    @return: (translatedTitle, summarizedBody)
    """
