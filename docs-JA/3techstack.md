# 言語&フレームワーク
## frontend
react
情報量
nextjs
ルーティングやらせたい

frontendはこれから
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
本番：   cron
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
