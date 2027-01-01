from domain.models import ArticleSource, SummarizedItem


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


def getSourceRule(source: ArticleSource) -> ArticleSource:
    """
    GET /articles/{id} で返す5項目(id, title, summarizedBody, fetchedBody, fetchedAt)が全て非空か検査する
    @param source: DBから取得した記事1件
    @return: 検査済みの記事1件。空の項目が1つでもあれば ValueError
    """

    # 空の項目が1つでもあれば失敗にする(未要約の記事は db が除くので、空があれば異常)
    if (
        not source.id
        or not source.title
        or not source.summarizedBody
        or not source.fetchedBody
        or source.fetchedAt is None
    ):
        raise ValueError(f"empty field in source: id={source.id!r}")
    return source
