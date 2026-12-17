import os
from dataclasses import dataclass

from dotenv import load_dotenv

# 必須の環境変数名。秘密情報と実行時刻をコードに書かないため、全て .env から読む
REQUIRED_KEYS = ("GEMINI_API_KEY", "DATABASE_URL", "SCHEDULE_CRON")


@dataclass(frozen=True)
class Settings:
    """
    起動に必要な設定
    @param geminiApiKey: Gemini APIのキー
    @param databaseUrl: DBの接続先
    @param scheduleCron: 定期実行のcron式(例: 分 時 日 月 曜日)
    """

    geminiApiKey: str
    databaseUrl: str
    scheduleCron: str


def loadSettings() -> Settings:
    """
    .env と環境変数から設定を読む(環境変数が優先)
    @return: 設定。必須の項目が無ければ ValueError
    """

    # .env があれば読み込む(既にある環境変数は上書きしない)
    load_dotenv()

    # 足りない項目をまとめて報告する
    missing = [key for key in REQUIRED_KEYS if not os.environ.get(key)]
    if missing:
        raise ValueError(f"missing environment variables: {', '.join(missing)}")
    return Settings(
        os.environ["GEMINI_API_KEY"],
        os.environ["DATABASE_URL"],
        os.environ["SCHEDULE_CRON"],
    )
