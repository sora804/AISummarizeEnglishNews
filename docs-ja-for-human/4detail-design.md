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
  models.py   記事などのデータの形と、外部部品の約束(ArticleRepository, Summarizer, Scraper, RssReader)
  HTTPreq.py getの部分で判断すること
  fetch.py    どんなものを取る?業務判断。取得先URLの一覧(FETCH_SITE_URLS)もここ
  summarize.py   (未記載)
  retention.py  どの記事を古いとして消すか。業務判断
    
------------
infra/
  db.py db操作のみ担当
  connectAI.py geminiAPIの接続部分のみ担当
  scraper.py  Scrapyで記事を取る部分のみ担当
  rssReader.py  RSS(サイトが記事の一覧を決まった形で配信するしくみ)で記事を取る部分のみ担当(BBC、Bloomberg を足すときに使う。`1requirements.md`)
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
  getRouter                 GET /articles と GET /articles/{id} を持つルーターを作る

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
  HandlerDependencies       外部部品(repository, scraper, rssReader, summarizer)のまとめ

backend/services/services.py
  getHandler                新しい順に20件を取り、4項目を検査して返す(要約済みの記事だけ)
  getDetailHandler          idの記事1件(要約・元ソースのページ用の5項目)を取り、検査して返す(要約済みの記事だけ)
  registerFetchSites        取得先URLの一覧(FETCH_SITE_URLS)と同じになるよう、fetchSiteテーブルを更新する
  fetchHandler              URLを1つずつ取得して保存し、終わると summarizeHandler、deleteExpiredArticles の順に動かす
  fetchUrl                  1つのURLから記事を取得し、saveArticleIfNew に渡す
  fetchArticles             URLの種類に合わせて記事を取る。RSSのURLなら rssReader、そうでなければ scraper
  saveArticleIfNew          記事が新しければ保存する
  summarizeHandler          未要約の記事を1件ずつ要約して保存する
  summarizeArticle          1件の記事を要約して保存する
  deleteExpiredArticles     要約から48時間以上たった記事を削除する
---------------------------------------
backend/domain/models.py
  Article                   記事(id, title, fetchedBody, summarizedBody)
  SummarizedItem            GET /articles で返す4項目(id, title, summarizedBody, fetchedAt)
  ArticleDetail             GET /articles/{id} で返す5項目(id, title, summarizedBody, fetchedBody, fetchedAt)。名前は以前 ArticleSource。要約も返すようになったので、記事1件を表す名前にした
  ArticleRepository         DB操作の約束(infra/db.py が満たす)
  Summarizer                要約の約束(infra/connectAI.py が満たす)
  Scraper                   取得の約束(infra/scraper.py が満たす)
  RssReader                 RSSでの取得の約束(infra/rssReader.py が満たす)

backend/domain/HTTPreq.py
  getRule                   GET /articles で返す4項目が全て非空か検査する
  getDetailRule             GET /articles/{id} で返す5項目が全て非空か検査する

backend/domain/fetch.py
  fetchRule                 取得した記事を保存してよいか判断する
  isWithinFetchWindow       公開日時が、実行時刻から24時間以内か判断する
  isArticlePageUrl          記事のページのURLか判断する(動画のページは記事ではない)
  isRssFeedUrl              URLがRSSのフィードか判断する(RSS_FEED_URLS に含まれるか)
  createArticleId           記事のURLから、Article の id(SHA-256の16進64文字)を作る。scraper.py と rssReader.py で共通に使う
  FETCH_SITE_URLS           取得先URLの一覧(定数)。今回は The Guardian と、RSSで取る3件
  RSS_FEED_URLS             FETCH_SITE_URLS のうち、RSSで取るURL(定数)。今回は BBC の business、Bloomberg の markets・economics の3件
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
  getSummarizedItem         4項目を新しい順に取る(要約済みの記事だけ)
  getArticleDetail          idの記事1件を、5項目で取る(要約済みの記事だけ)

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

backend/infra/rssReader.py
  parsePublishedAt          RSSの公開日時(RFC 822形式)を、タイムゾーン付きの日時にする
  parseRssEntries           RSSの文字列から、記事の候補(題名、本文、URL、公開日時)を集める
  fetchRssArticles          RSSのURLを取得し、公開が24時間以内の記事を返す

backend/infra/settings.py
  Settings                  設定(geminiApiKey, databaseUrl, scheduleCron)
  loadSettings              .env と環境変数から設定を読む
```

## 6. 関数の input / output(型)

クラスの型:
```
Article              (backend/domain/models.py)  { id: str, title: str, fetchedBody: str, summarizedBody: str | None = None }
SummarizedItem       (backend/domain/models.py)  { id: str, title: str, summarizedBody: str, fetchedAt: datetime | None = None }(None を許す理由: 要約を保存するとき(saveSummarizedItem)は、取得日時が分からず、使わないため。GET で返すときに None なら getRule が ValueError にする)
ArticleDetail        (backend/domain/models.py)  { id: str, title: str, summarizedBody: str, fetchedBody: str, fetchedAt: datetime }(API で返すときは、fetchedAt をタイムゾーン付きのISO 8601文字列にする)
ArticleRepository    (backend/domain/models.py)  db.py の関数(getFetchURL, replaceFetchURL, getArticle, getArticleIds, saveArticle, saveSummarizedItem, deleteSummarizedBefore, getSummarizedItem, getArticleDetail)と同じ形
Summarizer           (backend/domain/models.py)  summarizeText と同じ形
Scraper              (backend/domain/models.py)  scrapeArticles と同じ形
RssReader            (backend/domain/models.py)  fetchRssArticles と同じ形
HandlerDependencies  (backend/services/dependencies.py)  { repository: ArticleRepository, scraper: Scraper, rssReader: RssReader, summarizer: Summarizer }
RSS_FEED_URLS        (backend/domain/fetch.py)  list[str]。RSSで取るURLの一覧(定数)。今回は3件(`https://feeds.bbci.co.uk/news/business/rss.xml`、`https://feeds.bloomberg.com/markets/news.rss`、`https://feeds.bloomberg.com/economics/news.rss`)
Settings             (backend/infra/settings.py)  { geminiApiKey: str, databaseUrl: str, scheduleCron: str }
FETCH_SITE_URLS      (backend/domain/fetch.py)  list[str]。取得先URLの一覧(定数)。今回は The Guardian(`https://www.theguardian.com/uk/business`。記事ではなく一覧ページ)と、RSS_FEED_URLS の3件
FETCH_WINDOW_HOURS   (backend/domain/fetch.py)  int。24
SUMMARY_RETENTION_HOURS (backend/domain/retention.py)  int。48
```

外部とのやり取り(`ArticleRepository`、`Summarizer`、`Scraper`、`RssReader`)は、「窓口」として形だけを決めています。業務のコードは、この窓口を通して外部を使います。そのため、テストでは、本物の代わりに偽物の部品を渡せます。

書き方: `関数名(引数名: 型, ...) -> 戻り値の型` の次の行に、失敗したときの動きを書く。順番と範囲は5章と同じにする。理由: 2つの章で、関数の数が食い違わないようにするため。
```
backend/api/api.py
  getRouter(dependencies)     (dependencies: HandlerDependencies) -> APIRouter
                              GET /articles と GET /articles/{id} を持つルーターを作る。API の約束は 2system-design.md の「記事一覧API」と「記事1件API」
                              成功: 200 と、{id, title, summarizedBody, fetchedAt} の配列(新しい順に最大20件。要約済みの記事だけ)
                              失敗: 500 と {"detail": "internal error"}(内部の詳細は返さず、logに残す)
                              GET /articles/{id}: 成功 200 と {id, title, summarizedBody, fetchedBody, fetchedAt}。記事が無い、または未要約なら 404 と {"detail": "not found"}(getDetailHandler の LookupError を 404 にする)。それ以外の失敗(ValueError、DBのエラー)は 500 と {"detail": "internal error"}。API の約束は 2system-design.md の「記事1件API」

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
                              新しい順に20件。4項目に空があれば ValueError。DBのエラーはそのまま伝える
  getDetailHandler(articleId, dependencies)
                              (articleId: str, dependencies: HandlerDependencies) -> ArticleDetail
                              repository の getArticleDetail で1件取る。None(記事が無い、または未要約)なら LookupError。5項目に空があれば ValueError。DBのエラーはそのまま伝える
  registerFetchSites(dependencies)
                              (dependencies: HandlerDependencies) -> None
                              FETCH_SITE_URLS と同じになるよう、repository の replaceFetchURL を呼ぶ。失敗は例外のまま伝える
  fetchHandler(urls, dependencies)
                              (urls: list[str], dependencies: HandlerDependencies) -> None
                              1件の失敗は記録して次へ進み、例外は外に出さない。取得や要約が失敗しても、終わったら summarizeHandler、deleteExpiredArticles の順に必ず呼ぶ
  fetchUrl(url, dependencies)
                              (url: str, dependencies: HandlerDependencies) -> None
                              fetchArticles で取った記事を、saveArticleIfNew に渡す(保存と要約は、取得方法によらず同じ)。失敗は記録して終了する
  fetchArticles(url, dependencies)
                              (url: str, dependencies: HandlerDependencies) -> list[Article]
                              isRssFeedUrl(url) が True なら rssReader の fetchRssArticles、False なら scraper の scrapeArticles で取る(早期returnで分け、入れ子のifにしない)。失敗は例外のまま伝える。理由: fetchUrl が記録するため。1つの関数は1つの目的にするため、取る処理と記録を分けた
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
                              4項目が全て非空か検査する。空が1つでもあれば ValueError(未要約の記事は getSummarizedItem が除くので、空があれば異常)
  getDetailRule(detail)       (detail: ArticleDetail) -> ArticleDetail
                              5項目が全て非空か検査する。空が1つでもあれば ValueError(getArticleDetail は未要約の記事を除くので、空があれば異常)

backend/domain/fetch.py
  isWithinFetchWindow(publishedAt, now)
                              (publishedAt: datetime, now: datetime) -> bool
                              公開から FETCH_WINDOW_HOURS 以内なら True。24時間より前、または未来の日時なら False。タイムゾーンが付いていなければ ValueError
  isArticlePageUrl(url)       (url: str) -> bool
                              URLの区切り(`/` で分けた部分)に `video` または `videos` があれば False。無ければ True。空文字は False。理由: 動画には要約する文章が無いため。The Guardian の `NON_ARTICLE_PATH_SEGMENTS` とは別に、RSS用の決まりを domain に置く。infra 同士は呼び合えないため
  isRssFeedUrl(url)           (url: str) -> bool
                              RSS_FEED_URLS に含まれれば True。空文字は False
  createArticleId(url)        (url: str) -> str
                              url の SHA-256 の16進64文字。url が空なら ValueError。理由: id が空の記事を作らないため。infra 同士は呼び合えないので、共通の計算は domain に置く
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
  getArticleDetail(articleId) (articleId: str) -> ArticleDetail | None
                              idの行が無い、または summarized_body が NULL か空文字なら None(SQLで絞る。理由：未要約の記事を、URL指定で見られないようにするため。2system-design.md の「記事1件API」)。空の項目の検査はしない(検査は domain の getDetailRule)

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

backend/infra/rssReader.py
  parsePublishedAt(pubDateText)
                              (pubDateText: str) -> datetime | None
                              RFC 822形式の日時を、タイムゾーン付きにする。読めなければ None。タイムゾーンが無ければ UTC とみなす。理由: 判定がずれないよう、必ず付けるため
  parseRssEntries(feedText)   (feedText: str) -> list[dict]
                              各要素は { title: str, body: str, url: str, publishedAt: datetime | None }。url は、`?` 以降(クエリ文字列)を除いた記事のURL。理由: 同じ記事のURLを、1つにそろえるため(`2system-design.md`)。RSSとして読めなければ ValueError。題名や本文が無い項目は空文字(保存の可否は domain の fetchRule が決める)。公開日時が読めなければ None(タイムゾーン付きにそろえる)
  fetchRssArticles(url)       (url: str) -> list[Article]
                              url はRSSのURL。公開が24時間以内の記事だけ返す(isWithinFetchWindow で判定)。公開日時が None の項目と、isArticlePageUrl が False の項目(動画のページ)は飛ばす(log に残す)。id は createArticleId(記事のURL)。RSSの取得に失敗すれば例外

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

## 7.5 RSS 部分

- 対象は BBC の business、Bloomberg の markets・economics(`1requirements.md`)。CNN は使わない。今回の一覧に入れる(2027-01-02)。
- スクレイピングはしない。記事のページは取らず、RSS の項目だけで Article を作る。理由: `1requirements.md` で、BBC・Bloomberg はスクレイピングをしないと決めたため。
- 本文(fetchedBody)には、RSS の本文(description など)を入れる。全文ではなく、短い場合がある。AI 要約は、今の The Guardian と同じ summarizeArticle で行う。
- RSS の取得(HTTP)は、Scrapy を使わず、標準の HTTP クライアントで行う。理由: Scrapy は別プロセスが要り、RSS 1枚の取得には重いため。`robots.txt` と各サイトの規約は、足す前に原文で確認する(`1requirements.md`)。
- 未決(理由: 実際の RSS を見ないと決められないため):
  - RSS の本文が短すぎて、要約の質が下がらないか(2027-01-02 の確認で、本文は100〜430文字)。足りなければ、取得方法を見直す。
  - RSS の解析に、ライブラリ(feedparser など)を使うか、標準の XML 解析で書くか。

## 8. TDDで進める順番

各関数を「テストを書く(失敗する)→最小の実装で通す→整える」の順で作ります。進め方は `5how-to-code.md` にあります(backend と frontend で共通)。理由: 先に入出力を決めると、この設計書の型がそのままテストになるためです。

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
  articles/[id]/page.tsx  要約画面(/articles/[id])。components を並べるだけ(画面の組み立てのみ)
  articles/[id]/source/page.tsx  元ソース画面(/articles/[id]/source)。components を並べるだけ(画面の組み立てのみ)
  articles/[id]/not-found.tsx  要約・元ソースが見つからないときの画面(notFound() が呼ばれたときに出る。HTTPステータスは200で、noindex が入る)。source/ には置かない(理由：Next.js は、一番近い上の階層の not-found.tsx を使うため、1つで2画面に効く。Next.js の docs `not-found.md`)
------------
components/
  ArticleList.tsx     lib から記事を取り、カードを並べる。記事が0件・エラーのときの表示もここ
  ArticleCard.tsx     一覧の記事1件の表示(題名のリンク、fetchedAt、summarizedBody の1行)。API は呼ばない
  ArticleTitleLink.tsx  一覧の題名の、要約のページ(`/articles/{id}`)へのリンク。移動している間は、題名の後ろに「読み込み中…」を出す。見た目は ArticleTitleLink.module.css。ブラウザ側で動く部品('use client'。理由: useLinkStatus がブラウザ側でしか使えないため)。API は呼ばない
  ArticleHeader.tsx   題名と取得日時の1行。ArticleCard、ArticleSummaryView、ArticleSourceView で共通に使う。題名は、文字でもリンクでも入れられる(理由：見た目をそろえ、修正を1か所にするため)
  ArticleSummaryLoader.tsx  lib から記事1件と、次の記事(一覧から探す)を取り、ArticleSummaryView に渡す。見つからないときは notFound() を呼ぶ。エラーのときの表示もここ
  NextArticle.tsx     要約のページの下の「次の記事」の表示(枠だけのカードの中に、ラベル、ArticleHeader に ArticleTitleLink を入れる)。見た目は NextArticle.module.css。API は呼ばない
  ArticleSourceLoader.tsx   lib から記事1件を取り、ArticleSourceView に渡す。見つからないときは notFound() を呼ぶ。エラーのときの表示もここ
  BackToSummaryLink.tsx  「要約に戻る」のリンク。LinkButton に、リンク先 `/articles/{id}` と文字を渡す。ArticleSourceView が使う
  BackToTopLink.tsx   「トップページに戻る」のリンク。LinkButton に、リンク先 `/` と文字を渡す。ArticleSummaryView、取得失敗の表示、not-found.tsx で共通に使う(理由: 複数の場所で同じものを使い、修正を1か所にするため)
  LinkButton.tsx      ボタンに見えるリンク。リンク先(href)と中身(文字)を受け取って、リンクを出す。見た目(白抜き、大きさ)は LinkButton.module.css で決める。SourceLink、BackToTopLink、BackToSummaryLink が使う(理由：ボタンの見た目の決まりを、1か所にするため)。'use client' は付けない(理由：next/link の Link は、サーバー側の部品からも使えるため)。API は呼ばない
  LinkButton.module.css  ボタンに見えるリンクの見た目。LinkButton だけが使う
  SiteHeading.tsx     見出し(h1)。ロゴの画像(`public/images/logo.png`)を、`/` へのリンクにして出す。見た目(大きさ・枠)は SiteHeading.module.css で決める。page.tsx、articles/[id]/page.tsx、articles/[id]/source/page.tsx、not-found.tsx で共通に使う(理由：4か所で同じものを使い、修正を1か所にするため)。API は呼ばない
  StatusMessage.tsx   0件・エラーの文。左に線を引いた見た目(StatusMessage.module.css)で出す。ArticleList、ArticleSummaryLoader、ArticleSourceLoader が使う(理由：0件とエラーの見た目を、1か所にするため)。API は呼ばない
  cachedArticles.ts   記事の取得結果を、サーバー側に一定時間ためる(Next.js の `"use cache"`)。lib の fetchArticles と fetchArticleDetail を、ためる付きで呼ぶ。ArticleList、ArticleSummaryLoader、ArticleSourceLoader が使う(理由：ためる処理を1か所にし、lib に Next.js を持ち込まないため)。API の検証や整形はしない
  siteTitle.ts        サイトの名前(定数 SITE_TITLE)。見出しとタブの題名で共通に使う(理由: 修正を1か所にするため)
  SourceLink.tsx      「元ソースを見る」のリンク(`/articles/{id}/source`)。ArticleSummaryView が使う。LinkButton に、リンク先と、移動している間は「読み込み中…」になる文字を渡す。ブラウザ側で動く部品('use client'。理由: useLinkStatus がブラウザ側でしか使えないため)。API は呼ばない
------------
lib/
  articles.ts         backendのAPI(GET)を呼び、項目の空チェックと、fetchedAt が日時として読めるかの確認と、日時の整形(fetchedAtText)をする。API通信、受け取った値の検証、表示用の整形のみ担当
------------
test/
  components/ lib/    上の各ディレクトリと同じ構成。テストファイルを置く(例: test/lib/articles_test.ts)
```

役割の分け方(理由: backend の api / domain / infra と同じく、変更の理由ごとに分けるため):
- app: どの画面に何を出すか。表示の部品の中身は知らない
- components: 記事をどう見せるか。API とのやり取りは lib に任せる
- lib: API とどう話すか。受け取った値を、表示に使える形(日本時間の日時の文字列)にするところまで担当する。画面の見た目は知らない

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
| `components` | 表示。記事の取得は `ArticleList`、`ArticleSummaryLoader`、`ArticleSourceLoader` だけが、`cachedArticles` 経由で `lib` を呼ぶ。`cachedArticles` は `lib` の取得関数を呼ぶ。他の部品は `lib` の型だけを使う | `lib` | `app` |
| `lib` | API通信、受け取った値の検証、表示用の日時の整形 | なし | `app`、`components`、React、Next.js |

ルール:
1. `lib` は、React と Next.js を import しない。理由: 画面の部品を替えても、通信と検証のテストが壊れないようにするため。
2. `fetch` で backend を呼ぶのは `lib/articles.ts` だけ。理由: URL と検証を1か所にして、API の変更に強くするため。`"use cache"` と `cacheLife` は、`components/cachedArticles.ts` だけに書く。理由: ためる処理を1か所にし、`lib` が Next.js を import しない(ルール1)ようにするため。
3. 表示専用の部品(`ArticleCard`、`ArticleHeader`、`ArticleListView`、`ArticleSummaryView`、`ArticleSourceView`、`NextArticleView`)は、`lib` から型(`Article`、`ArticleDetail`)だけを import し、関数は呼ばない。日時の整形(`formatFetchedAt`)は `lib` が応答を読むときに行い、部品は整形済みの文字列(`fetchedAtText`)を表示するだけにする。理由: 表示部品を、渡したデータだけでテストできるようにするため。
4. `app` は、データの取得も整形もしない。理由: 画面の組み立てと、データの扱いを混ぜないため。
5. API の URL は `getApiBaseUrl` 経由でのみ取得し、コードに書かない(`2system-design.md` の「ハードコード禁止」)。理由: 環境ごとに変わるため。
6. 違反は、テストで検出する。たとえば `lib` の import を調べるテストを書く。理由: 規則を、人の注意だけに頼らないため。

## 3. 用意するコンポーネントと関数

テストは、`frontend/test/` に、製品コードと同じ構成で `元のファイル名_test.tsx`(または `.ts`)として置きます(1章)。関数名は `テストする関数名_test` にします(backend と同じ規則)。

```
frontend/app/layout.tsx
  RootLayout            全画面共通のHTMLの骨組み(テスト対象外。理由: 見た目の枠だけで判断がないため)

frontend/app/page.tsx
  Home                  見出し(SiteHeading)を出し、ArticleList を並べる。取得中は「読み込み中」を出す

frontend/app/articles/[id]/page.tsx
  ArticleSummaryPage    見出し(SiteHeading)を出し、ArticleSummaryLoader を並べる。Suspense は使わない。`export const instant = false` を付ける(理由は ArticleSourcePage と同じ)
  generateMetadata      ブラウザのタブの題名を「記事名 - 海外news要約byずんだ」にする。題名は getArticleSummaryTitle から受け取る

frontend/app/articles/[id]/source/page.tsx
  ArticleSourcePage     見出し(SiteHeading)を出し、ArticleSourceLoader を並べる。Suspense は使わない(理由: 読み込み中は一覧のボタンに出すため、ページに読み込み中の枠は要らない。6screen-design.md の3章)。`export const instant = false` を付ける(理由: Suspense なしで取得を待つページは、Cache Components のビルドの検査で止まるため。Next.js の docs `instant.md`)
  generateMetadata      ブラウザのタブの題名を「記事名(元ソース) - 海外news要約byずんだ」にする(Next.js が呼ぶ関数)。題名は getArticleSourceTitle から受け取る(理由: app は lib を呼ばないため。依存ルールの4)

frontend/app/articles/[id]/not-found.tsx
  ArticleNotFound       「記事が見つかりません。記事は、要約から48時間たつと削除されます。」と「トップページに戻る」を出す
---------------------------------------
frontend/components/ArticleList.tsx
  ArticleList           cachedArticles の getCachedArticles で記事を取り、ArticleListView に渡す。これまで通り、リクエストのときに取る(`await connection()` は残す。理由：ビルド時に backend へ取りに行かないため)。取得に失敗したらエラー文を出す
  ArticleListView       記事の配列を一覧にする。0件なら案内文を出す。取得はしない

frontend/components/ArticleCard.tsx
  ArticleCard           一覧の記事1件の表示(ArticleHeader に ArticleTitleLink を入れる、summarizedBody の1行)

frontend/components/ArticleTitleLink.tsx
  ArticleTitleLink      一覧の題名を、要約のページ(`/articles/{id}`)へのリンクとして出す。移動している間は、題名の後ろに「読み込み中…」を出す

frontend/components/LinkButton.tsx
  LinkButton            ボタンに見えるリンク。渡されたリンク先と中身を、リンクとして出す

frontend/components/SourceLink.tsx
  SourceLink            「元ソースを見る」のリンク(`/articles/{id}/source`)。移動している間は「読み込み中…」を出す。リンクは LinkButton で出す

frontend/components/BackToTopLink.tsx
  BackToTopLink         「トップページに戻る」のリンク(`/`)。リンクは LinkButton で出す

frontend/components/BackToSummaryLink.tsx
  BackToSummaryLink     「要約に戻る」のリンク(`/articles/{id}`)。リンクは LinkButton で出す

frontend/components/SiteHeading.tsx
  SiteHeading           見出し(h1)として、ロゴの画像を、`/` へのリンクとして出す

frontend/components/StatusMessage.tsx
  StatusMessage         0件・エラーの文を、状態の知らせだと分かる見た目で出す

frontend/components/ArticleHeader.tsx
  ArticleHeader         題名と取得日時(整形済みの fetchedAtText を time タグで)の1行。整形はしない

frontend/components/ArticleSummaryLoader.tsx
  ArticleSummaryLoader  lib から記事1件を取り、ArticleSummaryView に渡す。見つからなければ notFound() を呼び、失敗すればエラー文を出す
  ArticleSummaryView    要約1件の表示(ArticleHeader、区切り線、summarizedParagraphs を段落ごとの p、左に BackToTopLink・右に SourceLink のボタンの行、次の記事があれば NextArticleView)。取得はしない
  getArticleSummaryTitle lib から記事1件を取り、タブの題名の文字列を作る
  loadNextArticle       lib から記事一覧を取り、次の記事を返す。取得に失敗したら、ログに残して null を返す(理由：次の記事は補足なので、失敗で要約のページを壊さないため。6screen-design.md の6章)

frontend/components/NextArticle.tsx
  NextArticleView       次の記事の表示(枠だけのカードの中に、「次の記事」、ArticleHeader に ArticleTitleLink を入れた題名と日時)。取得はしない

frontend/components/ArticleSourceLoader.tsx
  ArticleSourceLoader   lib から記事1件を取り、ArticleSourceView に渡す。見つからなければ notFound() を呼び、失敗すればエラー文を出す
  ArticleSourceView     元ソース1件の表示(ArticleHeader、区切り線、fetchedBody、BackToSummaryLink)。取得はしない
  getArticleSourceTitle lib から記事1件を取り、タブの題名の文字列を作る
---------------------------------------
frontend/components/cachedArticles.ts
  getCachedArticles       lib の fetchArticles を、ためる付きで呼ぶ
  getCachedArticleDetail  lib の fetchArticleDetail を、ためる付きで呼ぶ
---------------------------------------
frontend/lib/articles.ts
  getApiBaseUrl         接続先URLを返す。環境変数 API_BASE_URL、なければ既定値
  fetchArticles         backend の GET /articles を呼ぶ。通信のみ担当
  parseArticles         応答を記事の配列にする(各記事に、formatFetchedAt の結果を fetchedAtText として付ける)。1件でも不正なら例外
  isArticle             1件が、4項目とも空でない文字列で、fetchedAt が日時として読めるか調べる
  formatFetchedAt       fetchedAt を、日本時間の「2026年12月28日 17:00」の形の文字列にする
  findNextArticle       記事の配列から、指定した id の1つ後ろの記事を探す。通信はしない
  fetchArticleDetail    backend の GET /articles/{id} を呼ぶ。通信のみ担当
  parseArticleDetail    応答を記事1件にする(fetchedAtText を付ける)。不正なら例外
  isArticleDetail       応答が、5項目とも空でない文字列で、fetchedAt が日時として読めるか調べる
  isValidDateText       文字列が日時として読めるか調べる。isArticle と isArticleDetail で共通に使う(理由：同じ検査を2か所に書かないため)
  splitParagraphs       要約の文字列を、改行で段落の配列に分ける
```

`ArticleList` と `ArticleListView` を分ける理由: 取得(通信)と表示を分け、表示だけを、偽の記事でテストできるようにするためです。

## 4. 関数の input / output(型)

コードの型(`lib/articles.ts` の `Article`)に合わせて書きます。API の約束(URL、成功と失敗の応答)は、`2system-design.md` の「記事一覧API」と「記事1件API」を見てください。ここの `fetchArticles`、`parseArticles`、`fetchArticleDetail`、`parseArticleDetail` は、その約束に合わせます。理由: backend と食い違わないようにするためです。

```
frontend/app/page.tsx
  Home()                      () -> JSX.Element

frontend/components/ArticleList.tsx
  ArticleList()               () -> Promise<JSX.Element>
                              取得失敗時は例外を投げず、エラー文の要素を返す(詳細は画面に出さず、ログに残す)
  ArticleListView(props)      ({ articles: Article[] }) -> JSX.Element
                              articles が空なら案内文の要素を返す

frontend/app/articles/[id]/page.tsx
  ArticleSummaryPage(props)   ({ params: Promise<{ id: string }> }) -> Promise<JSX.Element>
                              params から id を取り出し、ArticleSummaryLoader に渡す。Suspense で包まない
  generateMetadata(props)     ({ params: Promise<{ id: string }> }) -> Promise<Metadata>
                              title に getArticleSummaryTitle(id) の結果を入れる

frontend/app/articles/[id]/source/page.tsx
  ArticleSourcePage(props)    ({ params: Promise<{ id: string }> }) -> Promise<JSX.Element>
                              params から id を取り出し、ArticleSourceLoader に渡す。Suspense で包まない
  generateMetadata(props)     ({ params: Promise<{ id: string }> }) -> Promise<Metadata>
                              title に getArticleSourceTitle(id) の結果を入れる

frontend/app/articles/[id]/not-found.tsx
  ArticleNotFound()           () -> JSX.Element
                              記事が見つからないときの案内の要素を返す(props なし)

frontend/components/ArticleCard.tsx
  ArticleCard(props)          ({ article: Article }) -> JSX.Element
                              題名は ArticleTitleLink を使う。要約は1行だけ出し、はみ出す分は「…」にする(ArticleCard.module.css)。ボタンは置かない

frontend/components/ArticleTitleLink.tsx
  ArticleTitleLink(props)     ({ id: string, title: string }) -> JSX.Element
                              `/articles/{id}` へのリンクで title を出す。移動している間(useLinkStatus が pending)は、title の後ろに「読み込み中…」を足す(title は消さない)

frontend/components/LinkButton.tsx
  LinkButton(props)           ({ href: string, children: ReactNode }) -> JSX.Element
                              href へのリンク(aタグ)を、ボタンの見た目(LinkButton.module.css)で出す。中身は children をそのまま入れる

frontend/components/SiteHeading.tsx
  SiteHeading()               () -> JSX.Element
                              h1 の中に、`/` へのリンク(aタグ)を置き、その中にロゴの画像(`/images/logo.png`、幅360・高さは縦横比から約76。`alt` は SITE_TITLE)を出す(props なし)。画像の大きさ(1276×270)と表示の幅は、定数にする(LOGO_IMAGE_PATH、LOGO_SOURCE_WIDTH、LOGO_SOURCE_HEIGHT)

frontend/components/StatusMessage.tsx
  StatusMessage(props)        ({ children: ReactNode, role?: "alert" }) -> JSX.Element
                              左に線を引いた見た目(StatusMessage.module.css)の p で、children を出す。role は、エラーのときだけ "alert" を渡す(理由：0件は異常ではないので、読み上げソフトに割り込ませないため)

frontend/components/SourceLink.tsx
  SourceLink(props)           ({ id: string }) -> JSX.Element
                              LinkButton で `/articles/{id}/source` へのリンクを出す。移動している間(useLinkStatus が pending)は、文字を「読み込み中…」にする

frontend/components/BackToSummaryLink.tsx
  BackToSummaryLink(props)    ({ id: string }) -> JSX.Element
                              LinkButton で `/articles/{id}` へのリンクを、「要約に戻る」の文字で出す

frontend/components/ArticleHeader.tsx
  ArticleHeader(props)        ({ title: ReactNode, fetchedAt: string, fetchedAtText: string }) -> JSX.Element
                              title は h2 の中にそのまま入れる(一覧は ArticleTitleLink、要約・元ソースは文字。理由：題名の見た目と日時の並びを1か所に保ったまま、一覧だけリンクにするため)。fetchedAt は time タグの datetime に、fetchedAtText は表示に使う

frontend/components/ArticleSummaryLoader.tsx
  ArticleSummaryLoader(props) ({ id: string }) -> Promise<JSX.Element>
                              ArticleSourceLoader と同じ。null なら notFound()、それ以外の例外ならエラー文の要素を返す。成功なら、loadNextArticle の結果を nextArticle として ArticleSummaryView に渡す
  ArticleSummaryView(props)   ({ detail: ArticleDetail, nextArticle: Article | null }) -> JSX.Element
                              ArticleHeader の下に区切り線、summarizedParagraphs を1段落ずつ p で出し、左に BackToTopLink・右に SourceLink のボタンの行を出す。分けるのは lib。理由: formatFetchedAt と同じく、部品は整形しないため。nextArticle があれば、ボタンの行の下に NextArticleView を出す。null なら何も出さない
  loadNextArticle(id)         (id: string) -> Promise<Article | null>
                              getCachedArticles の結果を findNextArticle に渡す。例外は投げず、ログに残して null を返す
                              ArticleSummaryLoader は、getCachedArticleDetail と loadNextArticle を同時に始める。理由: 2つの通信を順に待つと、表示が遅くなるため
  getArticleSummaryTitle(id)  (id: string) -> Promise<string>
                              成功なら「記事名 - 海外news要約byずんだ」。null なら「記事が見つかりません - 海外news要約byずんだ」。それ以外の例外なら「海外news要約byずんだ」

frontend/components/NextArticle.tsx
  NextArticleView(props)      ({ article: Article }) -> JSX.Element
                              区切り線、「次の記事」のラベル、ArticleHeader(題名は ArticleTitleLink)を出す。要約の1行は出さない(6screen-design.md の3章)

frontend/components/ArticleSourceLoader.tsx
  ArticleSourceLoader(props)  ({ id: string }) -> Promise<JSX.Element>
                              getCachedArticleDetail が null なら notFound() を呼ぶ(Next.js が特別な例外を投げ、ArticleNotFound が出る。HTTPステータスは200のままで、noindex が入る)。それ以外の例外のときは、例外を投げず、エラー文の要素を返す(詳細は画面に出さず、ログに残す)
  ArticleSourceView(props)    ({ detail: ArticleDetail }) -> JSX.Element
                              ArticleHeader の下に区切り線、fetchedBody と BackToSummaryLink を出す
  getArticleSourceTitle(id)   (id: string) -> Promise<string>
                              成功なら「記事名(元ソース) - 海外news要約byずんだ」。null(見つからない)なら「記事が見つかりません - 海外news要約byずんだ」。それ以外の例外なら「海外news要約byずんだ」(例外は投げず、ログに残す。理由: タブの題名のせいで、ページ全体をエラーにしないため)
                              ページ本体と同じ記事を取るが、Next.js は同じリクエスト中の同じ fetch をまとめる(メモ化)ので、backend への通信は1回で済む(Next.js の docs `glossary.md` の Memoization。同じURL・同じ options の GET が対象)
---------------------------------------
frontend/components/cachedArticles.ts
  getCachedArticles(baseUrl)  (baseUrl: string) -> Promise<Article[]>
                              `"use cache"` を付け、`cacheLife({ stale: 60, revalidate: 600, expire: 86400 })` を呼ぶ。中身は fetchArticles(baseUrl) の結果をそのまま返す。例外はためず、そのまま投げる。数字は定数にする(CACHE_STALE_SECONDS、CACHE_REVALIDATE_SECONDS、CACHE_EXPIRE_SECONDS)。baseUrl がキャッシュのキーに入る
  getCachedArticleDetail(baseUrl, id)
                              (baseUrl: string, id: string) -> Promise<ArticleDetail | null>
                              getCachedArticles と同じ設定。中身は fetchArticleDetail(baseUrl, id) の結果をそのまま返す(null もためる)。baseUrl と id がキャッシュのキーに入る
                              stale(60秒)は、ブラウザがサーバーに聞かずに使ってよい時間。理由: Next.js の既定の5分だと、更新の反映が遅れるため

frontend/lib/articles.ts
  type Article                { id: string, title: string, summarizedBody: string, fetchedAt: string, fetchedAtText: string }
  type ArticleDetail          { id: string, title: string, summarizedBody: string, fetchedBody: string, fetchedAt: string, fetchedAtText: string, summarizedParagraphs: string[] }
                              fetchedAt は API が返したISO 8601の文字列。fetchedAtText は、lib が付ける日本時間の表示用(API は返さない)。summarizedParagraphs は、lib が splitParagraphs で summarizedBody から作る表示用(API は返さない)

  getApiBaseUrl()             () -> string
  fetchArticles(baseUrl)      (baseUrl: string) -> Promise<Article[]>
                              HTTPが 2xx 以外なら例外
  parseArticles(data)         (data: unknown) -> Article[]
                              配列でない、または不正な項目が1件でもあれば例外。各項目に fetchedAtText を付ける
  isArticle(item)             (item: unknown) -> item is Article
                              4項目とも空でない文字列で、fetchedAt が日時として読めれば true
  formatFetchedAt(fetchedAt)  (fetchedAt: string) -> string
                              日本時間(Asia/Tokyo)の「yyyy年M月d日 H:mm」にする(月・日・時は0を付けない、分は2桁。例:「2027年1月2日 8:00」)。日時として読めなければ例外(isArticle、isArticleDetail で検査済みのため、通常は起きない)。parseArticles と parseArticleDetail だけが呼ぶ(部品は呼ばない)
  findNextArticle(articles, id)
                              (articles: Article[], id: string) -> Article | null
                              articles の中で id が一致する記事の、1つ後ろの記事を返す。一致する記事が最後なら null。一致する記事が無ければ null。理由: 削除済みや20件より古い記事では、次を決められないため
  fetchArticleDetail(baseUrl, id)
                              (baseUrl: string, id: string) -> Promise<ArticleDetail | null>
                              404 なら null(理由: 削除済みの記事は、異常ではなく普通に起きるため)。404 と 2xx 以外は例外。id は URL に入れる前にエンコードする(理由: id に記号が混ざっても、別のURLにならないようにするため)
  parseArticleDetail(data)    (data: unknown) -> ArticleDetail
                              不正なら例外。fetchedAtText と summarizedParagraphs を付ける。段落が0個(要約が空白と改行だけ)なら例外。理由: 空の要約を出すと、欠けたことに気づけないため。取得失敗と同じ表示になる
  isArticleDetail(item)       (item: unknown) -> item is ArticleDetail
                              5項目とも空でない文字列で、fetchedAt が日時として読めれば true
  isValidDateText(text)       (text: string) -> boolean
                              日時として読めれば true
  splitParagraphs(text)       (text: string) -> string[]
                              1つ以上続く改行(\n、\r\n)で分け、各段落の前後の空白を除き、空の段落は捨てる。改行が無ければ1要素の配列。空白だけなら空の配列
```

`unknown` を使う理由: API の応答は、実行するまで中身が分からないためです。`isArticle` と `parseArticles` で確かめてから `Article` として扱います。

## 5. TDDで進める順番

各関数を「テストを書く(失敗する)→最小の実装で通す→整える」の順で作ります(backend と同じ)。進め方は `5how-to-code.md` にあります(backend と frontend で共通)。順番は、依存の向きの逆(`lib` → `components` → `app`)にします。理由: 依存される側(`lib`)を先に作ると、後から作る部品のテストで、本物の `lib` の型と関数を使えるためです。進め方の一般的な説明は `5how-to-code.md` にあります。

テストの規則:
- 成功と失敗の両方を書く(CLAUDE.md)。
- 本物の backend は呼ばない。`fetch` は、偽物に差し替える。理由: backend が動いていなくてもテストでき、結果が毎回同じになるため。
- 表示部品のテストには、偽の `Article` と `ArticleDetail` を渡す。理由: 表示だけを確かめるため(依存ルールの3)。

順番:
| 順 | 対象 | 先に書くテスト(成功 / 失敗) |
|---|---|---|
| 1 | `lib`: `isValidDateText` | ISO 8601の日時は true / 日時でない文字列は false |
| 2 | `lib`: `formatFetchedAt`、`findNextArticle` | UTCの日時が、日本時間の「yyyy年M月d日 H:mm」になる(日付をまたぐ場合、月・日・時が1桁で0が付かない場合、分が1桁で0が付く場合を含む)/ 日時でなければ例外。findNextArticle は、途中の記事なら1つ後ろの記事 / 最後の記事、一致する id が無い、空の配列なら null |
| 3 | `lib`: `isArticle`、`parseArticles` | 4項目が揃えば `fetchedAtText` 付きの配列 / 項目が空、型が違う、配列でない、日時が読めないなら例外 |
| 4 | `lib`: `fetchArticles`、`getApiBaseUrl` | 200 で記事の配列 / 2xx 以外は例外。環境変数があればその値、無ければ既定値 |
| 5 | `lib`: `isArticleDetail`、`parseArticleDetail`、`splitParagraphs` | 5項目が揃えば `fetchedAtText` と `summarizedParagraphs` 付き。splitParagraphs は、改行(1つ・2つ以上・`\r\n`)で分かれ、前後の空白が除かれ、改行が無ければ1要素 / 項目が空、型が違う、日時が読めない、要約が空白と改行だけなら例外。splitParagraphs は、空白だけなら空の配列 |
| 6 | `lib`: `fetchArticleDetail` | 200 で記事1件 / 404 は null / 404 と 2xx 以外は例外。id は URL に入れる前にエンコードされる |
| 7 | `components`: `ArticleHeader`、`LinkButton`、`ArticleTitleLink`、`SourceLink`、`BackToTopLink`、`BackToSummaryLink`、`ArticleCard` | ArticleCard は、題名のリンク先が `/articles/{id}`、日時・要約が出て、ボタンが無い / 長い題名でも日時が出る。ArticleHeader は、文字でもリンクでも h2 の中に題名が出る。ArticleTitleLink は、移動中なら題名と「読み込み中…」の両方、そうでなければ題名だけ。LinkButton は、渡した href と文字のリンクを出し、ボタンの見た目のクラスが付く / href が空なら出さない(失敗側)。SourceLink は、行き先が `/articles/{id}/source` で、移動中(pending)なら「読み込み中…」、そうでなければ「元ソースを見る」。BackToTopLink は、「トップページに戻る」で、行き先が `/`。BackToSummaryLink は、「要約に戻る」で、行き先が `/articles/{id}`。SiteHeading は、見出し(h1)の中に「海外news要約byずんだ」のリンクがあり、行き先が `/`。StatusMessage は、渡した文と role が出る / role を渡さなければ role が付かない(0件を alert にしない) |
| 8 | `components`: `cachedArticles`(`getCachedArticles`、`getCachedArticleDetail`)、`ArticleListView`、`ArticleList` | cachedArticles は、`next/cache` の `cacheLife` を偽物に差し替えて試す。lib の結果をそのまま返し、引数(baseUrl、id)をそのまま lib に渡し、`cacheLife` を 60・600・86400秒で呼ぶ。getCachedArticleDetail は null もそのまま返す / lib が例外を投げたら、そのまま投げる。`"use cache"` が実際に効くかは、単体テストでは確かめられないので、本物の `next build` と `next start` で、2回目の取得が速いことを見る(理由:jsdom は Next.js のキャッシュを持たないため)。ArticleList は、記事が並ぶ / 0件で案内文(StatusMessage、role なし)。取得に失敗したらエラー文(StatusMessage、`role="alert"`)で、詳細は出ない |
| 9 | `components`: `ArticleSummaryView`、`ArticleSummaryLoader`、`getArticleSummaryTitle`、`ArticleSourceView`、`ArticleSourceLoader`、`getArticleSourceTitle` | 要約は、題名・日時・区切り線・要約の段落(段落の数だけ p)・「トップページに戻る」と「元ソースを見る」・次の記事(「次の記事」と、リンク先が `/articles/{次のid}` の題名と日時)が、この順で出る。nextArticle が null なら「次の記事」が出ない。loadNextArticle は、次の記事を返す / 一覧の取得に失敗したら null で、例外を投げない。一覧の取得に失敗しても、要約は出る。NextArticleView は、ラベル・題名のリンク・日時が出て、要約の1行は出ない。タブの題名は「記事名 - 海外news要約byずんだ」。元ソースは、題名・日時・区切り線・英語の本文(`lang="en"`)・「要約に戻る」が出る。タブの題名は「記事名(元ソース) - 海外news要約byずんだ」 / 両方とも null なら `notFound()` が呼ばれる、例外ならエラー文。タブの題名は、null なら「記事が見つかりません - 海外news要約byずんだ」、例外なら「海外news要約byずんだ」 |
| 10 | `app`: `Home`、`ArticleSummaryPage`、`ArticleSourcePage`、`ArticleNotFound` | 見出しと一覧(または要約、元ソース)が並ぶ。見出しの中のリンクの行き先が `/`(4画面とも)。`params` の id が渡る。`ArticleNotFound` に、案内文と「トップページに戻る」が出る。`generateMetadata` の title が、getArticleSummaryTitle(元ソースは getArticleSourceTitle)の結果になる / `Home` は取得中に「読み込み中」を出す。`ArticleSummaryPage` と `ArticleSourcePage` は Suspense で包まない。`ArticleNotFound` の案内文には、0件・エラーの見た目(StatusMessage。左に線を引いた、状態を知らせる文の部品)を付けない |
| 11 | 依存ルール | `lib` が React と Next.js を import していない / 表示専用の部品が `lib` の関数を import していない |
