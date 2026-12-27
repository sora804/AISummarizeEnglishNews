import pytest

from domain.models import Article
from domain.summarize import summarizeRule


def summarizeRule_success_test():
    assert summarizeRule(Article("1", "title", "body", None)) is True


@pytest.mark.parametrize(
    "article",
    [
        # 要約済み
        Article("1", "title", "body", "要約済み"),
        # 空の項目がある
        Article("1", "", "body"),
        Article("1", "title", ""),
    ],
)
def summarizeRule_error_test(article):
    assert summarizeRule(article) is False
