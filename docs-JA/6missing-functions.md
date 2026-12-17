# AIによる不足関数
結論: 現在の設計書だけでは実装できない。下記の関数・クラスと決定事項が足りない。理由: 5章・6章に載っていない部品が、他の章(2system-design、7章)では前提になっているため。

## 足りない関数・クラス
| 不足 | 置き場所の案 | 内容 | 理由 |
| --- | --- | --- | --- |
| Scraper の実物 | `infra/scraper.py` の `scrapeArticles(url) -> list[Article]` と Spider | `domain/models.py` の `Scraper` を満たす。別プロセスで実行する薄いラッパーも置く | 7章に方針だけで、ファイルと関数が5章にない |
| 組み立て(wiring)関数 | `api` / `scheduler` の起動部 | 本物の db・connectAI・scraper を `HandlerDependencies` にして返す | ルール2で起動部が渡すと決めたが、その関数がない |
| 起動エントリ | `api` 側(例: `main.py`) | FastAPI の `app` を作り、`getRouter` を登録する | 起動する場所がない |
| scheduler の中身 | `scheduler/scheduler.py` | 時刻を設定から読む。テスト(supercronic)と本番(cron)で関数を分ける。`fetchHandler` から `summarizeHandler` へつなぐ | 8:00のハードコード禁止が、関数に落ちていない |
| 設定の読み込み | 例: `infra/settings.py` の `loadSettings` | `.env` から APIキー・DB URL・実行時刻を読む | 秘密情報とハードコード禁止の置き場がない |
| AI接続の保持 | `infra/connectAI.py` | `connectGminiAPI` の戻りが `None` で、接続済みクライアントの持ち主が不明。クライアントを返すか、クラスにする | 接続を使い回せない |

## 設計書の穴
- 6章(入出力の型)が未完成: `getRouter() -> mm`、`getHandler` 以降の型が空欄。`domain/models.py` の型を反映する。理由: 5how-to-code は「設計書の引数・戻り値だけでテストを書く」ため。
- テーブル定義が曖昧: Article の「1つだけ埋める制約」の意味、`published at` / `fetched at` / `summarized at`(コードの `Article` にない)、fetchSite の `url()` の型。
- 記事IDの決め方が未定(URLのハッシュか、サイト側のIDか)。理由: 重複判定の鍵になるため。
- GETで3項目が空のときの型が未定。`getRule` は `list -> list` で、エラーを表せない。例外にするか、結果型にするか決める。
- 大量件数の分割(2system-design の「分割?」)が未決。
- `summarizeByGemini` はモデル名が入っている。要件の「Claude Haiku へ切り替え可能」と矛盾するため、`summarize` など汎用名にする。

## 優先順位
1. 6章の型を `models.py` に合わせて埋める
2. Scraper の実物と配線関数を5章に追加する
3. エラー時の型を決める

理由: この3つが決まれば、5how-to-code の Red(テスト作成)に進めるため。
