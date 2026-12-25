# AIによる不足関数
結論: 最初に洗い出した不足のうち、関数・クラスはすべて作成済み。残っているのは下の「未決・未実装」だけ。理由: 5章・6章がコードと同じ一覧になったため。

## 解決済み
| 当時の不足 | 今の状態 |
| --- | --- |
| Scraper の実物 | `infra/scraper.py` の `scrapeArticles` と `ArticleSpider`。別プロセスで実行する |
| 組み立て(wiring)関数 | `wiring.py` の `createRealDependencies` |
| 起動エントリ | `main.py` の `createApp` と、`run_scheduler.py` の `runScheduler` |
| scheduler の中身 | `scheduler/scheduler.py`。時刻は環境変数 `SCHEDULE_CRON` で決め、関数は分けない |
| 設定の読み込み | `infra/settings.py` の `loadSettings` |
| 6章の型が未完成 | `models.py` の型に合わせて、6章を埋めた |
| 記事IDの決め方 | URLのハッシュ(`infra/scraper.py` の `parseArticle`)。サイトの記事idが無いため |
| GETで3項目が空のときの型 | 例外(`ValueError`)にする。API は 500 を返す(2system-design.md の「記事一覧API」) |
| AI呼び出しの関数名 | `summarizeByGemini` を `summarizeText` に変えた。理由: 要件の「Claude Haiku へ切り替え可能」と、名前が合わないため。`connectGminiAPI` は `infra` の内部なので、そのまま |
| テーブルの日時 | `fetched_at` と `summarized_at` のみ。公開日時は持たない |

## 未決・未実装
- 毎朝8時の自動実行: backend のコンテナに cron が無く、手動で `run_scheduler.py` を実行している。理由: 要件の「毎朝8時」が、いまは動かないため。
- 取得先URL(`fetch_site` テーブル)の登録方法: 入れる手段がなく、手でINSERTする必要がある。
- 大量件数の分割(2system-design.md の「何個まで行ける？」)が未決。
- `.github/workflows/cd.yml` が参照する `docs-JA/未決定.md` が存在しない。

## 優先順位
1. 毎朝8時の自動実行
2. 取得先URLの登録方法

理由: 1と2が無いと、アプリが自動では記事を集められないため。
