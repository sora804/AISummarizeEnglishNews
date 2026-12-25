# 設計の不足点と、その後の対応

このファイルに書いてあること: 設計の途中で見つかった「足りない部品」の解決状況と、まだ残っている「未決・未実装」。実装を進めるうえで、どこが曖昧だったか、どう決めたかの記録として残している。

結論: 最初に洗い出した不足のうち、関数・クラスはすべて作成済みです。残っているのは、下の「未決・未実装」だけです。理由: 設計書の5章・6章(`4backend-detail-design.md`)が、コードと同じ一覧になったためです。

## 解決済み

| 当時の不足 | 今の状態 |
| --- | --- |
| 記事を取得する処理の実物(Scraper) | `infra/scraper.py` の `scrapeArticles` と `ArticleSpider`。別プロセスで実行する |
| 部品の組み立て(wiring)の関数 | `wiring.py` の `createRealDependencies` |
| アプリの起動の入口 | `main.py` の `createApp` と、`run_scheduler.py` の `runScheduler` |
| scheduler の中身 | `scheduler/scheduler.py`。時刻は環境変数 `SCHEDULE_CRON` で決め、関数は分けない |
| 設定の読み込み | `infra/settings.py` の `loadSettings` |
| 6章(入出力の型)が未完成 | `models.py` の型に合わせて、6章を埋めた |
| 記事 ID の決め方 | URL のハッシュ(`infra/scraper.py` の `parseArticle`)。サイトの記事 ID が無いため |
| GET で3項目が空のときの型 | 例外(`ValueError`)にする。API は 500 を返す(`2system-design.md` の「記事一覧API」) |
| AI 呼び出しの関数名 | `summarizeByGemini` を `summarizeText` に変えた。理由: 要件の「Claude Haiku へ切り替え可能」と、名前が合わないため。`connectGminiAPI` は `infra` の内部なので、そのまま |
| テーブルの日時 | `fetched_at`(取得日時)と `summarized_at`(要約日時)のみ。公開日時は持たない |

## 未決・未実装

- 毎朝8時の自動実行: backend のコンテナに cron が無く、手動で `run_scheduler.py` を実行している。理由: 要件の「毎朝8時」が、いまは動かないため。
- 取得先 URL(`fetch_site` テーブル)の登録方法: 入れる手段がなく、手で INSERT する必要がある。
- 大量件数の分割(`2system-design.md` の「何個まで行ける?」)が未決。
- `.github/workflows/cd.yml` が参照する `docs-JA/未決定.md` が存在しない。

## 優先順位

1. 毎朝8時の自動実行
2. 取得先 URL の登録方法

理由: 1と2が無いと、アプリが自動では記事を集められないためです。
