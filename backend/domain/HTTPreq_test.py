import pytest

from domain.HTTPreq import getRule
from domain.models import SummarizedItem


def getRule_success_test():
    # 3項目が全て非空なら、そのまま返す
    items = [SummarizedItem("1", "題名", "要約"), SummarizedItem("2", "題名2", "要約2")]
    assert getRule(items) == items

    # 空の一覧も、そのまま返す
    assert getRule([]) == []


@pytest.mark.parametrize(
    "item",
    [
        SummarizedItem("", "題名", "要約"),
        SummarizedItem("1", "", "要約"),
        SummarizedItem("1", "題名", ""),
        SummarizedItem("1", "題名", None),
    ],
)
def getRule_error_test(item):
    # 3項目のどれかが空なら、他の行が正常でも ValueError
    with pytest.raises(ValueError):
        getRule([SummarizedItem("0", "ok", "ok"), item])
