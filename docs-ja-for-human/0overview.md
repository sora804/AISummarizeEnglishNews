# 概要(最初に読むファイル)

このファイルに書いてあること: このプロジェクトの目的、範囲、使う技術、設計書を読む順番。内容は `docs-JA` と `CLAUDE.md` にある事実だけで、新しい決定は含まない。書かれていない項目は「未記載」とした。

## 目的

海外の経済・政治ニュースを、日本語の要約で読めるようにする(`1requirements.md`)。理由: 日本のニュースは海外の情報が少なく、複数サイトを巡回する手間や、英語力の壁があるため。

実運用を想定するかは、未記載。ただし閲覧回数の制限を「デプロイするときにやる」とあり、公開は見据えている。

## 範囲

対象(`1requirements.md`):
- 海外ニュースサイト(米英: BBC、CNN、Reuters、Financial Times、Bloomberg、Al Jazeera English)の無料公開範囲の取得。今回の版で実際に取るのは The Guardian UK business のみ(BBC は `robots.txt` が Scrapy を禁じているため外した)
- 取得した記事と、AI(最初は Gemini)による日本語の要約の、DBへの保存
- 要約の一覧画面(シンプルに)
- 要約画面(日本語の要約の全文を見せる画面。一覧の題名から移る)
- 元ソース画面(取得した英語の本文を見せる画面。要約画面から移る)

対象外または後回し:
- ログイン、認証認可: やらない(`2system-design.md`)
- 閲覧回数の制限: 後付け。デプロイするときにやる(`1requirements.md`)
- アラビア圏、中国圏のサイト: あとで決める(`1requirements.md`)

## 構成

`3techstack.md` より。
- frontend: React、Next.js
- backend: Python、FastAPI
- DB: PostgreSQL
- 取得: Scrapy
- AI連携: Gemini API(公式ライブラリ google-genai)
- 定期実行: テストは supercronic、本番は Cloud Scheduler が Cloud Run Jobs を起動する
- ホスティング: Google Cloud の Cloud Run、DB は Cloud SQL(`3techstack.md`)
- コンテナ: Python、Next.js、PostgreSQL をそれぞれ Docker で用意する

## 読む順番

| ファイル | 役割 |
| --- | --- |
| `1requirements.md` | 現状の課題、要求、機能要件、非機能要件 |
| `2system-design.md` | ドメイン、テーブル、取得から要約までの流れ、Docker、CI、API(記事一覧 API と記事1件 API) |
| `3techstack.md` | 使う言語・ライブラリと、選んだ理由 |
| `4detail-design.md` | backend と frontend の、図、ディレクトリ構成、依存ルール、関数一覧と型、TDDの順番 |
| `5how-to-code.md` | TDD(Red・Green・Refactor)の進め方 |
| `6screen-design.md` | frontend の画面設計。記事一覧・要約・元ソースの3画面の構成、レイアウト、配色、状態ごとの表示、遷移 |
| `CIandCD.md` | CI(自動テスト)と CD(自動デプロイ)の設計 |
| `仕様漏れ.md` | 仕様の漏れ・食い違いの一覧と、優先順位 |

## 進捗

変わりやすいので、ここには書かない。`5how-to-code.md` に進捗の節はなく、未記載。
