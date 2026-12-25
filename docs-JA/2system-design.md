# ドメインは何か
記事を集める
記事を要約する

読者に届ける
利用者を管理する

# 全体構成図とデータの流れ
## テーブル
fetchSiteテーブル
id(unique, not null), url()

Articleテーブル
id(unique, not null), title(not null), fetchedBody(not null), summarizedBody(空OK), 取得日時, 要約日時
公開日時は持たない（理由：一覧は取得日時の新しい順で足りるため）
id・title・fetchedBody は、空文字も入れられない制約にしている

## Get
APIでGETが来たら、Articleテーブルのid,title,summarizedBodyをDBから取得
新しいのから20件
↓

id と title が空でないことをチェック、もし空ならlogにエラーであることを書く。API側にはエラーと伝える（理由：DBが壊れている異常だから）
summarizedBody は空(null)でもよい（理由：要約待ち・要約失敗の記事も、一覧に残すため。下の「要約に失敗したとき」）
↓
APIに3つの項目のセットが渡される
↓
成功ならAPIからfrontendに3つの情報を渡す

### API起動時のテーブル作成
API(uvicorn)の起動時に、テーブルを無ければ作る（`CreateTable`）。run_scheduler.py の実行時にも、今まで通り作る。何度呼んでも壊れない
理由：DBが新しいまま API だけが先に起動すると、テーブルが無く、GET /articles が常に 500 になるため（Docker で初回起動したときに起きた）。run_scheduler.py を先に手動で実行する手順を、読者が知らなくて済むようにする
API起動時にDBへ接続できない、またはテーブルを作れなければ、例外のまま起動を止める（理由：壊れた状態で受付を始めず、原因をlogに残すため）

### frontendの役割
要約を読者に見せることだけを担当する（理由：取得・要約はbackendの責務で、分けると変更が互いに響かないため）
APIから受け取るのは id, title, summarizedBody の3つだけ。summarizedBody が null の記事は、「要約中」と表示する（理由：要約待ち・要約失敗の記事で、一覧全体をエラーにしないため）
APIがエラーを返したら、画面にエラーであることを表示する（理由：空の画面だと、読者が原因を判断できないため）

## 非同期処理
8:00になりました！
↓
    |-------------------|
      ここでScrapy
    |-------------------|
    
8:00になったら起動する関数が起動（8:00はハードコード禁止）
fetchSiteテーブルの行を1個ずつ取り出して、
  テスト用： コンテナ向けcronの supercronic
  本番：   Cloud Scheduler が Cloud Run Jobs を起動し、Jobs が run_scheduler.py を実行する（3techstack.md）
  関数は分けない。時刻はcron側（環境変数 SCHEDULE_CRON）で決め、cron から run_scheduler.py を呼ぶ（理由：時刻の違いは設定で表せるため）
  現状：backend のコンテナは API(uvicorn)だけを起動し、cron は未導入。取得と要約は、手動で run_scheduler.py を実行したときだけ動く
  現状：fetchSiteテーブルにURLを入れる方法は未定。手でINSERTする必要がある
↓
fetchSiteテーブルにあるSiteを順番に取ってくる
Scrapyで

エラーならlogに残して、終わる。ハンドラーに戻して次のURLを取る
既にあるものを呼ばない仕組み？？
更新時間？
↓
既に登録されているArticleテーブルのidとかぶりがあればlogに記録し終了。ハンドラーに戻して次のURL取る
idにした理由：title,fetchedBodyは変わる可能性ありのため識別不可
↓
    |-------------------|
      ここから自前コード
    |-------------------|

DBにid, title, fetchedBodyを保存
ここでも、DBに重複がないかidでチェックを初めにする。重複有なら終了。ハンドラーに戻す。
↓
    |-------------------|
      　　　　　要約  
    |-------------------|
↓
summarizeしますよーの関数起動
↓
Articleテーブルからtitle、bodyを持ってくる
何個まで行ける？多ければ分ける？？
もしsummarizeが空でないなら
そのitemは飛ばして、エラー次のitemを要約で処理。
（要約が失敗したときの動きは、下の「要約に失敗したとき」）
todos：正規化らへんはDB設計読んでから
↓
    |-------------------|
      　　GeminiAPI部分  
    |-------------------|
geminiのAPIにデータ入れる
!!この処理は他の関数の中に書くこと禁止。変更容易性から
↓
もし要約が重複ならどうする？
許して正規化？
↓
DBのArticleテーブルに保存

### 要約に失敗したとき（backend）
結論: 失敗した記事は、要約を空(null)のまま残し、1件ずつ log に記録して、次の記事へ進む。全体は止めない。次回の実行（翌朝8:00）で、自動的にやり直す。
理由: 1件の失敗で、他の記事の要約まで止めないため。

失敗する原因（すべて `summarizeArticle` で捕まえる）:
| 原因 | どこで起きるか | 例 |
|---|---|---|
| Gemini API の通信エラー | `summarizeText`（`infra/connectAI.py`） | 通信断、制限超過、APIキーの誤り |
| 応答に本文がない | 同上 | 安全性の判定で遮断された |
| 応答の形が違う | `parseSummaryResponse` | JSONでない、題名や要約の項目がない |
| 入力が空 | `summarizeText` | 題名か本文が空。APIを呼ぶ前に ValueError にする（理由：費用を無駄にしないため） |
| DBへの保存の失敗 | `saveSummarizedItem` | 接続エラー、id の行がない |

失敗したときの流れ:
1. `summarizeArticle` が、どの原因でも例外を捕まえ、`logging.exception` で記録する（記事の id を含める）。
2. その記事は何も保存しない。`summarized_body` は null のまま、`title` は英語のままになる。
3. `summarizeHandler` は、次の記事の要約に進む。外には例外を出さない。
4. 翌朝8:00の実行で、`summarizeHandler` が全記事の id を調べ、`summarizeRule` が「要約済みでない」記事を再び要約の対象にする。やり直しのための仕組みは、新たには要らない。

読者への見え方（B案）:
- 要約が空の記事も、`GET /articles` に含める。frontend は、`summarizedBody` が null の記事を「要約中」と表示する。
- 一覧全体はエラーにしない。エラー（500）にするのは、id か title が空のとき（DBの異常）だけ。

未決（理由：決めるには、運用の様子を見る必要があるため）:
- 再試行の上限がない。要約が毎回失敗する記事（安全性で遮断されるなど）は、毎朝 Gemini を呼び続ける。失敗回数を数える列を足して、上限を置くか決める。
- 失敗の通知がない。log を見ない限り、失敗に気づけない。
- 「要約中」のまま長く残る記事を、一覧から隠すか決める。

### 懸念事項
今回はなしで：要約がいまいちでやり直したいとき
OK？：scraping失敗した時
OK：AIかえたいとき

## ログイン、認証認可のフロー
やらない
あとで変更してみて自分の設計の良くないところを炙り出す

## Dockerとかコンテナとか
Dockerfile
docker-compose.yml
.dockerignore
コンテナはpython, nextjs, postgreSQL用にそれぞれに用意する
起動を一本化したいから3つとも用意

## CI・CD
CI(自動テスト)と CD(自動デプロイ)は `CIandCD.md` に移した。理由: 全体設計から、運用の話を分けるため。


# API設計
getメソッドは必要
putとかは不要かな
summarizeとかは作らない
frontendが呼ぶのはGETだけ（理由：読むだけのアプリで、更新はbackendの定時処理だけが行うため）

### 記事一覧API（backendとfrontendの約束。どちらかを変えるときは、ここも直す）
| 項目 | 内容 |
|---|---|
| リクエスト | `GET /articles`（引数なし） |
| 成功（200） | `[{ "id": 文字列, "title": 文字列, "summarizedBody": 文字列 または null }, ...]` 新しい順に最大20件。0件なら空の配列。`summarizedBody` が null の記事は、要約待ちか要約失敗。そのとき `title` は英語のまま |
| 失敗（500） | `id` か `title` が空だったとき（DBの異常）。`{ "detail": "internal error" }`。内部の詳細は返さない（理由：読者に内部の事情を見せないため。詳細はbackendのlogに残す） |
| 接続先 | 環境変数 `API_BASE_URL`。未設定ならローカル開発用の `http://localhost:8000`。Docker では `http://backend:8000` |

frontendの受け取り方：
- 200 以外は、エラーとして扱い、画面には固定のエラー文を出す
- `id` と `title` が空の記事が1件でもあれば、全体をエラーとして扱う（理由：DBの異常は、気づけるようにするため）
- `summarizedBody` が null の記事は、エラーにせず「要約中」と表示する（理由：要約待ち・要約失敗は、正常な状態のため）



# githubに上げるの禁止のもの
.env
APIキー
# ハードコード禁止なもの
時刻、APIキー
frontendからbackendのAPIのURL（理由：環境ごとに変わるため）
