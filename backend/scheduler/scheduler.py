import logging

from services.dependencies import HandlerDependencies
from services.services import fetchHandler

# cron式の項目数(分 時 日 月 曜日)
CRON_FIELD_COUNT = 5


def scheduler(dependencies: HandlerDependencies) -> None:
    """
    cronから起動され、取得先URLを読んで fetchHandler を動かす(時刻はcron側の設定)
    @param dependencies: 外部部品のまとめ
    @return: なし。失敗は記録して終了し、例外は外に出さない
    """

    # 取得先URLを読んで、取得から要約までを動かす
    try:
        urls = dependencies.repository.getFetchURL()
        fetchHandler(urls, dependencies)
    except Exception:
        logging.exception("定期実行に失敗しました")


def buildCrontabLine(schedule: str, command: str) -> str:
    """
    crontab(supercronic・cron共通)の1行を作る。時刻は設定から受け取り、ここに書かない
    @param schedule: cron式(例: 分 時 日 月 曜日の5項目)
    @param command: 実行するコマンド
    @return: crontabの1行
    """

    # cron式は5項目でなければ、誤った時刻で動くため拒否する
    if len(schedule.split()) != CRON_FIELD_COUNT or not command.strip():
        raise ValueError(f"invalid schedule or command: {schedule!r}")
    return f"{schedule.strip()} {command.strip()}"

