# Google Cloud 初期設定の手順書

このファイルに書いてあること: Cloud Run で毎朝8時の取得・要約を動かすための、Google Cloud 側の準備手順。人が1回だけ行う作業。設計は `docs-JA/CIandCD.md` と `docs-JA/3techstack.md`、配置の定義は `.github/workflows/cd.yml`。用語は、最初に出てきた場所で説明している。

結論: 準備が終わるまで、`cd.yml` は失敗する。手順の順番は、1 → 2 → 3 → 4 → 5 → 6 → 7 → 8。
理由: 後の手順が、前の手順で作るもの(プロジェクト、DB、秘密情報など)を使うため。

全体の流れ: プログラムを入れた「箱」(コンテナイメージ)を、置き場(Artifact Registry)に送る。Cloud Run がその箱を動かす。動かす時刻は、時計の役目をする Cloud Scheduler が決める。

## 使う記号と決め事
- `<...>` は、自分の値に置き換える。値はこのファイルに書かない。理由: プロジェクト ID やパスワードを、Git に入れないため。
- 「リージョン」(サービスを置く地域)は `europe-west1`(ベルギー。`3techstack.md` の決定)にする。全サービスで揃える。理由: 地域がばらばらだと、通信が遅くなり、通信費も増えるため。
- コマンドは、Cloud Shell(ブラウザで開ける、`gcloud` が入った端末。自分のパソコンに何も入れなくてよい)か、`gcloud` を入れたターミナルで実行する。`gcloud` は、Google Cloud を文字のコマンドで操作する道具。

```bash
# 以降のコマンドで使う変数(自分の値にする)。$PROJECT_ID のように $ を付けると、入れた値が使われる
PROJECT_ID=<プロジェクトID>
REGION=europe-west1
```

### コンソールの基本(どの手順でも使う)
コンソールは https://console.cloud.google.com/ 。
- 画面の一番上にある検索ボックスに、サービス名(例: `Cloud Run`)を入れると、その画面へ移動できる。メニューを探すより早い。
- 画面の左上(Google Cloud のロゴの隣)に、いま選んでいるプロジェクトの名前が出ている。ここをクリックすると、プロジェクトを切り替えられる。別のプロジェクトを見ていると、「作ったのに無い」と見える。この名前が、自分のプロジェクトか、最初に確認する。
- 画面の右上にある、`>_` のアイコンが、Cloud Shell。
- 画面の表示は、Google の更新で変わることがある。見つからないときは、検索ボックスを使う。

## 1. プロジェクトを作り、課金とAPIを有効にする
- 目的: 以降のサービスを置く入れ物を作る。
- 「プロジェクト」は、Google Cloud の中の、作業と課金の単位。部屋のようなもの。コンソール(ブラウザの管理画面)で、新しく作る。
- 「課金アカウント」は、料金の支払い先(クレジットカードなど)。プロジェクトに結びつける。理由: 結びつけないと、Cloud SQL などが作れないため。
- 「API を有効にする」は、使うサービスの機能を、プロジェクトでオンにすること。初期状態はオフなので、使うものをまとめてオンにする。

```bash
gcloud config set project $PROJECT_ID
gcloud services enable run.googleapis.com sqladmin.googleapis.com \
  artifactregistry.googleapis.com cloudscheduler.googleapis.com \
  secretmanager.googleapis.com iamcredentials.googleapis.com
```

コンソールで見る場所:
- プロジェクトの作成: 左上のプロジェクト名 → 「新しいプロジェクト」。作ったあと、同じ場所で、そのプロジェクトを選ぶ。
- 課金: 検索ボックスに「お支払い」(英語表示では `Billing`)。「プロジェクトにリンクされている請求先アカウント」に、課金アカウントが出ていれば、結びついている。
- 有効にした API: 左のメニューの「API とサービス」→「有効な API とサービス」。6つ(Cloud Run、Cloud SQL Admin、Artifact Registry、Cloud Scheduler、Secret Manager、IAM Service Account Credentials)が並べば成功。

## 2. Artifact Registry(イメージの置き場)を作る
- 目的: `cd.yml` が送る backend・frontend のイメージを保管する。
- 「コンテナイメージ」は、プログラムと、動かすのに必要なものを1つにまとめた「箱」。Docker で作る。backend と frontend で、1つずつ作る。「Artifact Registry」は、その箱の置き場。
- 名前は `news-images`(`cd.yml` の `REPOSITORY` と同じにする)。

```bash
gcloud artifacts repositories create news-images \
  --repository-format=docker --location=$REGION
```

コンソールで見る場所: 検索ボックスに「Artifact Registry」。一覧に `news-images` があり、場所が `europe-west1` になっていれば成功。中を開くと、`cd.yml` が送ったイメージ(`backend`、`frontend`)が見える(CD が動いたあと)。

## 3. Cloud SQL(PostgreSQL)を作る
- 目的: 本番の DB。
- 「Cloud SQL」は、Google が管理してくれる PostgreSQL。バックアップや故障対応を、自分でしなくてよい。
- 「インスタンス」は、動いている1台分のデータベース。ここでは `news-db`。
- 「tier(ティア)」は、インスタンスの大きさ。小さいほど安い。`db-f1-micro` は最小級。
- 注意: 無料枠が無く、常時費用がかかる。最小の構成にして、費用を見て見直す(`3techstack.md`)。

```bash
gcloud sql instances create news-db --database-version=POSTGRES_16 \
  --region=$REGION --tier=db-f1-micro
gcloud sql databases create news --instance=news-db
gcloud sql users create <DBユーザー名> --instance=news-db --password=<パスワード>
```

- 「接続名」(`プロジェクト:リージョン:インスタンス名` の形)を控える。Cloud Run から Cloud SQL へ繋ぐときに使う名前。`gcloud sql instances describe news-db --format='value(connectionName)'` で分かる。これが `CLOUDSQL_INSTANCE`(手順 7)になる。

コンソールで見る場所: 検索ボックスに「SQL」。
- インスタンス `news-db` の状態が緑のチェック(実行中)になっていれば成功。
- 接続名は、`news-db` をクリックした「概要」画面の、「このインスタンスに接続」の欄にある「接続名」。コピーできる。
- データベース `news` は、左のメニューの「データベース」。ユーザーは「ユーザー」。
- 費用が気になるときは、概要画面の「構成」(マシンの種類)を見る。

## 4. Secret Manager に秘密情報を登録する
- 目的: DB の接続先と API キーを、イメージやリポジトリに入れない。
- 「Secret Manager」は、パスワードや API キーを安全にしまっておく金庫。Cloud Run が、起動するときに、ここから値を読む。
- 名前は `DATABASE_URL` と `GEMINI_API_KEY`(`cd.yml` と同じにする)。
- `DATABASE_URL` の `host=/cloudsql/<接続名>` は、「Unix ソケット」で繋ぐ指定。Unix ソケットは、同じ機械の中で、ネットワークを使わずに繋ぐ方法。DB をインターネットに公開せずに、Cloud Run から繋げる。

```bash
# <接続名> は手順 3 で控えた値
printf '%s' 'postgresql://<DBユーザー名>:<パスワード>@/news?host=/cloudsql/<接続名>' \
  | gcloud secrets create DATABASE_URL --data-file=-
printf '%s' '<Geminiのキー>' | gcloud secrets create GEMINI_API_KEY --data-file=-
```

- `printf '%s' '値' | ...` は、値を画面に出さず、そのまま次のコマンドへ渡す書き方。`--data-file=-` の `-` は「前のコマンドから受け取る」の意味。
- 値をシェルの履歴に残したくない場合は、コンソールから登録してもよい。

コンソールで見る場所: 検索ボックスに「Secret Manager」。
- 一覧に `DATABASE_URL` と `GEMINI_API_KEY` があれば成功。値を見たいときは、名前をクリック → 「バージョン」 → 値の右の「…」 → 「シークレットの値を表示」。
- コンソールから登録する場合は、画面上の「シークレットを作成」を押し、名前と値を入れる。

## 5. サービスアカウントと権限を作る
- 目的: 役割ごとに、必要な権限だけを持つアカウントを分ける。
- 「サービスアカウント」は、人ではなく、プログラム用のアカウント。
- 「IAM」は、「誰が、何をしてよいか」を決める仕組み。「ロール」は、権限のまとめ(例: `roles/run.admin` は Cloud Run の管理権限)。サービスアカウントに、ロールを付ける。
- 「最小権限」は、仕事に必要な権限だけを与える考え方。理由: 鍵が漏れたときの被害を小さくするため。

| アカウント | 使う人 | 必要な権限 |
|---|---|---|
| `news-runtime` | Cloud Run(API・frontend・Jobs)が実行時に使う | Cloud SQL クライアント、Secret Manager のアクセサ |
| `news-deployer` | GitHub Actions(`cd.yml`)が配置に使う | Cloud Run 管理者、Artifact Registry 書き込み、サービスアカウントユーザー |
| `news-scheduler` | Cloud Scheduler が Jobs を起動するときに使う | Cloud Run のジョブ起動(`roles/run.invoker`、対象は `news-fetch-job`) |

```bash
for sa in news-runtime news-deployer news-scheduler; do
  gcloud iam service-accounts create $sa
done
SA_DOMAIN=$PROJECT_ID.iam.gserviceaccount.com

gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member=serviceAccount:news-runtime@$SA_DOMAIN --role=roles/cloudsql.client
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member=serviceAccount:news-runtime@$SA_DOMAIN --role=roles/secretmanager.secretAccessor
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member=serviceAccount:news-deployer@$SA_DOMAIN --role=roles/run.admin
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member=serviceAccount:news-deployer@$SA_DOMAIN --role=roles/artifactregistry.writer
gcloud projects add-iam-policy-binding $PROJECT_ID \
  --member=serviceAccount:news-deployer@$SA_DOMAIN --role=roles/iam.serviceAccountUser
```

- `news-scheduler` の権限は、手順 8 で Jobs ができたあとに付ける(対象のリソースが、まだ無いため)。
- `cd.yml` の `gcloud run deploy` が `news-runtime` で動くように、必要なら `--service-account` を `cd.yml` に足す(未決。いまの `cd.yml` は、既定のアカウントを使う)。

コンソールで見る場所: 左のメニューの「IAM と管理」。
- 「サービス アカウント」: `news-runtime`、`news-deployer`、`news-scheduler` の3つが並べば成功。メールアドレスの形(`名前@プロジェクトID.iam.gserviceaccount.com`)が、`GCP_SERVICE_ACCOUNT` などに使う値。
- 「IAM」: 権限の一覧。「プリンシパル」の列で、`news-runtime@...` などを探すと、右の「ロール」の列に付けた権限が出る。

## 6. Workload Identity 連携を作る
- 目的: GitHub Actions が、鍵(JSON ファイル)なしで Google Cloud に入れるようにする。理由: 長く使える秘密鍵を持たないため。
- 「Workload Identity 連携」は、GitHub のような外部の仕組みに、鍵なしで、一時的に Google Cloud へ入る許可を出す方法。
- 仕組みは、GitHub が「私はこのリポジトリです」と、証明書つきで名乗る(「OIDC」という標準の仕組み)。Google Cloud が、その名乗りを確かめて、一時的な入場券を出す。
- 「プール」と「プロバイダ」は、その名乗りを受け付ける窓口の入れ物と、窓口そのもの。

```bash
gcloud iam workload-identity-pools create github-pool --location=global
gcloud iam workload-identity-pools providers create-oidc github-provider \
  --location=global --workload-identity-pool=github-pool \
  --issuer-uri=https://token.actions.githubusercontent.com \
  --attribute-mapping=google.subject=assertion.sub,attribute.repository=assertion.repository \
  --attribute-condition="assertion.repository=='<GitHubユーザー名>/<リポジトリ名>'"

# このリポジトリからだけ、news-deployer になれるようにする
gcloud iam service-accounts add-iam-policy-binding \
  news-deployer@$SA_DOMAIN \
  --role=roles/iam.workloadIdentityUser \
  --member="principalSet://iam.googleapis.com/projects/<プロジェクト番号>/locations/global/workloadIdentityPools/github-pool/attribute.repository/<GitHubユーザー名>/<リポジトリ名>"
```

- `attribute-condition` は、連携を許す相手の条件。ここでリポジトリを限定する。理由: 他人のリポジトリから、自分のプロジェクトに入られないようにするため。
- プロバイダの完全な名前を控える。`gcloud iam workload-identity-pools providers describe github-provider --location=global --workload-identity-pool=github-pool --format='value(name)'` で分かる。これが `GCP_WORKLOAD_IDENTITY_PROVIDER`(手順 7)になる。

コンソールで見る場所: 左のメニューの「IAM と管理」→「Workload Identity 連携」。
- プール `github-pool` の中に、プロバイダ `github-provider` があれば成功。
- プロバイダの完全な名前は、プロバイダを開いた画面の上の方に表示される(`projects/.../providers/github-provider` の形)。
- 「プロジェクト番号」は、プロジェクト ID とは別の数字。コンソールのホーム(ダッシュボード)の「プロジェクト情報」に出ている。

## 7. GitHub の `production` 環境に変数を登録する
- 場所: リポジトリの Settings → Environments → `production` → Variables。
- 「GitHub Actions」は、GitHub 上で、自動でコマンドを動かす仕組み。CI(自動テスト)と CD(自動で本番へ配置すること)に使っている。定義ファイルは `.github/workflows/` の中(`ci.yml`、`cd.yml`)。
- 「環境(Environment)」は、本番や開発など、設定を分ける単位。ここでは `production`。「変数(Variables)」は、その環境の設定値で、秘密でない値を入れる。秘密の値は、手順 4 の Secret Manager にある。

| 変数 | 値 |
|---|---|
| `GCP_PROJECT_ID` | プロジェクト ID |
| `GCP_WORKLOAD_IDENTITY_PROVIDER` | 手順 6 で控えた、プロバイダの完全な名前 |
| `GCP_SERVICE_ACCOUNT` | `news-deployer@<プロジェクトID>.iam.gserviceaccount.com` |
| `CLOUDSQL_INSTANCE` | 手順 3 で控えた接続名 |
| `SCHEDULE_CRON` | 例: `0 8 * * *`(下で説明する、時刻の書き方) |

見る場所(GitHub。Google Cloud ではない): リポジトリのページ → 上のタブの「Settings」 → 左の「Environments」 → `production`(無ければ「New environment」で作る) → 下の方の「Environment variables」。

## 8. CD を手動で1回動かし、Cloud Scheduler を登録する

### 8-1. CD を手動で動かす
1. GitHub の Actions タブで「CD (Cloud Run)」を選び、「Run workflow」を押す。成功すると、Cloud Run のサービス2つと、Jobs `news-fetch-job` ができる。失敗したら、ログを読み、手順 1〜7 のどこが足りないかを直す。
2. 「Cloud Run サービス」は、リクエストが来たら動き、来なければ止まる形(Web 用)。backend の API と frontend がこれ。「Cloud Run Jobs」は、動いて、処理が終わったら止まる形(バッチ用)。毎朝の取得・要約がこれ。「バッチ」は、決まった時刻にまとめて処理する方式のこと。

コンソールで見る場所: 検索ボックスに「Cloud Run」。
- 上のタブの「サービス」に、`news-backend` と `news-frontend`。緑のチェックなら動いている。名前をクリックすると、URL(画面の上の方)と、「ログ」のタブが見える。エラーの原因は、ここのログに出る。
- 上のタブの「ジョブ」に、`news-fetch-job`。クリックすると、「実行」のタブに、動いた履歴(成功・失敗、時刻)が出る。実行を1つ選ぶと、その回のログが読める。

### 8-2. Jobs を手動で1回動かして確かめる
```bash
gcloud run jobs execute news-fetch-job --region=$REGION --wait
```
`--wait` は、処理が終わるまで待つ指定。

コンソールで見る場所: Cloud Run → 「ジョブ」 → `news-fetch-job` → 「実行」のタブ。いま動かした回が、成功(緑)か失敗(赤)かが分かる。失敗したときは、その回を開き、「ログ」を読む。

### 8-3. Scheduler が Jobs を起動できるように権限を付ける
```bash
gcloud run jobs add-iam-policy-binding news-fetch-job --region=$REGION \
  --member=serviceAccount:news-scheduler@$SA_DOMAIN --role=roles/run.invoker
```

### 8-4. Cloud Scheduler を登録する
- 「Cloud Scheduler」は、決めた時刻に、HTTP のリクエストを送る仕組み。ここでは、毎朝8時に Jobs の起動を頼む。
- 時刻は「cron 式」で書く。空白で区切った5つの数字で、「分 時 日 月 曜日」の順。`*` は「すべて」の意味。`0 8 * * *` は、毎日8時0分。
- 「タイムゾーン」は、時刻の基準になる地域。`Asia/Tokyo` は日本時間。指定しないと UTC(世界標準時)になり、日本の朝8時にならない。
- CD では作らない。理由: 一度作れば変わらず、配置のたびに作り直す必要がないため(`CIandCD.md`)。

```bash
gcloud scheduler jobs create http news-fetch-trigger \
  --location=$REGION --schedule="0 8 * * *" --time-zone="Asia/Tokyo" \
  --uri="https://$REGION-run.googleapis.com/apis/run.googleapis.com/v1/namespaces/$PROJECT_ID/jobs/news-fetch-job:run" \
  --http-method=POST \
  --oauth-service-account-email=news-scheduler@$SA_DOMAIN
```

コンソールで見る場所: 検索ボックスに「Cloud Scheduler」。
- 一覧に `news-fetch-trigger` があり、「頻度」が `0 8 * * *`、「タイムゾーン」が `Asia/Tokyo` になっていれば成功。
- 「最後の実行の結果」の列が「成功」なら、Jobs の起動に成功している。「失敗」なら、権限(手順 8-3)を疑う。
- 行の右の「…」に、「強制実行」(いますぐ動かす)と「一時停止」がある。コマンドの代わりに使える。

すぐに動作を確かめたいときは、`gcloud scheduler jobs run news-fetch-trigger --location=$REGION` で、今すぐ起動する。

## 9. 確認
- Cloud Run の frontend の URL(`gcloud run services describe news-frontend --region=$REGION --format='value(status.url)'`)を開き、画面が出る。
- 取得先 URL(`fetch_site` テーブル)が空だと、記事は集まらない。登録手段は未実装(`docs-JA/仕様漏れ.md` の #2)。
- 自動実行に切り替えるのは、ここまで成功してから。`cd.yml` の `on:` を `workflow_run` に変える(`CIandCD.md` の「トリガー(決定)」)。

## 後片付け(使わないとき)
- Cloud SQL は、止めても費用が残るため、使わないなら削除する(`gcloud sql instances delete news-db`)。削除するとデータは戻らない。
- Cloud Scheduler を止めるだけなら、`gcloud scheduler jobs pause news-fetch-trigger --location=$REGION`。

## 未確認の点
- 上のコマンドは、実行して確かめていない。権限名やオプションは、最新の公式ドキュメントと照らして、実行時に確認する。
- DB のパスワードを含む `DATABASE_URL` の形式が、`infra/db.py` の接続(psycopg)で通るかは、実際に Jobs を動かして確かめる。
