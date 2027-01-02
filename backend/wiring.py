from infra import connectAI, db, rssReader, scraper
from services.dependencies import HandlerDependencies


def createRealDependencies() -> HandlerDependencies:
    """
    本物のinfraをまとめる(配線は起動部だけで行う。設計書4章ルール2)
    @return: 本物の部品を持つHandlerDependencies
    """

    return HandlerDependencies(db, scraper, rssReader, connectAI)
