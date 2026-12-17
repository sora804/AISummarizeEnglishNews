# PostgreSQL用。なぜ18: CI(.github/workflows/ci.yml)と同じ版にして、動きを揃えるため。
FROM postgres:18

# なぜinitに置く: 初回起動(データが空のとき)だけ、テスト用DB news_test を作るため。
COPY init/ /docker-entrypoint-initdb.d/
