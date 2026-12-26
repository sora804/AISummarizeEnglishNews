from domain.models import SummarizedItem


def getRule(items: list[SummarizedItem]) -> list[SummarizedItem]:
    """
    GETで返す3項目(id, title, summarizedBody)が全て非空か検査する(未要約の記事は db が除くので、空があれば異常)
    @param items: DBから取得した行の一覧
    @return: 検査済みの一覧。空の項目が1つでもあれば ValueError
    """

    # 空の項目がある行が1つでもあれば、一覧全体を失敗にする
    for item in items:
        if not item.id or not item.title or not item.summarizedBody:
            raise ValueError(f"empty field in item: id={item.id!r}")
    return items
