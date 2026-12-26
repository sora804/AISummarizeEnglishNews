from datetime import datetime, timedelta, timezone

import pytest

from domain.retention import SUMMARY_RETENTION_HOURS, getRetentionCutoff

# 設計書の値(48時間)。実装の定数と合っているか確かめる
EXPECTED_RETENTION_HOURS = 48
NOW = datetime(2026, 12, 27, 8, 0, tzinfo=timezone.utc)


def getRetentionCutoff_success_test():
    # 境目は、実行時刻の48時間前
    assert SUMMARY_RETENTION_HOURS == EXPECTED_RETENTION_HOURS
    assert getRetentionCutoff(NOW) == NOW - timedelta(hours=48)

    # 日本時間で渡しても、同じ瞬間を指す
    jst = timezone(timedelta(hours=9))
    assert getRetentionCutoff(NOW.astimezone(jst)) == NOW - timedelta(hours=48)


def getRetentionCutoff_error_test():
    # タイムゾーンが無ければ ValueError(日本時間とUTCの差で、判定がずれるため)
    with pytest.raises(ValueError):
        getRetentionCutoff(datetime(2026, 12, 27, 8, 0))
