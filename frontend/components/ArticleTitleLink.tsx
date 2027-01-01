"use client";

import Link, { useLinkStatus } from "next/link";
import styles from "./ArticleTitleLink.module.css";

/**
 * 移動している間だけ、題名の後ろに出す「読み込み中…」(useLinkStatus は Link の中でしか使えない)
 * @return 移動中なら「読み込み中…」の要素、そうでなければ null
 */
function PendingHint() {
  // 移動中かどうかで、出すか出さないかを切り替える
  const { pending } = useLinkStatus();
  if (!pending) return null;
  return <span className={styles.pending}>読み込み中…</span>;
}

/**
 * 一覧の題名の、要約のページへのリンク。移動している間は、題名の後ろに「読み込み中…」を出す
 * @param props.id: 記事のid
 * @param props.title: 題名
 * @return リンクの要素
 */
export function ArticleTitleLink({ id, title }: { id: string; title: string }) {
  // 題名は消さない(どの記事を押したか分かるようにするため)。id はエンコードしてから入れる
  return (
    <Link href={`/articles/${encodeURIComponent(id)}`} className={styles.link}>
      {title}
      <PendingHint />
    </Link>
  );
}
