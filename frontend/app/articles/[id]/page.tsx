import type { Metadata } from "next";
import { ArticleSummaryLoader, getArticleSummaryTitle } from "@/components/ArticleSummaryLoader";
import { SiteHeading } from "@/components/SiteHeading";
import styles from "../../page.module.css";

// Suspense なしで取得を待つことを許す(付けないと、Cache Components のビルドの検査で止まるため)
export const instant = false;

/**
 * 要約のページ。見出しを出し、ArticleSummaryLoader を並べる(Suspense は使わない)
 * @param props.params: URLの id
 * @return ページの要素
 */
export default async function ArticleSummaryPage({ params }: { params: Promise<{ id: string }> }) {
  // なぜ Suspense なし: 読み込み中は、一覧の題名のリンクに出すため
  const { id } = await params;
  return (
    <main className={styles.main}>
      <SiteHeading />
      <ArticleSummaryLoader id={id} />
    </main>
  );
}

/**
 * ブラウザのタブの題名を「記事名 - 海外news要約byずんだ」にする(Next.js が呼ぶ)
 * @param props.params: URLの id
 * @return ページのメタデータ
 */
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  // 題名の文字列は components が作る(app は lib を呼ばないため)
  const { id } = await params;
  return { title: await getArticleSummaryTitle(id) };
}
