import { Suspense } from "react";
import { ArticleList } from "@/components/ArticleList";
import { SITE_TITLE } from "@/components/siteTitle";
import styles from "./page.module.css";

/**
 * トップページ。見出しを先に出し、記事一覧は取得でき次第表示する
 * @return ページの要素
 */
export default function Home() {
  // なぜSuspense: 一覧はリクエスト時に取得するため、取得を待たず枠だけ先に返すため
  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>{SITE_TITLE}</h1>
      <Suspense fallback={<p>読み込み中…</p>}>
        <ArticleList />
      </Suspense>
    </main>
  );
}
