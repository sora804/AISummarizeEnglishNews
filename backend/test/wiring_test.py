from infra import connectAI, db, rssReader, scraper
from services.dependencies import HandlerDependencies
from wiring import createRealDependencies


def createRealDependencies_success_test():
    dependencies = createRealDependencies()

    assert isinstance(dependencies, HandlerDependencies)
    assert dependencies.repository is db
    assert dependencies.scraper is scraper
    assert dependencies.rssReader is rssReader
    assert dependencies.summarizer is connectAI


def createRealDependencies_error_test():
    dependencies = createRealDependencies()

    # 本物を渡すだけで、接続や取得はまだ行わない(呼ぶまで外部に触れない)
    assert callable(dependencies.repository.getArticle)
    assert callable(dependencies.scraper.scrapeArticles)
    assert callable(dependencies.rssReader.fetchRssArticles)
    assert callable(dependencies.summarizer.summarizeText)
