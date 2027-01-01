import type { Article } from "@/lib/articles";
import { ArticleHeader } from "./ArticleHeader";
import { ArticleTitleLink } from "./ArticleTitleLink";
import styles from "./NextArticle.module.css";

// 次の記事の上に付けるラベル
export const NEXT_ARTICLE_LABEL = "次の記事";

/**
 * 要約のページの下の、次の記事の表示(区切り線、ラベル、題名のリンクと日時)。取得はしない
 * @param props.article: 次の記事
 * @return 次の記事の要素
 */
export function NextArticleView({ article }: { article: Article }) {
  // 一覧のカードと同じ題名のリンクと日時を使い、要約の1行は出さない(6screen-design.md の3章)
  return (
    <div className={styles.next}>
      <hr />
      <p className={styles.label}>{NEXT_ARTICLE_LABEL}</p>
      <ArticleHeader
        title={<ArticleTitleLink id={article.id} title={article.title} />}
        fetchedAt={article.fetchedAt}
        fetchedAtText={article.fetchedAtText}
      />
    </div>
  );
}
