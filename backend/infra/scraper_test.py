import hashlib
import json
import subprocess

import pytest
from scrapy.http import HtmlResponse

from domain.models import Article
from infra import scraper

URL = "https://a.example/news/1"
HTML = "<html><head><title> Title </title></head><body><p>one</p><p> two </p></body></html>"


def makeResponse(html: str) -> HtmlResponse:
    return HtmlResponse(url=URL, body=html, encoding="utf-8")


def parseArticle_success_test():
    article = scraper.parseArticle(makeResponse(HTML))

    articleId = hashlib.sha256(URL.encode()).hexdigest()
    assert article == Article(articleId, "Title", "one two")


def parseArticle_error_test():
    # 題名も本文も無いページは、空の項目になる(保存の可否は fetchRule が決める)
    article = scraper.parseArticle(makeResponse("<html></html>"))

    assert (article.title, article.fetchedBody) == ("", "")


def scrapeArticles_success_test(monkeypatch):
    output = json.dumps(
        [{"id": "1", "title": "t", "fetchedBody": "b", "summarizedBody": None}]
    )
    monkeypatch.setattr(
        scraper.subprocess,
        "run",
        lambda *a, **k: subprocess.CompletedProcess(a, 0, output, ""),
    )

    assert scraper.scrapeArticles(URL) == [Article("1", "t", "b")]


def scrapeArticles_error_test(monkeypatch):
    def failToRun(*args, **kwargs):
        raise subprocess.CalledProcessError(1, args)

    monkeypatch.setattr(scraper.subprocess, "run", failToRun)
    with pytest.raises(subprocess.CalledProcessError):
        scraper.scrapeArticles(URL)

    # 出力がJSONでなければ ValueError
    monkeypatch.setattr(
        scraper.subprocess,
        "run",
        lambda *a, **k: subprocess.CompletedProcess(a, 0, "not json", ""),
    )
    with pytest.raises(ValueError):
        scraper.scrapeArticles(URL)
