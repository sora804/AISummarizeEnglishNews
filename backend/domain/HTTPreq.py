from domain.models import ArticleDetail, SummarizedItem


def getRule(items: list[SummarizedItem]) -> list[SummarizedItem]:
    """
    GETで返す4項目(id, title, summarizedBody, fetchedAt)が全て非空か検査する(未要約の記事は db が除くので、空があれば異常)
    @param items: DBから取得した行の一覧
    @return: 検査済みの一覧。空の項目が1つでもあれば ValueError
    """

    # 空の項目がある行が1つでもあれば、一覧全体を失敗にする
    for item in items:
        if (
            not item.id
            or not item.title
            or not item.summarizedBody
            or item.fetchedAt is None
        ):
            raise ValueError(f"empty field in item: id={item.id!r}")
    return items


def getDetailRule(detail: ArticleDetail) -> ArticleDetail:
    """
    GET /articles/{id} で返す5項目(id, title, summarizedBody, fetchedBody, fetchedAt)が全て非空か検査する
    @param detail: DBから取得した記事1件
    @return: 検査済みの記事1件。空の項目が1つでもあれば ValueError
    """

    # 空の項目が1つでもあれば失敗にする(未要約の記事は db が除くので、空があれば異常)
    if (
        not detail.id
        or not detail.title
        or not detail.summarizedBody
        or not detail.fetchedBody
        or detail.fetchedAt is None
    ):
        raise ValueError(f"empty field in detail: id={detail.id!r}")
    return detail
