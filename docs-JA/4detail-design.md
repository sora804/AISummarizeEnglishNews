
関数input, output
型、辞書や配列、
どの関数クラスを用意するか。依存ルール
をかく書

「システムコンテキスト図」と「依存関係図（コンテナ図）」の2枚を、Mermaidで

# 案（2system-design.md と 3techstack.md から）

結論: テストを先に書く（TDD）。「ハンドラーが取得と要約を順に呼ぶ」。AIと取得は差し替え可能にする。
理由: 2system-design.md の「ハンドラーが全部管理」「AI呼び出しは他の関数に書かない（変更容易性）」と、CLAUDE.md の「テストを書く」に沿うため。

# 1. システムコンテキスト図
システムの外にいる人と外部サービスだけを描く。理由: 何と繋がるかを最初に確認するため。

```mermaid
flowchart LR
    reader[読者] --> system[AISummarizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[海外ニュースサイト]
    system --> gemini[Gemini API]
```

# 2. 依存関係図（コンテナ図）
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

# 3. ディレクトリ構成
テスト関数が書かれたテストファイルは同じディレクトリに配置
元のファイル_test.pyの形式でファイル名を命名

```
backend/
api/
  api.py        httpReqと送るデータなど
scheduler/
  scheduler.py cron
------------
services/
  services.py ハンドラー、処理の順番など

------------
domain/
  HTTPreq.py getの部分で判断すること
  fetch.py    どんなものを取る？業務判断
  summarize.py   
    
------------
infra/
  db.py db操作のみ担当
  connectAI.py geminiAPIの接続部分のみ担当
  
  
```

# 4. 依存ルール
結論: 矢印の向きは `api`・`scheduler` → `services` → `domain` ← `infra`。`domain` は、他のどのディレクトリにも依存しない。
理由: 業務の判断（`domain`）を、DB・Gemini・Scrapy・FastAPI の変更から守るため。AIを替えたいとき（懸念事項）に、`domain` を変えずに済む。

```mermaid
flowchart TD
    api[api] --> services[services]
    scheduler[scheduler] --> services
    services --> domain[domain]
    infra[infra] --> domain
```

| ディレクトリ | 役割 | 依存してよい先 | 依存してはいけない先 |
| --- | --- | --- | --- |
| `api` | HTTPの受付と、返すデータの形 | `services` | `domain`、`infra` |
| `scheduler` | 8:00 の起動（cron） | `services` | `domain`、`infra` |
| `services` | ハンドラー。処理の順番を決める | `domain` | `api`、`scheduler`、`infra` |
| `domain` | 業務判断 | なし | 他のすべて |
| `infra` | DB、Gemini API、Scrapy など外部との接続のみ | `domain` | `api`、`scheduler`、`services` |

ルール:
1. `domain` は、FastAPI、Scrapy、google-genai、DBドライバを import しない。理由: 外部部品を替えても、業務判断のテストが壊れないようにするため。
2. `infra` の実物を `services` に渡す（組み立てる）のは、`api` と `scheduler` の起動部分だけ。理由: 組み立ての場所を1か所にして、依存の向きを守るため。
3. `api` と `scheduler` は、業務判断を書かない。`services` を呼ぶだけ。理由: 同じ処理を、HTTPからも cron からも使えるようにするため。
4. `infra` 同士は呼び合わない（`db.py` から `connectAI.py` を呼ばない）。理由: 外部との接続を、互いに独立させるため。
5. 違反は、テストで検出する。たとえば `domain` の import を調べるテストを書く。理由: 規則を、人の注意だけに頼らないため。

# 5. 用意するクラスと関数
テストは、各ファイルと同じディレクトリに `元のファイル名_test.py` で置く（3章）。
関数名は `テストする関数名_test`にする。
ただし、正常系、異常系を1つのテスト関数にすると100行を超えたり、同じ関数だと都合が悪い場合は`テストする関数名_success_test`か`テストする関数名_error_test`にすること。この原則で実装不可能の場合、CLAUDE.mdを守れない場合は上の原則は守らなくていい。

todo:main.py
```
backend/api/api.py
  getRouter
  
backend/scheduler/scheduler.py
  scheduler
---------------------------------------
backend/services/services.py
  getHandler

  fetchHandler    処理が終わると下を動かす
  summarizeHandler
---------------------------------------
backend/domain/HTTPreq.py
  getRule

backend/domain/fetch.py
  fetchRule

backend/domain/summarize.py
  summarizeRule
---------------------------------------
backend/infra/db.py
  CreateTable
  getFetchURL
  saveArticle
  getArticle
  saveSummarizedItem
  getSummarizedItem

backend/infra/connectAI.py
  connectGminiAPI     geminiAPIと接続と部分のみ担当
  summarizeByGemini   要約依頼、上を初めに呼び出す
```

# 6. 関数の input / output（型）

```
backend/api/api.py
  getRouter()　-> mm
  
backend/scheduler/scheduler.py
  scheduler
---------------------------------------
backend/services/services.py
  getHandler

  fetchHandler    
  summarizeHandler
---------------------------------------
backend/domain/HTTPreq.py
  getRule

backend/domain/fetch.py
  fetchRule

backend/domain/summarize.py
  summarizeRule
---------------------------------------
backend/infra/db.py
  CreateTable
  getFetchURL
  saveArticle
  getArticle
  saveSummarizedItem
  getSummarizedItem

backend/infra/connectAI.py
  connectGminiAPI    () -> none
  summarizeByGemini  (fetchedTitle:str,fetchedBody:str)　->(translatedTitle:str,summarizedBody:str)
  ```

# 7. Scrapy 部分
- Spider は URL を引数で受け取る。URLを Spider に固定で書かない。理由: サイトが増えても使えるようにするため。
- 設定は定数（`RETRY_TIMES`、`DOWNLOAD_DELAY`、`ROBOTSTXT_OBEY = True`）。理由: 取得先の負荷を抑え、数値を定数にするため。
- FastAPI から呼ぶ場合は、別プロセスで実行する。理由: Scrapy は Twisted の reactor を使い、同じプロセスでは再起動できないため。cron から起動するなら、この問題は起きない。

# 8. TDDで進める順番
各関数を「テストを書く（失敗する）→最小の実装で通す→整える」の順で作る。理由: 先に入出力を決めると、この設計書の型がそのままテストになるため。

テストの規則:
- 成功と失敗の両方を書く（CLAUDE.md）。
- 本物の Gemini API と外部サイトは、テストで呼ばない。理由: 費用がかかり、結果が毎回変わるため。
- DB は `news_test` を使う。理由: 本番のデータを壊さないため。
- テストの外から見える動き（入力と出力）を確認する。内部の呼び出し順は確認しない。理由: 実装を変えても、テストが壊れにくくなるため。
