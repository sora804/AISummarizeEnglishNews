import hashlib
import json
import subprocess
import sys
from dataclasses import asdict

import scrapy
from scrapy.crawler import CrawlerProcess
from scrapy.http import Response

from domain.models import Article

# 取得先の負荷を抑える設定(設計書7章)
RETRY_TIMES = 2
DOWNLOAD_DELAY = 1.0
ROBOTSTXT_OBEY = True
# 別プロセスの取得を打ち切る秒数
SCRAPE_TIMEOUT_SECONDS = 120


def parseArticle(response: Response) -> Article:
    """
    取得したページから記事を1件作る。idはURLのハッシュ(サイトの記事idが無いため)
    @param response: Scrapyが取得したページ
    @return: 記事。題名や本文が取れなければ空文字になる(保存の可否は domain が決める)
    """

    # 題名と本文を取り出す
    title = (response.css("title::text").get() or "").strip()
    paragraphs = [text.strip() for text in response.css("p::text").getall()]
    body = " ".join(text for text in paragraphs if text)

    # URLのハッシュをidにする
    articleId = hashlib.sha256(response.url.encode("utf-8")).hexdigest()
    return Article(articleId, title, body)


class ArticleSpider(scrapy.Spider):
    """
    引数で受け取ったURLの記事を取得する(URLを固定で書かない)
    """

    name = "article"
    custom_settings = {
        "RETRY_TIMES": RETRY_TIMES,
        "DOWNLOAD_DELAY": DOWNLOAD_DELAY,
        "ROBOTSTXT_OBEY": ROBOTSTXT_OBEY,
    }

    def __init__(self, url: str, **kwargs) -> None:
        """
        取得先URLを開始URLにする
        @param url: 取得先URL
        @param kwargs: Scrapyに渡す追加の引数
        @return: なし
        """

        super().__init__(**kwargs)
        self.start_urls = [url]

    def parse(self, response: Response):
        """
        取得したページから記事を1件出す
        @param response: Scrapyが取得したページ
        @return: 記事の辞書
        """

        yield asdict(parseArticle(response))


def runSpider(url: str) -> list[dict]:
    """
    Scrapyで1つのURLを取得する(1プロセスで1回だけ呼べる)
    @param url: 取得先URL
    @return: 記事の辞書の一覧
    """

    items: list[dict] = []

    # 取得した記事を集める。Scrapyのシグナルは弱参照なので、変数に持たせて回収を防ぐ
    def collectItem(item, **kwargs) -> None:
        """
        取得した記事を一覧に足す
        @param item: 取得した記事の辞書
        @param kwargs: Scrapyのシグナルが渡す追加の引数(使わない)
        @return: なし
        """

        items.append(item)

    process = CrawlerProcess()
    crawler = process.create_crawler(ArticleSpider)
    crawler.signals.connect(collectItem, signal=scrapy.signals.item_scraped)
    process.crawl(crawler, url=url)
    process.start()
    return items


def scrapeArticles(url: str) -> list[Article]:
    """
    別プロセスでScrapyを動かし、URLの記事を取る(Twisted reactorを再起動できないため)
    @param url: 取得先URL
    @return: 記事の一覧。取得に失敗すれば例外
    """

    # 別プロセスを動かし、標準出力のJSONを受け取る
    result = subprocess.run(
        [sys.executable, "-m", "infra.scraper", url],
        capture_output=True,
        text=True,
        check=True,
        timeout=SCRAPE_TIMEOUT_SECONDS,
    )
    return [Article(**item) for item in json.loads(result.stdout)]


if __name__ == "__main__":
    # 別プロセスの入口。取得した記事をJSONで標準出力に書く
    print(json.dumps(runSpider(sys.argv[1]), ensure_ascii=False))
