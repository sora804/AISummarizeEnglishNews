# 詳細設計

このファイルに書いてあること: プログラムの内部の作り。backend と frontend のそれぞれについて、ディレクトリの分け方、依存のルール、関数の一覧と入力・出力、テストの方針。読者は、このアプリのコードを読む人、直す人を想定している。

## 設計の考え方

設計の中心は、「業務の判断」と「外部とのやり取り」を分けることです。業務の判断とは、たとえば「この記事は保存してよいか」「この記事は要約すべきか」を決めることです。外部とのやり取りとは、データベース、Gemini API、Scrapy、FastAPI を使うことです。

分ける理由は、外部の部品は、あとから替えたくなることがあるからです。たとえば、AI を Gemini から別のものに替えるとき、業務の判断まで直す必要があっては困ります。この考え方は、ドメイン駆動設計(DDD)と呼ばれる設計手法に基づいています。

結論として、テストを先に書きます(TDD)。ハンドラー(処理の順番を管理する関数)が、取得と要約を順に呼びます。AI と取得は差し替えられるようにします。理由: `2system-design.md` の「ハンドラーが全部管理」「AI 呼び出しは他の関数に書かない(変更容易性)」と、`CLAUDE.md` の「テストを書く」に沿うためです。進め方は `5how-to-code.md` にあります。

# バックエンド

## 1. システムコンテキスト図

システムの外にいる人と、外部のサービスだけを描いた図です。システムが何とつながっているかを、最初に確かめるために描きました。読者がシステムを使い、定期実行の仕組み(cron)がシステムを動かし、システムは海外のニュースサイトと Gemini API に接続します。

```mermaid
flowchart LR
    reader[読者] --> system[AISummarizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[海外ニュースサイト]
    system --> gemini[Gemini API]
```

## 2. 依存関係図(コンテナ図)

コンテナは3つです(`3techstack.md`、`2system-design.md` の Docker の節)。理由: 起動を一本化するためです。読者は Next.js の画面を開き、画面は FastAPI の API を呼び、API はデータベースから記事を読みます。もう一つの Python の処理(ハンドラーと cron)は、ニュースサイトと Gemini API を呼び、結果をデータベースに書き込みます。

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

backend のテスト関数を書いたテストファイルは、`backend/test/` に、製品コードと同じ構成で置きます。ファイル名は `元のファイル名_test.py` です。たとえば `services/services.py` のテストは、`test/services/services_test.py` です。理由: 製品コードとテストを分けて、イメージや配置物にテストを入れないようにし、探しやすくするためです。

```
backend/
  main.py          FastAPIの起動部。テーブルを用意し、ルーターを登録する
  wiring.py        本物のinfraをまとめる(組み立てる場所。4章ルール2)
  run_scheduler.py cronの入口。設定を読み、テーブルを用意して scheduler を動かす
api/
  api.py        httpReqと送るデータなど
scheduler/
  scheduler.py cron
------------
services/
  services.py ハンドラー、処理の順番など
  dependencies.py ハンドラーが使う外部部品のまとめ(HandlerDependencies)

------------
domain/
  models.py   記事などのデータの形と、外部部品の約束(ArticleRepository, Summarizer, Scraper)
  HTTPreq.py getの部分で判断すること
  fetch.py    どんなものを取る?業務判断。取得先URLの一覧(FETCH_SITE_URLS)もここ
  summarize.py   (未記載)
  retention.py  どの記事を古いとして消すか。業務判断
    
------------
infra/
  db.py db操作のみ担当
  connectAI.py geminiAPIの接続部分のみ担当
  scraper.py  Scrapyで記事を取る部分のみ担当
  settings.py .env と環境変数から設定を読む部分のみ担当
------------
test/
  conftest.py 全テストが使う共通の部品(偽のDBなど)
  api/ domain/ infra/ scheduler/ services/  上の各ディレクトリと同じ構成。テストファイルを置く
  main_test.py wiring_test.py run_scheduler_test.py  起動部のテスト
```

## 4. 依存ルール

「依存する」とは、あるコードが、別のコードを読み込んで使うことです。結論: 矢印の向きは `api`・`scheduler` → `services` → `domain` ← `infra` です。`domain` は、他のどのディレクトリにも依存しません。

理由: 業務の判断(`domain`)を、DB・Gemini・Scrapy・FastAPI の変更から守るためです。AI を替えたいとき(懸念事項)に、`domain` を変えずに済みます。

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
| `scheduler` | 8:00 の起動(cron) | `services` | `domain`、`infra` |
| `services` | ハンドラー。処理の順番を決める | `domain` | `api`、`scheduler`、`infra` |
| `domain` | 業務判断 | なし | 他のすべて |
| `infra` | DB、Gemini API、Scrapy など外部との接続のみ | `domain` | `api`、`scheduler`、`services` |
| 起動部(`main.py`、`wiring.py`、`run_scheduler.py`) | 部品を組み立てて起動する。判断は書かない | `api`、`scheduler`、`services`、`infra` | なし(他のディレクトリからは呼ばれない) |

ルール:
1. `domain` は、FastAPI、Scrapy、google-genai、DBドライバを import しない。理由: 外部部品を替えても、業務判断のテストが壊れないようにするため。
2. `infra` の実物を `services` に渡す(組み立てる)のは、起動部(`wiring.py`。`main.py` と `run_scheduler.py` から呼ぶ)だけ。理由: 組み立ての場所を1か所にして、依存の向きを守るため。
3. `api` と `scheduler` は、業務判断を書かない。`services` を呼ぶだけ。理由: 同じ処理を、HTTPからも cron からも使えるようにするため。
4. `infra` 同士は呼び合わない(`db.py` から `connectAI.py` を呼ばない)。理由: 外部との接続を、互いに独立させるため。
5. 違反は、テストで検出する。たとえば `domain` の import を調べるテストを書く(`test/domain/dependency_rule_test.py`)。理由: 規則を、人の注意だけに頼らないため。

## 5. 用意するクラスと関数

テストは、`backend/test/` に、製品コードと同じ構成で `元のファイル名_test.py` として置きます(3章)。関数名は `テストする関数名_test` にします。ただし、正常系と異常系を1つのテスト関数にすると100行を超えたり、同じ関数だと都合が悪い場合は、`テストする関数名_success_test` か `テストする関数名_error_test` にします。この原則で実装できない場合や、`CLAUDE.md` を守れない場合は、この原則は守らなくてよいです。

```
backend/api/api.py
  getRouter                 GET /articles を持つルーターを作る

backend/main.py
  createApp                 FastAPIアプリを作り、ルーターを登録する
  createRealApp             テーブルを無ければ作り、本物のinfraで createApp を呼ぶ。`app = createRealApp()` が uvicorn の起動対象
  createTablesOnStartup     API の起動時に、テーブルが無ければ作る(createRealApp が lifespan に登録する)

backend/wiring.py
  createRealDependencies    本物のinfraをまとめる(配線は起動部だけで行う)

backend/run_scheduler.py
  runScheduler              cronから起動される入口。設定を読み、テーブルを用意し、取得先URLを登録し、scheduler を動かす

backend/scheduler/scheduler.py
  scheduler                 取得先URLを読んで fetchHandler を動かす(時刻はcron側の設定)
  buildCrontabLine          crontabの1行を作る。時刻は設定から受け取る
---------------------------------------
backend/services/dependencies.py
  HandlerDependencies       外部部品(repository, scraper, summarizer)のまとめ

backend/services/services.py
  getHandler                新しい順に20件を取り、3項目を検査して返す(要約済みの記事だけ)
  registerFetchSites        取得先URLの一覧(FETCH_SITE_URLS)と同じになるよう、fetchSiteテーブルを更新する
  fetchHandler              URLを1つずつ取得して保存し、終わると summarizeHandler、deleteExpiredArticles の順に動かす
  fetchUrl                  1つのURLから記事を取得し、saveArticleIfNew に渡す
  saveArticleIfNew          記事が新しければ保存する
  summarizeHandler          未要約の記事を1件ずつ要約して保存する
  summarizeArticle          1件の記事を要約して保存する
  deleteExpiredArticles     要約から48時間以上たった記事を削除する
---------------------------------------
backend/domain/models.py
  Article                   記事(id, title, fetchedBody, summarizedBody)
  SummarizedItem            GETで返す3項目(id, title, summarizedBody)
  ArticleRepository         DB操作の約束(infra/db.py が満たす)
  Summarizer                要約の約束(infra/connectAI.py が満たす)
  Scraper                   取得の約束(infra/scraper.py が満たす)

backend/domain/HTTPreq.py
  getRule                   GETで返す3項目が全て非空か検査する

backend/domain/fetch.py
  fetchRule                 取得した記事を保存してよいか判断する
  isWithinFetchWindow       公開日時が、実行時刻から24時間以内か判断する
  FETCH_SITE_URLS           取得先URLの一覧(定数)。今回は The Guardian のみ
  FETCH_WINDOW_HOURS        取る記事の範囲(時間)。24

backend/domain/summarize.py
  summarizeRule             記事を要約すべきか判断する

backend/domain/retention.py
  getRetentionCutoff        実行時刻から、削除の境目の時刻(48時間前)を求める
  SUMMARY_RETENTION_HOURS   要約後に残す時間。48
---------------------------------------
backend/infra/db.py
  connectDatabase           DBに接続する
  CreateTable               テーブルを無ければ作る
  getFetchURL               取得先URLの一覧を返す
  replaceFetchURL           渡した一覧と同じになるよう、fetchSiteの行を追加・削除する
  saveArticle               記事を保存する
  getArticle                idで記事を1件取る
  getArticleIds             全記事のidを返す
  saveSummarizedItem        要約と翻訳した題名を保存する
  deleteSummarizedBefore    要約日時が境目の時刻以前の行を削除する
  getSummarizedItem         3項目を新しい順に取る(要約済みの記事だけ)

backend/infra/connectAI.py
  connectGminiAPI           geminiAPIと接続する部分のみ担当
  summarizeText             要約依頼。connectGminiAPI を初めに呼び出す
  parseSummaryResponse      Geminiの応答から、翻訳題名と要約を取り出す

backend/infra/scraper.py
  parseArticle              取得したページから記事を1件作る
  parseArticleLinks         一覧ページから、記事のURLを集める
  parsePublishedAt          記事のページから、公開日時を取り出す
  ArticleSpider             Scrapyの取得用クラス。parse で一覧ページの記事リンクをたどり、記事のページから記事を出す
  runSpider                 Scrapyで1つの一覧ページを取得する
  scrapeArticles            別プロセスでScrapyを動かし、一覧ページの記事のうち24時間以内のものを取る

backend/infra/settings.py
  Settings                  設定(geminiApiKey, databaseUrl, scheduleCron)
  loadSettings              .env と環境変数から設定を読む
```

## 6. 関数の input / output(型)

クラスの型:
```
Article              (backend/domain/models.py)  { id: str, title: str, fetchedBody: str, summarizedBody: str | None = None }
SummarizedItem       (backend/domain/models.py)  { id: str, title: str, summarizedBody: str }
ArticleRepository    (backend/domain/models.py)  db.py の関数(getFetchURL, replaceFetchURL, getArticle, getArticleIds, saveArticle, saveSummarizedItem, deleteSummarizedBefore, getSummarizedItem)と同じ形
Summarizer           (backend/domain/models.py)  summarizeText と同じ形
Scraper              (backend/domain/models.py)  scrapeArticles と同じ形
HandlerDependencies  (backend/services/dependencies.py)  { repository: ArticleRepository, scraper: Scraper, summarizer: Summarizer }
Settings             (backend/infra/settings.py)  { geminiApiKey: str, databaseUrl: str, scheduleCron: str }
FETCH_SITE_URLS      (backend/domain/fetch.py)  list[str]。取得先URLの一覧(定数)。今回は The Guardian のみ(`https://www.theguardian.com/uk/business`。記事ではなく一覧ページ)
FETCH_WINDOW_HOURS   (backend/domain/fetch.py)  int。24
SUMMARY_RETENTION_HOURS (backend/domain/retention.py)  int。48
```

外部とのやり取り(`ArticleRepository`、`Summarizer`、`Scraper`)は、「窓口」として形だけを決めています。業務のコードは、この窓口を通して外部を使います。そのため、テストでは、本物の代わりに偽物の部品を渡せます。

書き方: `関数名(引数名: 型, ...) -> 戻り値の型` の次の行に、失敗したときの動きを書く。順番と範囲は5章と同じにする。理由: 2つの章で、関数の数が食い違わないようにするため。
```
backend/api/api.py
  getRouter(dependencies)     (dependencies: HandlerDependencies) -> APIRouter
                              GET /articles を持つルーターを作る。API の約束は 2system-design.md の「記事一覧API」
                              成功: 200 と、{id, title, summarizedBody} の配列(新しい順に最大20件。要約済みの記事だけ)
                              失敗: 500 と {"detail": "internal error"}(内部の詳細は返さず、logに残す)

backend/main.py
  createApp(dependencies)     (dependencies: HandlerDependencies) -> FastAPI
  createRealApp()             () -> FastAPI
                              テーブルが無ければ作る(何度呼んでも壊れない)。DBに接続できない、またはテーブルを作れなければ例外(起動を止める)
                              テーブルを作るのは、uvicorn が起動したとき(FastAPI の lifespan。lifespan は、起動時と終了時に処理を挟む仕組み。関数 createTablesOnStartup)。理由: main を import しただけでは DB に接続しないため(テストで main を読み込めるようにするため)

backend/wiring.py
  createRealDependencies()    () -> HandlerDependencies

backend/run_scheduler.py
  runScheduler()              () -> None
                              設定やDBの準備、取得先URLの登録に失敗すれば例外(cronのlogに残すため)

backend/scheduler/scheduler.py
  scheduler(dependencies)     (dependencies: HandlerDependencies) -> None
                              失敗は log に残し、例外は外に出さない
  buildCrontabLine(schedule, command)
                              (schedule: str, command: str) -> str
                              cron式が5項目でない、または command が空なら ValueError
---------------------------------------
backend/services/services.py
  getHandler(dependencies)    (dependencies: HandlerDependencies) -> list[SummarizedItem]
                              新しい順に20件。3項目に空があれば ValueError。DBのエラーはそのまま伝える
  registerFetchSites(dependencies)
                              (dependencies: HandlerDependencies) -> None
                              FETCH_SITE_URLS と同じになるよう、repository の replaceFetchURL を呼ぶ。失敗は例外のまま伝える
  fetchHandler(urls, dependencies)
                              (urls: list[str], dependencies: HandlerDependencies) -> None
                              1件の失敗は記録して次へ進み、例外は外に出さない。取得や要約が失敗しても、終わったら summarizeHandler、deleteExpiredArticles の順に必ず呼ぶ
  fetchUrl(url, dependencies)
                              (url: str, dependencies: HandlerDependencies) -> None
                              失敗は記録して終了する
  saveArticleIfNew(article, dependencies)
                              (article: Article, dependencies: HandlerDependencies) -> None
                              重複や空の項目がある記事は保存しない。失敗は記録して終了する
  summarizeHandler(dependencies)
                              (dependencies: HandlerDependencies) -> None
                              1件の失敗は記録して次へ進み、例外は外に出さない
  summarizeArticle(articleId, dependencies)
                              (articleId: str, dependencies: HandlerDependencies) -> None
                              要約すべきでない記事は何もしない。失敗(Gemini の通信・遮断・応答の形・保存)は記録して終了する。記事は要約が空のまま残り、翌朝の実行で再び対象になる(`2system-design.md` の「要約に失敗したとき」)
  deleteExpiredArticles(dependencies, now)
                              (dependencies: HandlerDependencies, now: datetime) -> None
                              getRetentionCutoff(now) 以前に要約した記事を、repository の deleteSummarizedBefore で削除する。消した件数を log に残す。失敗は記録して終了し、例外は外に出さない(`2system-design.md` の「古い記事の削除」)
---------------------------------------
backend/domain/HTTPreq.py
  getRule(items)              (items: list[SummarizedItem]) -> list[SummarizedItem]
                              3項目が全て非空か検査する。空が1つでもあれば ValueError(未要約の記事は getSummarizedItem が除くので、空があれば異常)

backend/domain/fetch.py
  isWithinFetchWindow(publishedAt, now)
                              (publishedAt: datetime, now: datetime) -> bool
                              公開から FETCH_WINDOW_HOURS 以内なら True。24時間より前、または未来の日時なら False。タイムゾーンが付いていなければ ValueError
  fetchRule(scrapedArticle, existingArticle)
                              (scrapedArticle: Article, existingArticle: Article | None) -> bool
                              保存してよければ True。id が重複、または title・本文が空なら False

backend/domain/summarize.py
  summarizeRule(article)      (article: Article) -> bool
                              要約すべきなら True。要約済み、または title・本文が空なら False

backend/domain/retention.py
  getRetentionCutoff(now)     (now: datetime) -> datetime
                              now の SUMMARY_RETENTION_HOURS 時間前。タイムゾーンが付いていなければ ValueError
---------------------------------------
backend/infra/db.py
  connectDatabase()           () -> psycopg.Connection
                              環境変数 DATABASE_URL が無ければエラー
  CreateTable()               () -> None
                              テーブルが無ければ作る
  getFetchURL()               () -> list[str]
                              取得先URLの一覧
  replaceFetchURL(urls)       (urls: list[str]) -> None
                              urls と同じになるよう、足りないURLを追加し、余分なURLを削除する(1回で確定)。何度呼んでも同じ結果。空文字のURLがあれば ValueError。失敗したら何も変えない
  saveArticle(article)        (article: Article) -> None
                              同じ id が既にあればエラー
  getArticle(articleId)       (articleId: str) -> Article | None
                              無ければ None
  getArticleIds()             () -> list[str]
  saveSummarizedItem(item)    (item: SummarizedItem) -> None
                              id の行が無ければ LookupError
  deleteSummarizedBefore(cutoff)
                              (cutoff: datetime) -> int
                              要約日時が cutoff 以前の行を削除し、消した件数を返す(1回で確定)。未要約の行は消さない。タイムゾーンが無ければ ValueError。失敗したら何も変えない
  getSummarizedItem(limit)    (limit: int) -> list[SummarizedItem]
                              新しい順。summarized_body が NULL でも空文字でもない行だけ(SQL で絞る。理由: 未要約の行が LIMIT の枠を占めないため)。空の項目の検査はしない(検査は domain の getRule)

backend/infra/connectAI.py
  connectGminiAPI()           () -> genai.Client
                              APIキー(環境変数)が無ければエラー
  summarizeText(fetchedTitle, fetchedBody)
                              (fetchedTitle: str, fetchedBody: str) -> tuple[str, str]
                              戻り値は (translatedTitle, summarizedBody)。入力が空なら、APIを呼ぶ前に ValueError
  parseSummaryResponse(responseText)
                              (responseText: str) -> tuple[str, str]
                              JSONでない、または項目が無ければ ValueError

backend/infra/scraper.py
  parseArticle(response)      (response: Response) -> Article
                              題名や本文が取れなければ空文字(保存の可否は domain が決める)
  parseArticleLinks(response) (response: Response) -> list[str]
                              一覧ページに載っている記事のURL(重複なし)。1件も見つからなければ空のリスト
  parsePublishedAt(response)  (response: Response) -> datetime | None
                              タイムゾーン付きの公開日時。読み取れなければ None
  ArticleSpider(url)          __init__(url: str) / parse(response: Response) -> 一覧ページの記事リンクをたどる / parseArticlePage(response: Response) -> 記事の辞書(Article と publishedAt)を1件出す
  runSpider(url)              (url: str) -> list[dict]
                              1プロセスで1回だけ呼べる。url は一覧ページ
  scrapeArticles(url)         (url: str) -> list[Article]
                              url は一覧ページ。公開が24時間以内の記事だけ返す(isWithinFetchWindow で判定。公開日時はArticleに入れない)。公開日時が読み取れない記事は飛ばす。一覧ページの取得に失敗すれば例外。個別の記事の失敗は、その記事だけ飛ばす

backend/infra/settings.py
  loadSettings()              () -> Settings
                              必須の環境変数が無ければ ValueError
```

## 7. Scrapy 部分

- Spider は URL を引数で受け取る。URL を Spider に固定で書かない。理由: サイトが増えても使えるようにするため。
- 渡す URL は、記事の一覧ページ。Spider は、一覧ページの記事リンクをたどって、記事ごとのページを取得する(The Guardian UK business。`2system-design.md` の「取得の範囲」)。
- 記事のURLの形は定数 `ARTICLE_PATH_PATTERN`、取らないページの区切りは定数 `NON_ARTICLE_PATH_SEGMENTS`(`infra/scraper.py`)。
- 別プロセスの出力(JSON)は、ASCII だけで書く。理由: 親プロセスと文字コードが違う環境(Windows)でも、読み取りに失敗しないため。
- 設定は定数(`RETRY_TIMES`、`DOWNLOAD_DELAY`、`ROBOTSTXT_OBEY = True`)。理由: 取得先の負荷を抑え、数値を定数にするため。`robots.txt` とは、サイトが「取得してよい範囲」を示すファイルのこと。
- FastAPI から呼ぶ場合は、別プロセスで実行する。理由: Scrapy は Twisted の reactor を使い、同じプロセスでは再起動できないため。cron から起動するなら、この問題は起きない。

## 8. TDDで進める順番

各関数を「テストを書く(失敗する)→最小の実装で通す→整える」の順で作ります。理由: 先に入出力を決めると、この設計書の型がそのままテストになるためです。

テストの規則:
- 成功と失敗の両方を書く(`CLAUDE.md`)。
- 本物の Gemini API と外部サイトは、テストで呼ばない。理由: 費用がかかり、結果が毎回変わるため。
- DB は `news_test` を使う。理由: 本番のデータを壊さないため。
- テストの外から見える動き(入力と出力)を確認する。内部の呼び出し順は確認しない。理由: 実装を変えても、テストが壊れにくくなるため。

# フロントエンド

## 1. ディレクトリ構成

テストファイルは、`frontend/test/` に、製品コードと同じ構成で置きます。ファイル名は「元のファイル名_test.tsx(または .ts)」にします(backend と同じ規則)。理由: 規則を1つにして迷わないためです。製品コードとテストを分けて、イメージにテストを入れないためでもあります。

```
frontend/
app/
  layout.tsx          全画面共通の枠(HTMLの骨組み)
  page.tsx            記事一覧画面。components を並べるだけ(画面の組み立てのみ)
------------
components/
  ArticleList.tsx     lib から記事を取り、カードを並べる。記事が0件・エラーのときの表示もここ
  ArticleCard.tsx     記事1件の表示(title と summarizedBody)。API は呼ばない
------------
lib/
  articles.ts         backendのAPI(GET)を呼び、3項目の空チェックをする。API通信と受け取った値の検証のみ担当
------------
test/
  components/ lib/    上の各ディレクトリと同じ構成。テストファイルを置く(例: test/lib/articles_test.ts)
```

役割の分け方(理由: backend の api / domain / infra と同じく、変更の理由ごとに分けるため):
- app: どの画面に何を出すか。表示の部品の中身は知らない
- components: 記事をどう見せるか。API とのやり取りは lib に任せる
- lib: API とどう話すか。画面の見た目は知らない

## 2. 依存ルール

結論: 矢印の向きは `app` → `components` → `lib` です。`lib` は、他のどのディレクトリにも依存しません。

理由: API の仕様変更(URL、項目)の影響を `lib` だけに閉じ込め、画面の変更で通信処理を壊さないためです。

```mermaid
flowchart TD
    app[app] --> components[components]
    components --> lib[lib]
```

| ディレクトリ | 役割 | 依存してよい先 | 依存してはいけない先 |
| --- | --- | --- | --- |
| `app` | 画面の組み立て | `components` | `lib` |
| `components` | 表示。記事の取得は `ArticleList` だけが `lib` を呼ぶ | `lib` | `app` |
| `lib` | API通信と受け取った値の検証 | なし | `app`、`components`、React、Next.js |

ルール:
1. `lib` は、React と Next.js を import しない。理由: 画面の部品を替えても、通信と検証のテストが壊れないようにするため。
2. `fetch` で backend を呼ぶのは `lib/articles.ts` だけ。理由: URL と検証を1か所にして、API の変更に強くするため。
3. `ArticleCard` は、`lib` から型(`Article`)だけを import し、関数は呼ばない。理由: 表示部品を、渡したデータだけでテストできるようにするため。
4. `app` は、データの取得も整形もしない。理由: 画面の組み立てと、データの扱いを混ぜないため。
5. API の URL は `getApiBaseUrl` 経由でのみ取得し、コードに書かない(`2system-design.md` の「ハードコード禁止」)。理由: 環境ごとに変わるため。
6. 違反は、テストで検出する。たとえば `lib` の import を調べるテストを書く。理由: 規則を、人の注意だけに頼らないため。

## 3. 用意するコンポーネントと関数

テストは、`frontend/test/` に、製品コードと同じ構成で `元のファイル名_test.tsx`(または `.ts`)として置きます(1章)。関数名は `テストする関数名_test` にします(backend と同じ規則)。

```
frontend/app/layout.tsx
  RootLayout            全画面共通のHTMLの骨組み(テスト対象外。理由: 見た目の枠だけで判断がないため)

frontend/app/page.tsx
  Home                  見出しを出し、ArticleList を並べる。取得中は「読み込み中」を出す
---------------------------------------
frontend/components/ArticleList.tsx
  ArticleList           lib から記事を取り、ArticleListView に渡す。取得に失敗したらエラー文を出す
  ArticleListView       記事の配列を一覧にする。0件なら案内文を出す。取得はしない

frontend/components/ArticleCard.tsx
  ArticleCard           記事1件の表示(title と summarizedBody)
---------------------------------------
frontend/lib/articles.ts
  getApiBaseUrl         接続先URLを返す。環境変数 API_BASE_URL、なければ既定値
  fetchArticles         backend の GET /articles を呼ぶ。通信のみ担当
  parseArticles         応答を記事の配列にする。1件でも不正なら例外
  isArticle             1件が、3項目とも空でない文字列か調べる
```

`ArticleList` と `ArticleListView` を分ける理由: 取得(通信)と表示を分け、表示だけを、偽の記事でテストできるようにするためです。

## 4. 関数の input / output(型)

コードの型(`lib/articles.ts` の `Article`)に合わせて書きます。API の約束(URL、成功と失敗の応答)は、`2system-design.md` の「記事一覧API」を見てください。ここの `fetchArticles` と `parseArticles` は、その約束に合わせます。理由: backend と食い違わないようにするためです。

```
frontend/app/page.tsx
  Home()                      () -> JSX.Element

frontend/components/ArticleList.tsx
  ArticleList()               () -> Promise<JSX.Element>
                              取得失敗時は例外を投げず、エラー文の要素を返す(詳細は画面に出さず、ログに残す)
  ArticleListView(props)      ({ articles: Article[] }) -> JSX.Element
                              articles が空なら案内文の要素を返す

frontend/components/ArticleCard.tsx
  ArticleCard(props)          ({ article: Article }) -> JSX.Element
---------------------------------------
frontend/lib/articles.ts
  type Article                { id: string, title: string, summarizedBody: string }

  getApiBaseUrl()             () -> string
  fetchArticles(baseUrl)      (baseUrl: string) -> Promise<Article[]>
                              HTTPが 2xx 以外なら例外
  parseArticles(data)         (data: unknown) -> Article[]
                              配列でない、または不正な項目が1件でもあれば例外
  isArticle(item)             (item: unknown) -> item is Article
                              3項目とも、空でない文字列なら true
```

`unknown` を使う理由: API の応答は、実行するまで中身が分からないためです。`isArticle` と `parseArticles` で確かめてから `Article` として扱います。

## 5. TDDで進める順番

未記載(`docs-JA` でも、見出しだけで中身がない)。進め方の一般的な説明は `5how-to-code.md` にある。
