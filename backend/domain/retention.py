from datetime import datetime, timedelta

# 要約してから残す時間。この時間以上前(境目を含む)に要約した記事を削除する(設計書 2system-design.md「古い記事の削除」)
SUMMARY_RETENTION_HOURS = 48


def getRetentionCutoff(now: datetime) -> datetime:
    """
    削除の境目の時刻(実行時刻の SUMMARY_RETENTION_HOURS 時間前)を求める
    @param now: 実行時刻(タイムゾーン付き)
    @return: 境目の時刻。この時刻以前に要約した記事を削除する。タイムゾーンが無ければ ValueError
    """

    # タイムゾーンが無いと、日本時間とUTCの差で境目がずれるため、受け付けない
    if now.tzinfo is None:
        raise ValueError("実行時刻には、タイムゾーンが必要です")

    # 実行時刻から SUMMARY_RETENTION_HOURS 時間さかのぼった時刻を、境目にする
    return now - timedelta(hours=SUMMARY_RETENTION_HOURS)
