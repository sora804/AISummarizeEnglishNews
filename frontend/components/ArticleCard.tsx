import type { Article } from "@/lib/articles";
import { ArticleHeader } from "./ArticleHeader";
import { ArticleTitleLink } from "./ArticleTitleLink";
import styles from "./ArticleCard.module.css";

/**
 * 記事1件分の表示(要約のページへの題名のリンクと取得日時、日本語要約)
 * @param props.article: 表示する記事
 * @return 記事カードの要素
 */
export function ArticleCard({ article }: { article: Article }) {
  // 題名のリンクと日時、要約の順に並べる(ボタンは置かない)
  return (
    <article className={styles.card}>
      <ArticleHeader
        title={<ArticleTitleLink id={article.id} title={article.title} />}
        fetchedAt={article.fetchedAt}
        fetchedAtText={article.fetchedAtText}
      />
      <p className={styles.body}>{article.summarizedBody}</p>
    </article>
  );
}
