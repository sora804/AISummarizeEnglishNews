import styles from "./ArticleHeader.module.css";

/**
 * 題名と取得日時の1行(整形はしない。ArticleCard と ArticleSourceView で共通に使う)
 * @param props.title: 題名
 * @param props.fetchedAt: APIが返したISO 8601の日時(time タグの datetime に使う)
 * @param props.fetchedAtText: lib が整形した表示用の日時
 * @return 題名と取得日時の要素
 */
export function ArticleHeader({
  title,
  fetchedAt,
  fetchedAtText,
}: {
  title: string;
  fetchedAt: string;
  fetchedAtText: string;
}) {
  // 整形はせず、time タグの datetime には元の日時、表示には整形済みの日時を使う
  return (
    <div className={styles.header}>
      <h2 className={styles.title}>{title}</h2>
      <time className={styles.time} dateTime={fetchedAt}>
        取得 {fetchedAtText}
      </time>
    </div>
  );
}
