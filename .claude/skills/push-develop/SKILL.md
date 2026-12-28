---
name: push-develop
description: 変更をコミットして、今のブランチからGitHubのdevelopへpushする。
disable-model-invocation: false
---

# developへのpush

## 手順
1. `git status` で対象を確認する。APIキーや `.env` などの秘密情報があれば、中止して報告する。
2. ドキュメント(`docs-*/`、`*.md`)、README(`README.md`)、テストコード(`test/`)が、`.dockerignore` で除外されていることを確認する。対象は、リポジトリの一番上・`backend/`・`frontend/` の3つの `.dockerignore`。漏れがあれば、中止して報告する(理由：実行に要らないものをイメージに入れず、小さくし、漏れる範囲を減らすため)。
3. `git add .` をリポジトリの一番上のフォルダで実行する。
4. `git commit -m "どう変更したか"` を実行する。メッセージは実際の変更内容に置き換える。
5. `git push origin HEAD:develop` を実行する。

## 注意
- mainに直push禁止
- pushが拒否された場合は、理由を報告して止まる。
- 強制push(`--force`)はしない。
- 秘密情報はコミットもpushも禁止
