import pytest

from domain.models import Article
from scheduler.scheduler import buildCrontabLine, scheduler


def scheduler_success_test(dependencies, repository, scraper):
    repository.urls = ["https://a.example"]
    scraper.articlesByUrl["https://a.example"] = [Article("1", "t", "b")]

    scheduler(dependencies)

    assert repository.articles["1"].summarizedBody == "要約:b"


def scheduler_error_test(dependencies, repository, scraper):
    # URLが無くても、未要約の記事の要約は動く
    repository.articles["0"] = Article("0", "t0", "b0")
    scheduler(dependencies)
    assert repository.articles["0"].summarizedBody == "要約:b0"

    # DBが失敗しても、例外は外に出ない
    repository.shouldFail = True
    scheduler(dependencies)

    # 失敗の後でも、次の起動で正常に動く
    repository.shouldFail = False
    repository.urls = ["https://a.example"]
    scraper.articlesByUrl["https://a.example"] = [Article("1", "t", "b")]
    scheduler(dependencies)
    assert repository.articles["1"].summarizedBody == "要約:b"


def buildCrontabLine_success_test():
    line = buildCrontabLine("0 8 * * *", "uv run python run_scheduler.py")

    assert line == "0 8 * * * uv run python run_scheduler.py"


@pytest.mark.parametrize(
    "schedule, command",
    [
        ("", "cmd"),  # 時刻が空
        ("0 8 * *", "cmd"),  # 項目が4つしかない
        ("0 8 * * *", "  "),  # コマンドが空
    ],
)
def buildCrontabLine_error_test(schedule, command):
    with pytest.raises(ValueError):
        buildCrontabLine(schedule, command)
