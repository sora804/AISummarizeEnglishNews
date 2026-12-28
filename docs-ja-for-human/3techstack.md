# 技術スタック

この文書は、使う言語、ライブラリ、外部サービスと、それを選んだ理由を説明します。

## 言語とフレームワーク

### frontend(画面)

**React** と **Next.js** を使います。React は、利用者が多く、困ったときの情報が多いので選びました。Next.js は、画面の切り替え(ルーティング)を任せたいので選びました。

言語は TypeScript です。テストは Vitest と Testing Library、リンター(書き方の誤りを探すツール)は ESLint を使います。スタイルは、コンポーネントごとの CSS Modules(`*.module.css`)と、全体共通の `app/globals.css` です。実装は済んでいます(画面の設計は `6screen-design.md`)。

### backend(サーバー側)

**Python** と **FastAPI** を使います。Python は、ライブラリが豊富で開発が速く、求人も多い言語だからです。

Web フレームワークは、Django と Flask と比べて、FastAPI に決めました。Django は管理画面が付いていますが、このアプリでは要りません。Flask と比べると、FastAPI は型ヒントを活かせて、API に必要な機能が標準で多く入っています。API の部分を、フレームワークに任せたいので選びました。

### データベース

**PostgreSQL** を使います。

## 外部のサービスとライブラリ

### 定期実行

決まった時刻にプログラムを動かします。テストでは、コンテナの中で使いやすい cron である supercronic を使います。本番では、Cloud Scheduler が Cloud Run Jobs を起動します。理由: Cloud Run は常駐プロセスを持たず、サーバー内の cron が使えないためです。現状は、どちらも導入していません。`run_scheduler.py` を手動で実行しています。

### スクレイピング(Web ページから記事を取得する)

**Scrapy** に決めました。同じものを二重に取得しない仕組みや、失敗したときの再試行が、最初から用意されているからです。

次の5つの方法を比べました。

1. HTML を解析する
2. サイトが内部で使っている JSON を使う
3. ブラウザを動かして取得する。遅くても問題はないが、クラウドの費用が高くなるため、採用しない
4. Scrapy を使う(1サイトずつ取得する)
5. 前回との差分だけ取得する(Scrapy と組み合わせる案)

### AI との連携

**Gemini API**(Google の AI)を使い、公式のライブラリ `google-genai` から呼び出します。AI を後から替えられるように、AI を呼ぶ部分は、他の処理から切り離して作ります(`4detail-design.md`)。

### ホスティング(動かす場所)

**Google Cloud の Cloud Run** に決めました。理由: 使った分だけの課金で、予算0円に合いやすいためです。

- backend の API: Cloud Run サービス
- 毎朝8時の取得・要約: Cloud Run Jobs(`run_scheduler.py` を実行)を、Cloud Scheduler が起動する
- DB(PostgreSQL): Cloud SQL に決めました。理由: 同じ Google Cloud 内で、Cloud Run から安全に接続できるためです。注意: 無料枠がなく、常時費用がかかります(予算0円の方針とは合いません)。最小構成にして、費用を見て見直します。
- frontend(Next.js): Cloud Run サービス。API とは別のサービスにする。理由: 変更とスケールを分けるため。
- ローカル開発の db コンテナは、そのまま使う(Cloud SQL は本番のみ)。
- リージョン: ベルギー(`europe-west1`)に決めました。全サービス(Cloud Run、Cloud SQL、Artifact Registry、Cloud Scheduler)で揃えます。注意: 日本から遠く、通信が少し遅くなります(読むだけのアプリなので許容します)。
- 詳細は `CIandCD.md` の CD にあります。

## 現在の状況

Python、FastAPI、PostgreSQL、Scrapy、Gemini API、Next.js は、使っています。frontend は、記事の一覧を表示する画面を作成済みです。supercronic と cron による自動実行は、まだ Docker の構成に入れていません。
