import type { Article } from "@/lib/articles";
import styles from "./ArticleCard.module.css";

/**
 * 記事1件分の表示(題名と日本語要約)
 * @param props.article: 表示する記事
 * @return 記事カードの要素
 */
export function ArticleCard({ article }: { article: Article }) {
  return (
    <article className={styles.card}>
      <h2 className={styles.title}>{article.title}</h2>
      <p className={styles.body}>{article.summarizedBody}</p>
    </article>
  );
}
