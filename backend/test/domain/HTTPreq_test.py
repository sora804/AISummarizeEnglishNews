from datetime import datetime, timezone

import pytest

from domain.HTTPreq import getRule, getSourceRule
from domain.models import ArticleSource, SummarizedItem

FETCHED_AT = datetime(2026, 12, 28, 8, 0, tzinfo=timezone.utc)


def getRule_success_test():
    # 4項目が全て非空なら、そのまま返す
    items = [
        SummarizedItem("1", "題名", "要約", FETCHED_AT),
        SummarizedItem("2", "題名2", "要約2", FETCHED_AT),
    ]
    assert getRule(items) == items

    # 空の一覧も、そのまま返す
    assert getRule([]) == []


@pytest.mark.parametrize(
    "item",
    [
        SummarizedItem("", "題名", "要約", FETCHED_AT),
        SummarizedItem("1", "", "要約", FETCHED_AT),
        SummarizedItem("1", "題名", "", FETCHED_AT),
        SummarizedItem("1", "題名", "要約", None),
    ],
)
def getRule_error_test(item):
    # 4項目のどれかが空なら、他の行が正常でも ValueError
    with pytest.raises(ValueError):
        getRule([SummarizedItem("0", "ok", "ok", FETCHED_AT), item])


def getSourceRule_success_test():
    # 4項目が全て非空なら、そのまま返す
    source = ArticleSource("1", "題名", "english body", FETCHED_AT)
    assert getSourceRule(source) == source


@pytest.mark.parametrize(
    "source",
    [
        ArticleSource("", "題名", "body", FETCHED_AT),
        ArticleSource("1", "", "body", FETCHED_AT),
        ArticleSource("1", "題名", "", FETCHED_AT),
        # 型に反する None を、実行時の検査が弾くかを見るため意図的に渡す
        ArticleSource("1", "題名", "body", None),  # type: ignore[arg-type]
    ],
)
def getSourceRule_error_test(source):
    # 4項目のどれかが空なら ValueError
    with pytest.raises(ValueError):
        getSourceRule(source)
