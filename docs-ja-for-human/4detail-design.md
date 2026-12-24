# 詳細設計

この文書は、プログラムの内部の作りを説明します。プログラムをどう分け、どの部品がどの部品を使ってよいか(依存のルール)、どんな関数があるかを書いています。読者は、このアプリのコードを読む人、直す人を想定しています。

## 設計の考え方

設計の中心は、「業務の判断」と「外部とのやり取り」を分けることです。業務の判断とは、たとえば「この記事は保存してよいか」「この記事は要約すべきか」を決めることです。外部とのやり取りとは、データベース、Gemini API、Scrapy、FastAPI を使うことです。

分ける理由は、外部の部品は、あとから替えたくなることがあるからです。たとえば、AI を Gemini から別のものに替えるとき、業務の判断まで直す必要があっては困ります。この考え方は、ドメイン駆動設計(DDD)と呼ばれる設計手法に基づいています。

もう一つの考え方は、テストを先に書くこと(TDD)です。関数の入力と出力を先に決めておけば、それがそのままテストの仕様になります。進め方は `5how-to-code.md` にあります。

## 1. システムコンテキスト図

システムの外にいる人と、外部のサービスだけを描いた図です。システムが何とつながっているかを、最初に確かめるために描きました。読者がシステムを使い、定期実行の仕組み(cron)がシステムを動かし、システムは海外のニュースサイトと Gemini API に接続します。

```mermaid
flowchart LR
    reader[読者] --> system[AISermerizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[海外ニュースサイト]
    system --> gemini[Gemini API]
```

## 2. コンテナ図

アプリは、3つのコンテナ(db、backend、frontend)で動きます。読者は Next.js の画面を開き、画面は FastAPI の API を呼び、API はデータベースから記事を読みます。もう一つの Python の処理(ハンドラーと cron)は、ニュースサイトと Gemini API を呼び、結果をデータベースに書き込みます。

```mermaid
flowchart LR
    reader[読者] --> web[nextjs]
    web --> api[python: FastAPI]
    cron[python: ハンドラー + cron] --> db[(postgreSQL)]
    api --> db
    cron --> sites[ニュースサイト]
    cron --> gemini[Gemini API]
```

## 3. ディレクトリ構成

backend のコードは、`backend/` の下の5つのディレクトリに分かれています。

| ディレクトリ | 役割 |
| --- | --- |
| `api` | HTTP の要求を受け付け、返すデータの形を決める |
| `scheduler` | 決まった時刻の起動を担当する |
| `services` | 処理の順番を決める(ハンドラー) |
| `domain` | 業務の判断をする |
| `infra` | データベース、Gemini API、Scrapy、設定の読み込みなど、外部とのやり取りだけをする |

テストは、テスト対象のファイルと同じディレクトリに、`元のファイル名_test.py` という名前で置きます。たとえば `services/services.py` のテストは、`services/services_test.py` です。

## 4. 依存のルール

「依存する」とは、あるコードが、別のコードを読み込んで使うことです。このアプリでは、依存してよい向きを、次のように決めています。

```mermaid
flowchart TD
    api[api] --> services[services]
    scheduler[scheduler] --> services
    services --> domain[domain]
    infra[infra] --> domain
```

`api` と `scheduler` は `services` を使います。`services` は `domain` を使います。`infra` も `domain` を使います。`domain` は、他のどのディレクトリにも依存しません。

こうする理由は、業務の判断(`domain`)を、外部の部品の変更から守るためです。たとえば AI を替えても、`domain` は変えずに済みます。

この向きを保つために、次の5つのルールを決めています。

1. `domain` は、FastAPI、Scrapy、google-genai、データベースのドライバを読み込みません。外部の部品を替えても、業務判断のテストが壊れないようにするためです。
2. 本物の外部部品(`infra`)を `services` に渡す(組み立てる)のは、起動の部分だけです。組み立てる場所を1か所にして、依存の向きを守るためです。
3. `api` と `scheduler` には、業務判断を書きません。`services` を呼ぶだけです。同じ処理を、HTTP からも cron からも使えるようにするためです。
4. `infra` どうしは、呼び合いません。たとえば、データベースの部分から Gemini の部分を呼びません。外部との接続を、互いに独立させるためです。
5. ルールを破っていないかは、テストで確かめます。たとえば、`domain` が何を読み込んでいるかを調べるテストがあります(`domain/dependency_rule_test.py`)。ルールを、人の注意だけに頼らないためです。

## 5. 主な関数

| ファイル | 関数 | 役割 |
| --- | --- | --- |
| `api/api.py` | `getRouter` | 記事一覧を返す GET のルートを作る |
| `scheduler/scheduler.py` | `scheduler` | 取得先の URL を読み、取得から要約までを動かす |
| 同上 | `buildCrontabLine` | 設定の時刻から、cron の設定の1行を作る |
| `services/services.py` | `getHandler` | 記事一覧を取り出し、空の項目がないか確かめる |
| 同上 | `fetchHandler` | URL を1つずつ取得して保存し、終わったら要約を動かす |
| 同上 | `summarizeHandler` | 未要約の記事を1件ずつ要約して保存する |
| `domain/HTTPreq.py` | `getRule` | 一覧の3項目が空でないかを判断する |
| `domain/fetch.py` | `fetchRule` | 取得した記事を保存してよいかを判断する |
| `domain/summarize.py` | `summarizeRule` | 記事を要約すべきかを判断する |
| `infra/db.py` | `CreateTable`、`getFetchURL`、`saveArticle`、`getArticle`、`getArticleIds`、`saveSummarizedItem`、`getSummarizedItem` | データベースの操作だけをする |
| `infra/connectAI.py` | `connectGminiAPI` | Gemini API との接続だけをする |
| 同上 | `summarizeByGemini` | 翻訳した題名と要約を頼む |
| `infra/scraper.py` | `scrapeArticles` | URL の記事を Scrapy で取得する |
| `infra/settings.py` | `loadSettings` | `.env` から API キーなどの設定を読む |
| `wiring.py` | `createRealDependencies` | 本物の外部部品をまとめる(ルール2の「組み立て」) |
| `main.py` | `createApp` | FastAPI のアプリを作る |

関数名には、テストと同じ名前の規則があります。テストの関数は、`テストする関数名_test` と名付けます。成功と失敗を1つに書くと長くなりすぎる場合は、`_success_test` と `_error_test` に分けます。

## 6. 関数の入力と出力

主なデータの形は、`domain/models.py` で決めています。

- **記事(Article)**: id、題名、取得した本文、要約(まだ要約していなければ空)
- **要約の項目(SummarizedItem)**: id、題名、要約。API が画面に渡す3つ1組のデータ

外部とのやり取りは、「窓口」として形だけを決めています。`ArticleRepository`(データベースの操作)、`Summarizer`(要約)、`Scraper`(記事の取得)の3つです。業務のコードは、この窓口を通して外部を使います。そのため、テストでは、本物の代わりに偽物の部品を渡せます。

要約の関数 `summarizeByGemini` は、英語の題名と本文(どちらも文字列)を受け取り、日本語の題名と要約(どちらも文字列)の組を返します。

## 7. Scrapy の部分

取得先の URL は、プログラムに固定で書かず、引数で受け取ります。サイトが増えても同じ部品を使えるようにするためです。

取得先に負担をかけないための設定(再試行の回数、取得の間隔、`robots.txt` に従うこと)は、定数として決めています。`robots.txt` とは、サイトが「取得してよい範囲」を示すファイルです。

Scrapy は、別のプロセスで実行します。Scrapy が使っている仕組み(Twisted の reactor)は、同じプロセスの中では2回目の起動ができないためです。

## 8. テストの方針

各関数について、成功する場合と失敗する場合の両方のテストを書きます。

本物の Gemini API と外部のサイトは、テストでは呼びません。費用がかかり、結果が毎回変わるからです。データベースは、本番とは別のテスト用(`news_test`)を使います。本番のデータを壊さないためです。

テストでは、関数の外から見える動き(入力と出力)だけを確かめ、内部の呼び出しの順番は確かめません。実装を変えても、テストが壊れにくくなるからです。
