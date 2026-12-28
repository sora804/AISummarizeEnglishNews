# 言語&フレームワーク
## frontend
react
情報量
nextjs
ルーティングやらせたい
言語は TypeScript
テストは Vitest と Testing Library、リンターは ESLint
スタイルは CSS Modules（コンポーネントごとの `*.module.css`）と、全体共通の `app/globals.css`
実装済み（画面の設計は `6screen-design.md`）
## backend
python
ライブラリが豊富で開発スピードが速い
案件数
fastapi
管理画面不要（djangoと比較）
型ヒント、APIをこいつにやらせたい、標準搭載が多い（flaskと比較）
## DB
postgreSQL

# 外部APIやライブラリらへん
## 外部スケジューラ（非同期）
テスト用： コンテナ向けcronの supercronic
本番：   Cloud Scheduler が Cloud Run Jobs を起動する（理由: Cloud Run は常駐プロセスを持たず、サーバー内の cron が使えないため）
現状：どちらも未導入。run_scheduler.py を手動で実行している


## scraping
Scrapyに決定
重複除外、再試行とかが標準であるから

下は選択肢
1. HTML解析
2. 内部JSON
3. ブラウザ　遅いのは問題ないが、クラウド高くなるからナシ
4. Scrapy（1サイト）
5＋1. 差分取得

## AI連携
geminiAPIを使い、こいつにアクセス
ライブラリは公式のgoogle-genaiを使用

## ホスティング
Google Cloud の Cloud Run に決定
理由: 使った分だけの課金で、予算0円に合いやすいため。
- backend の API: Cloud Run サービス
- 毎朝8時の取得・要約: Cloud Run Jobs（`run_scheduler.py` を実行）を、Cloud Scheduler が起動する
- DB(PostgreSQL): Cloud SQL に決定。理由: 同じ Google Cloud 内で、Cloud Run から安全に接続できるため。注意: 無料枠がなく、常時費用がかかる（予算0円の方針とは合わない。最小構成にして、費用を見て見直す）
- frontend(Next.js): Cloud Run サービス。API とは別のサービスにする（理由: 変更とスケールを分けるため）
- ローカル開発の db コンテナは、そのまま使う（Cloud SQL は本番のみ）
- リージョン: ベルギー(`europe-west1`)に決定。全サービス(Cloud Run、Cloud SQL、Artifact Registry、Cloud Scheduler)で揃える。注意: 日本から遠く、通信が少し遅くなる（読むだけのアプリなので許容）
- 詳細は `CIandCD.md` の CD
