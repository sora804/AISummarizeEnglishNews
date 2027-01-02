from dataclasses import dataclass

from domain.models import ArticleRepository, RssReader, Scraper, Summarizer


@dataclass(frozen=True)
class HandlerDependencies:
    """
    ハンドラーが使う外部部品のまとめ(引数を3つ以内に保つため)
    @param repository: DB操作の窓口
    @param scraper: 記事取得の窓口(一覧ページをたどる)
    @param rssReader: RSSでの記事取得の窓口
    @param summarizer: 要約の窓口
    """

    repository: ArticleRepository
    scraper: Scraper
    rssReader: RssReader
    summarizer: Summarizer
