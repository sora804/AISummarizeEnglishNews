from domain.models import SummarizedItem


def getRule(items: list[SummarizedItem]) -> list[SummarizedItem]:
    """
    GETで返す3項目(id, title, summarizedBody)が全て非空か検査する
    @param items: DBから取得した行の一覧
    @return: 検査済みの一覧。空の項目が1つでもあれば ValueError
    """
