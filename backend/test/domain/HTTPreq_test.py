from datetime import datetime, timezone

import pytest

from domain.HTTPreq import getDetailRule, getRule
from domain.models import ArticleDetail, SummarizedItem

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


def getDetailRule_success_test():
    # 5項目が全て非空なら、そのまま返す
    detail = ArticleDetail("1", "題名", "要約", "english body", FETCHED_AT)
    assert getDetailRule(detail) == detail


@pytest.mark.parametrize(
    "emptyField",
    [
        {"id": ""},
        {"title": ""},
        {"summarizedBody": ""},
        {"fetchedBody": ""},
        # 型に反する None を、実行時の検査が弾くかを見るため意図的に渡す
        {"fetchedAt": None},
    ],
)
def getDetailRule_error_test(emptyField):
    # 5項目のどれかが空なら ValueError
    fields = {
        "id": "1",
        "title": "題名",
        "summarizedBody": "要約",
        "fetchedBody": "body",
        "fetchedAt": FETCHED_AT,
    }
    detail = ArticleDetail(**{**fields, **emptyField})
    with pytest.raises(ValueError):
        getDetailRule(detail)
