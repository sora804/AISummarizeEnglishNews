from domain.models import Article


def summarizeRule(article: Article) -> bool:
    """
    記事を要約すべきか判断する
    @param article: DBにある記事
    @return: 要約すべきならTrue(要約済み、title・本文が空ならFalse)
    """
