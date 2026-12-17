from domain.models import SummarizedItem
from services.dependencies import HandlerDependencies


def getHandler(dependencies: HandlerDependencies) -> list[SummarizedItem]:
    """
    新しい順に20件を取り、3項目が非空か検査して返す
    @param dependencies: 外部部品のまとめ
    @return: 検査済みの一覧。空の項目があれば ValueError
    """


def fetchHandler(urls: list[str], dependencies: HandlerDependencies) -> None:
    """
    URLを1つずつ取得して保存し、終わったら summarizeHandler を動かす
    @param urls: 取得先URLの一覧
    @param dependencies: 外部部品のまとめ
    @return: なし。1件の失敗は記録して次へ進み、例外は外に出さない
    """


def summarizeHandler(dependencies: HandlerDependencies) -> None:
    """
    未要約の記事を1件ずつ要約して保存する
    @param dependencies: 外部部品のまとめ
    @return: なし。1件の失敗は記録して次へ進み、例外は外に出さない
    """
