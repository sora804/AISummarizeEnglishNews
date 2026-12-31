"use client";

import Link, { useLinkStatus } from "next/link";
import styles from "./LinkButton.module.css";

/**
 * リンクの文字。移動している間は「読み込み中…」にする(useLinkStatus は Link の中でしか使えない)
 * @return リンクの文字
 */
function SourceLinkText() {
  // 移動中かどうかで、文字を切り替える
  const { pending } = useLinkStatus();
  return pending ? "読み込み中…" : "元ソースを見る";
}

/**
 * 「元ソースを見る」のリンク。移動している間は「読み込み中…」を出す
 * @param props.id: 記事のid
 * @return リンクの要素
 */
export function SourceLink({ id }: { id: string }) {
  // id に記号が混ざっても別のURLにならないよう、エンコードしてから入れる
  return (
    <Link href={`/articles/${encodeURIComponent(id)}`} className={`${styles.button} ${styles.small}`}>
      <SourceLinkText />
    </Link>
  );
}
