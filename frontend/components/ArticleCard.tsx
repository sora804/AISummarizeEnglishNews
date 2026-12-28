import type { Article } from "@/lib/articles";
import { ArticleHeader } from "./ArticleHeader";
import { SourceLink } from "./SourceLink";
import styles from "./ArticleCard.module.css";

/**
 * 記事1件分の表示(題名と取得日時、日本語要約、元ソースへのリンク)
 * @param props.article: 表示する記事
 * @return 記事カードの要素
 */
export function ArticleCard({ article }: { article: Article }) {
  // 題名と日時、要約、元ソースへのリンクの順に並べる
  return (
    <article className={styles.card}>
      <ArticleHeader title={article.title} fetchedAt={article.fetchedAt} fetchedAtText={article.fetchedAtText} />
      <p className={styles.body}>{article.summarizedBody}</p>
      <div className={styles.actions}>
        <SourceLink id={article.id} />
      </div>
    </article>
  );
}
