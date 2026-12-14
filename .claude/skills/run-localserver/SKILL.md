---
name: run-localserver
description: ローカル開発用に、バックエンド(FastAPI)とフロントエンド(Next.js)の2つのサーバーを起動する手順。サーバーの起動、ローカルでの動作確認を頼まれたときに使う。
disable-model-invocation: false
---

# ローカルサーバーの起動

結論: ターミナルを2つ開き、片方でバックエンド、もう片方でフロントエンドを起動して、ブラウザで http://localhost:3000 を開く。コマンドはPowerShell用。

## 構成

```
ブラウザ ──▶ Next.js（:3000、画面を担当） ──/api/* を転送──▶ FastAPI（:8000、処理とDBを担当）
```

- 2つ起動する理由: 画面と処理が別々のプログラムのため。ポートは、同じPC内でサーバーを区別する番号。
- 転送する理由: `frontend/next.config.ts` の `rewrites`（リクエストを別の宛先へ回す機能）を使うと、ブラウザからは接続先が1つに見える。そのため、CORSの設定が要らない。

## 手順

### 0. 準備（初回と、依存パッケージが変わったときだけ）

```powershell
cd C:\Users\sorat\project\AISermerizeEnglishNews\frontend
npm install
```

- 理由: `package.json` に書かれた依存パッケージが無いと起動できないため。
- バックエンドは不要。`uv run` が、必要な部品を自動でそろえるため。
- `backend/.env` が無ければ、`backend/.env.example` をコピーして作り、下の「環境変数」を設定する。理由: `.env` はGitに入れないので、取得した直後は存在しないため。
- PostgreSQLが起動していて、データベース `news` があること。無ければ `createdb -h localhost -U postgres news` で作る。理由: アプリはテーブルは作るが、データベースは作らないため。

### 1. ターミナル①: バックエンド（ポート8000）

```powershell
cd C:\Users\sorat\project\AISermerizeEnglishNews\backend
uv run uvicorn app.main:app --reload --env-file .env
```

| 部分 | 意味と理由 |
| --- | --- |
| `cd ...\backend` | `app` と `.env` は `backend` にあるので、必ず `backend` で起動する |
| `uv run` | このプロジェクト用のPython環境で実行する |
| `uvicorn` | FastAPIを動かすWebサーバー |
| `app.main:app` | `app/main.py` の `app` を起動する指定 |
| `--reload` | コードを保存すると自動で再起動する |
| `--env-file .env` | `backend/.env` の環境変数を読み込む。指定しないと読まれない |

### 2. ターミナル②: フロントエンド（ポート3000）

```powershell
cd C:\Users\sorat\project\AISermerizeEnglishNews\frontend
npm run dev
```

- `npm run dev` は、`package.json` の `dev`（`next dev`）を実行する。
- バックエンドを先に起動する理由: 画面を開いた直後の通信が失敗しにくくなるため。

### 3. 確認

http://localhost:3000 を開き、画面が表示されることを確かめる。APIの一覧は http://localhost:8000/docs で見られる。

### 4. 停止

それぞれのターミナルで `Ctrl + C` を押す。

## 環境変数

ローカルでは `backend/.env` に書く（理由: 起動のたびに入力しなくて済むため）。秘密情報は `.env` にだけ書き、Gitに入れない。

| 変数 | 設定する理由 |
| --- | --- |
| `NEWS_DATABASE_URL=postgresql://postgres:<パスワード>@localhost:5432/news` | PostgreSQLの接続先を指定するため。パスワードは秘密情報 |
| `GEMINI_API_KEY` | 要約でGemini APIを呼ぶため。秘密情報 |

- `.env` を書き換えたら、バックエンドを止めて起動し直す。理由: `.env` は起動時に読み込むため。
- 同じ名前の `$env:` がターミナルに残っていると、`.env` よりそちらが優先される。

## Claudeが起動する場合

- 2つのコマンドは、それぞれ別のツール呼び出しで `run_in_background` を使う。理由: サーバーは自分では終了しないため、通常の実行だと次の作業に進めない。
- バックエンドは `--env-file .env` を付けて起動する。`.env` が無ければ手順0で作る。既にある `.env` は上書きしない。理由: 利用者が入れた値が消えるため。
- 起動後、出力を確認し、http://localhost:8000/docs と http://localhost:3000 が応答することを確かめてから報告する。理由: コマンドを実行しただけでは、起動に成功したか分からないため。

## うまく動かないとき

| 症状 | 対処 |
| --- | --- |
| 画面で通信エラーが出る | バックエンドが動いているか確認する。http://localhost:8000/docs が開けば起動している |
| バックエンドが `connection failed` で起動しない | PostgreSQLが起動しているか、`NEWS_DATABASE_URL` のパスワードとデータベース名が正しいか確認する |
| ポートが使用中と出る | 以前起動したサーバーが残っていないか確認する。Next.jsは別の番号で起動することがあるので、表示されたURLを開く |
