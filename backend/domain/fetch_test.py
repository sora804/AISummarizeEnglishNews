import pytest

from domain.fetch import fetchRule
from domain.models import Article


def fetchRule_success_test():
    assert fetchRule(Article("1", "title", "body"), None) is True


@pytest.mark.parametrize(
    "scrapedArticle, existingArticle",
    [
        # 同じidがDBにある
        (Article("1", "title", "body"), Article("1", "old", "old")),
        # 空の項目がある
        (Article("1", "", "body"), None),
        (Article("1", "title", ""), None),
        (Article("", "title", "body"), None),
    ],
)
def fetchRule_error_test(scrapedArticle, existingArticle):
    assert fetchRule(scrapedArticle, existingArticle) is False
