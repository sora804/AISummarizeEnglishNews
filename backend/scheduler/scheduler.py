from services.dependencies import HandlerDependencies


def scheduler(dependencies: HandlerDependencies) -> None:
    """
    cronから起動され、取得先URLを読んで fetchHandler を動かす(時刻はcron側の設定)
    @param dependencies: 外部部品のまとめ
    @return: なし。失敗は記録して終了し、例外は外に出さない
    """
