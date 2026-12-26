import logging

from infra import db
from infra.settings import loadSettings
from scheduler.scheduler import scheduler
from services.services import registerFetchSites
from wiring import createRealDependencies


def runScheduler() -> None:
    """
    cronから起動される入口。設定を読み、テーブルを用意し、取得先URLを登録し、取得と要約を動かす
    @return: なし。設定やDBの準備、取得先URLの登録に失敗すれば例外(cronのログに残すため)
    """

    # 設定を読み、DBのテーブルを無ければ作る
    loadSettings()
    db.CreateTable()

    # 取得先URLを、コードの一覧と同じにする
    dependencies = createRealDependencies()
    registerFetchSites(dependencies)

    # 本物の部品で、取得から要約までを動かす
    scheduler(dependencies)


if __name__ == "__main__":
    logging.basicConfig(level=logging.INFO)
    runScheduler()
