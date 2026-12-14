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
id(unique, not null), title(not null), fetchedBody(not null), summarizedBody(空OK), 公開日時, 取得日時, 要約日時
カラムは1つしか入れない制約に

## Get
APIでGETが来たら、Articleテーブルのid,title,summarizedBodyをDBから取得
新しいのから20件
↓

3つの項目が空でないことをチェック、もし空ならlogにエラーであることを書く。API側にはエラーと伝える
↓
APIに3つの項目のセットが渡される
↓
成功ならAPIからfrontendに3つの情報を渡す

## 非同期処理
8:00になりました！
↓
    |-------------------|
      ここでScrapy
    |-------------------|
    
8:00になったら起動する関数が起動（8:00はハードコード禁止）
fetchSiteテーブルの行を1個ずつ取り出して、
  テスト用： コンテナ向けcronの supercronic
  本番：   cron
  テスト用と本番用に関数分ける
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

### 懸念事項
今回はなしで：要約がいまいちでやり直したいとき
OK？：scraping失敗した時
OK：AIかえたいとき

## ログイン、認証認可のフロー
やらない
あとで変更してみて自分の設計の良くないところを炙り出す

## Dockerとかコンテナとか
Dockerfile
compose.yaml
.dockerignore
コンテナはpython, nextjs, postgreSQL用にそれぞれに用意する
起動を一本化したいから3つとも用意

## CI
今のまま
## テスト設計、戦略？？
知らねえよ

# API設計
getメソッドは必要
putとかは不要かな
summarizeとかは作らない



# githubに上げるの禁止のもの
.env
APIキー
# ハードコード禁止なもの
時刻、APIキー
