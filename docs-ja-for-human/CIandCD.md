# CIandCD

このファイルに書いてあること: CI(自動テスト)と CD(自動デプロイ)の設計。CI は GitHub Actions のテストと検査、CD は Google Cloud(Cloud Run)への配置。CI の定義は `.github/workflows/ci.yml`、CD の定義は `.github/workflows/cd.yml`。ホスティングの決定は `3techstack.md` にある。

# CI

CI は、コードを変えるたびに、自動でテストや検査を動かす仕組みです。

自動テスト
| 種類 | 何をするか | 例 |
|---|---|---|
| 静的解析 | 動かさずに、書き間違いを探す | つづりを間違えた変数がある |
| 単体テスト | 部品1つを確かめる | 取得した記事を保存してよいか判断する関数が合っている |
| 結合テスト | 部品をつないで確かめる | 保存した記事を、DBから取り出せる |
| E2Eテスト | 利用者と同じように最初から最後まで操作する | 画面を開いて、要約の一覧が見える |

静的解析に使うツールの種類
| 種類 | 見つけるもの | このプロジェクトでの扱い |
|---|---|---|
| リンター | 使っていない変数、バグになりやすい書き方 | 使用中: Ruff(Python)、ESLint(Next.js) |
| 型チェック | 数値の場所に文字列を渡す、などの誤り | 使用中: mypy(backend)。frontend の tsc は今後の検討 |
| フォーマッター | 字下げや改行などの見た目の乱れ | 使用中: ruff format |
| セキュリティ解析 | 脆弱性になりうる書き方 | 使用中: CodeQL(Python・JavaScript/TypeScript)。依存ライブラリの脆弱性は audit ジョブで見る |

## 自動テストの設計
GitHub Actions で実行する。`3techstack.md` の構成(backend: Python+PostgreSQL、frontend: Next.js)が前提。定義は `.github/workflows/ci.yml`。

理由: リポジトリが GitHub にあり、追加のサービスが要らず、予算0円に合うため。

### 実行タイミング
- `develop` と `main` への push、およびそれらへの PR
- 月2回(1日と15日)の定期実行。このときは audit ジョブだけを動かす
- 理由(push・PR): `main` へ直接 push しない運用(`CLAUDE.md`)なので、マージ前に PR で検出する
- 理由(定期実行): コードを変えなくても、依存ライブラリに新しい脆弱性が公開されることがあるため。公開前の個人開発で緊急性が低いので、月2回に抑える。本番運用を始めたら、週次への短縮を検討する

### jobの分け方
失敗の原因(どの層か、テストか脆弱性か)がすぐ分かるように、job を分ける。

| job | 内容 | 失敗の意味 |
|---|---|---|
| backend | `ruff check`、`ruff format --check`、`mypy`、`pytest --cov`(PostgreSQL のサービスコンテナを使う。カバレッジが下限未満なら失敗) | 書き方・型・振る舞い・テスト不足 |
| frontend | `npm run lint`、`npm test`(Vitest)、`npm run build` | 書き方・振る舞い・ビルドの誤り |
| audit | `pip-audit`(backend)、`npm audit --audit-level=high`(frontend) | 依存ライブラリの既知の脆弱性 |
| codeql | CodeQL で、backend(Python)と frontend(JavaScript/TypeScript)のコードを解析する | 脆弱性になりうる書き方 |
| promote | develop で上の4つが全部成功したら、同じコミットを main へ fast-forward で進める | (成功時のみ動く) |

- backend、frontend、audit、codeql は並列で動かす(理由: 待ち時間を短くし、失敗の種類を分けるため)
- audit は、high 以上だけ失敗にする(理由: low・moderate まで止めると、修正版が無いもので CI が常に赤になり、形骸化するため)
- promote は develop への push のときだけ動かし、`--force` を付けない(理由: PR や定期実行から、書き込み権限のある job を動かさないため。main が develop の祖先でないときは、履歴を書き換えずに失敗させ、人が気づけるようにするため)
- 全 job が通らないとマージ不可にする(ブランチ保護)。これは GitHub 側の設定で、ワークフローには書かれていない

### テストの種類ごとの扱い
| 種類 | CIで実行 | 備考 |
|---|---|---|
| 静的解析 | する | backend・frontend の lint |
| 単体テスト | する | 外部サービス(Gemini API・外部サイト)は偽物に置き換えるので、ネットワーク不要 |
| 結合テスト | する | backend で、本物の PostgreSQL(テスト用 `news_test`)に接続する |
| E2E | しない | 範囲を絞るため |

### 安全のための設定
- 外部アクション(`uses:`)は、タグではなくコミットの SHA で固定する。理由: タグは作者が付け替えられ、乗っ取られると悪意のあるコードが CI で動くため。版の更新は `.github/dependabot.yml` の PR で行う
- 権限は最小(読み取りのみ)にし、書き込みが要る promote だけに `contents: write` を与える
- 各 job にタイムアウト(10分)を付ける。理由: ハングや暴走で、無料枠を使い切らないため
- 同じブランチで新しい実行が始まったら、古い実行を止める(`concurrency`)。理由: 無料枠の実行時間を節約するため
- CI のテスト用 DB は、パスワードなしの使い捨て DB にする。理由: 外部に公開されず、秘密情報を置かずに済むため。CI に必要な秘密情報は、GitHub Secrets に置き、ワークフローに直書きしない

### CLAUDE.md を元にしたチェック
結論: ツールの設定で表せる規約だけ自動化を検討する。設計の良し悪しは自動化せず、レビューで見る。
理由: 「1関数1目的」「God class禁止」は機械で判定できず、無理に作ると誤検出が増えるため。

Ruff の lint は、基本ルール(構文・未使用 import・import 順)に、引数の数(`PLR0913`)とマジックナンバー(`PLR2004`)を足した範囲に絞っている。理由: 既定の広いルールは、設計書の命名(`HTTPreq` など)や、「ログはその場に書く」という方針と衝突するため。設定は `backend/pyproject.toml`。

| 規約 | 自動化 | 方法(候補。導入時に動作を確認する) |
|---|---|---|
| 引数4つ以上の関数は禁止 | 済 | Ruff `PLR0913`、`lint.pylint.max-args = 3` |
| 数値は定数に | 済 | Ruff `PLR2004`(マジックナンバー)。テストの HTTP ステータスは `fastapi.status` の定数を使う |
| 関数にコメント(docstring) | 検討 | Ruff `D103` など(有無のみ。中身の形式は見ない) |
| 依存ルール(`api` → `services` → `domain` ← `infra`) | 済 | `test/domain/dependency_rule_test.py` が import を調べる |
| 関数・変数名に日本語を使わない | しない | レビュー |
| 1関数1目的、1クラス1目的 | しない | レビュー |
| ログ・エラー処理を専用関数にしない | しない | レビュー |
| 新規コードにテストがある | 済 | カバレッジの下限で間接的に検出(下記) |

### カバレッジの下限
- backend: 80%(暫定)。`pytest --cov` を backend job で実行し、下限は `pyproject.toml` の `fail_under` に置く。測るのは製品コードだけで、テストファイルは数えない
- 理由: 全コードにテストを書く方針なので、下限を置くと書き忘れを検出できる。100%にしない理由は、起動用のコードなど、テストの価値が低い部分があるため
- 実測(DBのテストを除く): 84%。CI では DB のテストも動くので、これより高くなる。安定したら引き上げを検討する
- frontend: 下限なし。実測してから決める

# CD

CD は、検査を通ったコードを、自動で本番へ配置する仕組みです。

結論: `.github/workflows/cd.yml` は、CI が成功すると自動で動く(`workflow_run`)。手動実行(`workflow_dispatch`)も残している。
理由: 検査を通ったコードを、手作業なしで配置するため。手動は、失敗時の再実行用。
注意: Google Cloud 側の準備(「未決」)が済むまでは、自動で動いても失敗する。

## 目的
CI で検査済みのコードを、手作業なしで本番へ配置する。

## 内容(`cd.yml` に実装済み。Google Cloud 側の準備が済むまで、成功した実行はない)
1. Google Cloud へ認証する(Workload Identity 連携。鍵を GitHub に置かない)
2. backend のコンテナイメージを作り、Artifact Registry(イメージの保管場所)へ送る
3. Cloud Run サービス(API)、Cloud Run サービス(frontend)、Cloud Run Jobs(毎朝8時の処理)を `gcloud` で更新する。frontend も同じ流れでイメージを作って送る
4. Cloud Scheduler が、毎朝8時に Cloud Run Jobs を起動する(時刻は設定。ハードコード禁止)

## 方針
- 配置先は Cloud Run(`3techstack.md`)
- 同時実行は禁止(`concurrency`)(理由: 配置が重なると、版が競合するため)
- 認証は Workload Identity 連携(理由: 長く使える秘密鍵を持たず、漏れても被害が出にくいため)
- 設定値(プロジェクト ID、リージョンなど)は `production` 環境の変数に置く(理由: 環境ごとに変わるため)

## 実行方法
- 自動: `develop` へ push し、CI が全部成功すると動く。
- 手動(再実行用): GitHub の Actions タブで「CD (Cloud Run)」を選び、「Run workflow」を押す。
理由: 失敗したときに、コードを変えずにやり直せるようにするため。

## 安全のための設定
- 外部アクション(`uses:`)はコミットの SHA で固定する(理由: CI と同じ。タグの付け替えによる乗っ取りを防ぐため)
- 権限は `contents: read` と `id-token: write`(理由: Workload Identity 連携でトークンを取るために、後者が要るため)
- DB 接続先(Cloud SQL)と API キーは Secret Manager に置き、Cloud Run から参照する(理由: イメージやリポジトリに秘密情報を入れないため)

## トリガー(決定)
結論: push の後に動かす。ただし「CI が成功し、`promote` が main を進めた後」に限る。
理由: 検査を通ったコードだけを配置するため。push の直後に動かすと、CI が失敗したコードも配置してしまう。

- 方法: `on: workflow_run`(対象は CI。`completed` かつ `conclusion == success`、ブランチは `develop`)
- `on: push`(main)にしない理由: `promote` は `GITHUB_TOKEN` で main へ push する。この push は、他のワークフローを起動しない(GitHub の仕様)ため、CD が動かない
- `cd.yml` は `workflow_run` に切り替え済み。配置する版は、CI が検査したコミット(`workflow_run.head_sha`)(理由: `github.sha` は main の最新になり、検査した版とずれることがあるため)
- 配置するのは、CI が成功し、`develop` への push で動いた実行だけ(理由: PR や定期実行、失敗した実行を配置しないため)

## 未決
- Google Cloud 側の準備: プロジェクト、Artifact Registry、Workload Identity 連携、Cloud Scheduler
- GitHub 側の設定: `production` 環境の変数 `GCP_PROJECT_ID`、`GCP_WORKLOAD_IDENTITY_PROVIDER`、`GCP_SERVICE_ACCOUNT`、`CLOUDSQL_INSTANCE`、`SCHEDULE_CRON`
- Secret Manager に `DATABASE_URL` と `GEMINI_API_KEY` を登録する(名前は `cd.yml` と合わせる)
- Cloud Scheduler の登録(毎朝8時、タイムゾーンは Asia/Tokyo、対象は `news-fetch-job`)。CD では作らない(理由: 一度作れば変わらず、配置のたびに作り直す必要がないため)
- Cloud SQL の設定: インスタンスの大きさ、リージョン、接続方法(Cloud Run から Cloud SQL コネクタ経由)。無料枠がないので、費用の見積りが要る
- frontend 用の Dockerfile を本番向けにする(Next.js の standalone 出力など)。`API_BASE_URL` に、本番の backend の URL を設定する
