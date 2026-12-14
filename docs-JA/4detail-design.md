# scraping by AI案
Spider（1サイト分の取得）
fetchSite.url を受け取り、記事の title、fetchedBody、公開日時を抜き出します。
サイト数が増えても使えるよう、URLは Spider の引数で渡します。Spider 自体にURLを固定で書くのは避けます。
Item（取得データの型）
id、title、fetchedBody、公開日時 を持たせます。
設計書では、title と body は後から変わるため、id で識別します。id には記事URLなどの不変な値を使う想定です。
Pipeline（保存前の処理）
先に id の重複を Article テーブルで確認します。重複なら log に残して保存しません。
問題なければ DB に id、title、fetchedBody を保存します。
設計書の「重複したら終了」を実現する場所です。
Settings（設定）
RETRY_TIMES で再試行回数、DOWNLOAD_DELAY で取得間隔を決めます。
数値は定数や設定ファイルに置きます。CLAUDE.md の「数値は定数に」に沿います。
取得先の負荷を抑えるため ROBOTSTXT_OBEY = True にします。
8:00の起動側
FastAPI から呼ぶ場合は、CrawlerProcess を同じプロセスで動かさず、別プロセスで実行するのが無難です。
理由は、Scrapy が内部で Twisted の reactor を使っていて、再起動できないためです。
