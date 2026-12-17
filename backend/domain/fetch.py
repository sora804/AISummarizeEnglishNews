from domain.models import Article


def fetchRule(scrapedArticle: Article, existingArticle: Article | None) -> bool:
    """
    取得した記事をDBに保存してよいか判断する
    @param scrapedArticle: Scrapyで取得した記事
    @param existingArticle: 同じidでDBにある記事。無ければNone
    @return: 保存してよければTrue(id重複、title・本文が空ならFalse)
    """

    # 同じidがDBにあれば保存しない
    if existingArticle is not None:
        return False

    # 空の項目があれば保存しない
    return bool(
        scrapedArticle.id and scrapedArticle.title and scrapedArticle.fetchedBody
    )
