from domain.models import Article


def summarizeRule(article: Article) -> bool:
    """
    記事を要約すべきか判断する
    @param article: DBにある記事
    @return: 要約すべきならTrue(要約済み、title・本文が空ならFalse)
    """

    # 要約済みなら要約しない
    if article.summarizedBody:
        return False

    # 空の項目があれば要約しない
    return bool(article.id and article.title and article.fetchedBody)
