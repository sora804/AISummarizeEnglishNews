import type { Metadata } from "next";
import { ArticleSourceLoader, getArticleSourceTitle } from "@/components/ArticleSourceLoader";
import { SITE_TITLE } from "@/components/siteTitle";
import styles from "../../page.module.css";

// Suspense なしで取得を待つことを許す(付けないと、Cache Components のビルドの検査で止まるため)
export const instant = false;

/**
 * 元ソースのページ。見出しを出し、ArticleSourceLoader を並べる(Suspense は使わない)
 * @param props.params: URLの id
 * @return ページの要素
 */
export default async function ArticleSourcePage({ params }: { params: Promise<{ id: string }> }) {
  // なぜ Suspense なし: 読み込み中は、一覧の「元ソースを見る」ボタンに出すため
  const { id } = await params;
  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>{SITE_TITLE}</h1>
      <ArticleSourceLoader id={id} />
    </main>
  );
}

/**
 * ブラウザのタブの題名を「記事名 - 海外ニュース要約」にする(Next.js が呼ぶ)
 * @param props.params: URLの id
 * @return ページのメタデータ
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  // 題名の文字列は components が作る(app は lib を呼ばないため)
  const { id } = await params;
  return { title: await getArticleSourceTitle(id) };
}
