from domain.models import Article, SummarizedItem


def CreateTable() -> None:
    """
    fetchSiteテーブルとArticleテーブルを無ければ作る
    @return: なし
    """


def getFetchURL() -> list[str]:
    """
    fetchSiteテーブルの取得先URLを全て返す
    @return: URLの一覧
    """


def saveArticle(article: Article) -> None:
    """
    記事(id, title, fetchedBody)をArticleテーブルに保存する
    @param article: 保存する記事
    @return: なし。同じidが既にあればエラー
    """


def getArticle(articleId: str) -> Article | None:
    """
    idでArticleテーブルの1行を取る
    @param articleId: 記事のid
    @return: 記事。無ければNone
    """


def getArticleIds() -> list[str]:
    """
    Articleテーブルの全idを返す(要約の対象を調べるため)
    @return: idの一覧
    """


def saveSummarizedItem(item: SummarizedItem) -> None:
    """
    要約と翻訳した題名を、同じidの行に保存する
    @param item: 保存する3項目
    @return: なし。idの行が無ければエラー
    """


def getSummarizedItem(limit: int) -> list[SummarizedItem]:
    """
    id, title, summarizedBodyを新しい順に取る
    @param limit: 最大件数
    @return: 3項目の一覧(空の項目の検査はしない)
    """
