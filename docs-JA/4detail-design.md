
関数input, output
型、辞書や配列、
どの関数クラスを用意するか。依存ルール
をかく書

「システムコンテキスト図」と「依存関係図（コンテナ図）」の2枚を、Mermaidで

# 案（2system-design.md と 3techstack.md から）

結論: テストを先に書く（TDD）。「ハンドラーが取得と要約を順に呼ぶ」。AIと取得は差し替え可能にする。
理由: 2system-design.md の「ハンドラーが全部管理」「AI呼び出しは他の関数に書かない（変更容易性）」と、CLAUDE.md の「テストを書く」に沿うため。

## 1. システムコンテキスト図
システムの外にいる人と外部サービスだけを描く。理由: 何と繋がるかを最初に確認するため。

```mermaid
flowchart LR
    reader[読者] --> system[AISummarizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[海外ニュースサイト]
    system --> gemini[Gemini API]
```

## 2. 依存関係図（コンテナ図）
コンテナは3つ（3techstack.md、2system-design.md の Docker の節）。理由: 起動を一本化するため。

```mermaid
flowchart LR
    reader[読者] --> web[nextjs]
    web --> api[python: FastAPI]
    cron[python: ハンドラー + cron] --> db[(postgreSQL)]
    api --> db
    cron --> sites[ニュースサイト]
    cron --> gemini[Gemini API]
```

## 3. クラスと依存ルール
関数は1つの目的だけ、引数は3つまで（CLAUDE.md）。引数が多いものは、型（dataclass）にまとめる。

| クラス | 目的（1つだけ） | 依存してよい先 |
| --- | --- | --- |
| `DailyNewsHandler` | 取得→要約を順に呼び、失敗時は次へ進める | `ArticleFetcher`、`ArticleSummarizer` |
| `ArticleFetcher` | Scrapyで1サイト分の記事を取る | Scrapy のみ |
| `ArticleRepository` | Articleテーブルの読み書き | DB のみ |
| `ArticleSummarizer` | 未要約の記事を1件ずつ要約して保存する | `SummaryGenerator`（インターフェース）、`ArticleRepository` |
| `SummaryGenerator`（インターフェース） | 本文から要約を作る | なし |
| `GeminiSummaryGenerator` | Gemini APIで要約を作る | google-genai のみ |
| `LatestArticleReader` | GET用に新しい20件を取り、空の項目を検査する | `ArticleRepository` |
| `Settings` | 定数（件数20、再試行回数など）と、`.env` から読んだ値（`GEMINI_API_KEY`、DB接続先、実行時刻）を持つ | なし |

依存ルール:
1. 矢印は上から下の一方向のみ。循環させない。理由: 変更の影響範囲を小さくするため。
2. `GeminiSummaryGenerator` は `SummaryGenerator` の実装。`ArticleSummarizer` はインターフェースだけを知る。理由: AIを替えたいとき（懸念事項）に、他を変えずに済むため。
3. DB に触れるのは `ArticleRepository` だけ。理由: テストで偽物に差し替えやすくするため。
4. 数値は `Settings` の定数に置く（20件、再試行回数、取得間隔）。理由: CLAUDE.md の規則。
5. APIキー、DBのパスワード、実行時刻（8:00）は、コードに書かず `.env` にだけ書く。`Settings` は `.env` を読むだけ。`.env` は `.gitignore` で除外し、Git に入れない。理由: 秘密情報のハードコード禁止（CLAUDE.md、2system-design.md の「ハードコード禁止なもの」）のため。

## 4. 関数の input / output（型）

| 関数 | input | output | 失敗時 |
| --- | --- | --- | --- |
| `ArticleFetcher.fetch_articles(site_url: str)` | サイトURL | `list[FetchedArticle]` | 例外を送出（ハンドラーが log して次のURLへ） |
| `ArticleRepository.exists(article_id: str)` | 記事id | `bool` | DB例外を送出 |
| `ArticleRepository.save_fetched(article: FetchedArticle)` | 取得記事 | `None` | DB例外を送出 |
| `ArticleRepository.list_unsummarized()` | なし | `list[Article]` | なし（空リスト） |
| `ArticleRepository.save_summary(article_id: str, summary: str)` | id、要約 | `None` | DB例外を送出 |
| `ArticleRepository.list_latest(limit: int)` | 件数 | `list[ArticleView]` | なし（空リスト） |
| `SummaryGenerator.generate(body: str)` | 本文 | `str` | 例外を送出（その記事は飛ばして次へ） |
| `LatestArticleReader.read()` | なし | `list[ArticleView]` | 空の項目があれば例外を送出（API が 500 を返す。log にも書く） |
| `DailyNewsHandler.run()` | なし | `RunResult`（成功件数、飛ばした件数） | 1件の失敗では止めない |

型（dataclass）:
- `FetchedArticle`: `id: str`、`title: str`、`fetched_body: str`、`published_at: datetime`
- `Article`: `FetchedArticle` の項目 + `summarized_body: str | None`
- `ArticleView`: `id: str`、`title: str`、`summarized_body: str`
- `RunResult`: `saved_count: int`、`skipped_count: int`

未決（案）: `id` には記事URLなどの変わらない値を使う。理由: title と body は後から変わるため（2system-design.md）。

## 5. Scrapy 部分
- Spider は URL を引数で受け取る。URLを Spider に固定で書かない。理由: サイトが増えても使えるようにするため。
- 設定は `Settings` の定数（`RETRY_TIMES`、`DOWNLOAD_DELAY`、`ROBOTSTXT_OBEY = True`）。理由: 取得先の負荷を抑え、数値を定数にするため。
- FastAPI から呼ぶ場合は、別プロセスで実行する。理由: Scrapy は Twisted の reactor を使い、同じプロセスでは再起動できないため。cron から起動するなら、この問題は起きない。

## 6. TDDで進める順番
各関数を「テストを書く（失敗する）→最小の実装で通す→整える」の順で作る。理由: 先に入出力を決めると、この設計書の型がそのままテストになるため。

| 順 | 対象 | テストの書き方 |
| --- | --- | --- |
| 1 | `Settings` | 定数と `.env` の値が読めること。`GEMINI_API_KEY` などが無いときは失敗 |
| 2 | 型（dataclass） | 正しい値で作れること。必須項目が欠けると失敗 |
| 3 | `ArticleRepository` | 実PostgreSQL（`news_test`）で、保存、重複判定、20件の新しい順を確認 |
| 4 | `LatestArticleReader` | 偽の `ArticleRepository` で、成功と、空の項目で失敗を確認 |
| 5 | `ArticleSummarizer` | 偽の `SummaryGenerator` で、成功、要約済みを飛ばす、生成失敗で次へ進むことを確認 |
| 6 | `ArticleFetcher` | 保存したHTMLの見本で、記事が取れること。壊れたHTMLで失敗 |
| 7 | `DailyNewsHandler` | 偽の部品で、1サイトの失敗後も次のサイトを処理することを確認 |
| 8 | GET API | FastAPI の `TestClient` で、200と、失敗時の500を確認 |
| 9 | `GeminiSummaryGenerator` | 偽の応答で確認。本物のAPIは呼ばない |

テストの規則:
- 成功と失敗の両方を書く（CLAUDE.md）。
- 本物の Gemini API と外部サイトは、テストで呼ばない。理由: 費用がかかり、結果が毎回変わるため。
- DB は `news_test` を使う。理由: 本番のデータを壊さないため。
- テストの外から見える動き（入力と出力）を確認する。内部の呼び出し順は確認しない。理由: 実装を変えても、テストが壊れにくくなるため。

## 7. ディレクトリの案
```
backend/
  app/
    settings.py
    models.py
    repository.py
    fetcher.py
    summarizer.py
    gemini_generator.py
    reader.py
    handler.py
    api.py
  tests/
    （app/ と同じ名前の test_*.py）
```
