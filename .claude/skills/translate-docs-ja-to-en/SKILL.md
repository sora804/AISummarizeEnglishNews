---
name: translate-docs-ja-to-en
description: docs-ja-for-human を、非ネイティブでも読める簡単な英語に訳して docs-EN に反映する。「docs を英訳して」「docs-EN を更新して」と頼まれたときに使う。
disable-model-invocation: false
---

# docs-ja-for-human から docs-EN への英訳

結論: `docs-JA` が正で、`docs-ja-for-human` はそれを初見の人向けに書き直した日本語版、`docs-EN` はその英訳。`docs-EN` は、メモ調の直訳ではなく、他の人が読める簡単な英語で書く。理由: `docs-EN` は、海外の読者や、日本語が読めない人が、初めてこのプロジェクトを読むためのものだから。

訳す元は `docs-ja-for-human`。理由: メモ調の `docs-JA` から直接訳すと、「？？」や書きかけの文が英語に残り、読めないため。

## 手順

1. `docs-JA` と `docs-ja-for-human` を比べ、`docs-JA` の方が新しいファイルが無いか調べる(Git の履歴か更新日時で見る)。あれば、英訳せずに止まり、先に `write-docs-ja-for-human` を実行するよう報告する。理由: 古い日本語版を訳すと、`docs-EN` が `docs-JA` とずれるため。
2. `docs-ja-for-human` と `docs-EN` のファイル一覧を比べ、`docs-EN` に無いファイルと、`docs-ja-for-human` が新しいファイルを調べる。
3. 対象のファイルだけを、`docs-ja-for-human` から英訳して、`docs-EN` に同じ名前で書く。
4. 変更がなかったファイルは、書き換えない。理由: 差分を最小にして、履歴を読みやすくするため。
5. 何を更新したかを報告する。

## 英語の書き方

- 非ネイティブでも分かる簡単な英語にする。短い文にし、むずかしい単語や慣用句は避ける。
- 結論を先に書く。各ファイルの冒頭の「このファイルに書いてあること」も訳す。
- 理由は残す。`Reason:` で始める。
- 略語や内部用語は、初出で一言説明する(日本語版の説明を、そのまま訳す)。
- 見出しの構成、表、図(mermaid)は、`docs-ja-for-human` と同じにする。理由: 日本語版と見比べやすくするため。
- 「未決定」「今後の課題」などの整理は、意味を変えずに訳す。内容を足したり削ったりしない。
- `0overview.md` も同じ方針で訳す。

## 注意

- コード、ファイル名、定数名、固有名詞(Scrapy、FastAPI など)は訳さない。
- `docs-JA` と `docs-ja-for-human` は編集しない。理由: 正の側を、翻訳作業で変えないため。
- コミットと push はしない。それは `push-develop` の役割。
