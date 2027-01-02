import { notFound } from "next/navigation";
import { getApiBaseUrl } from "@/lib/articles";
import type { ArticleDetail } from "@/lib/articles";
import { ERROR_MESSAGE } from "./ArticleList";
import { ArticleHeader } from "./ArticleHeader";
import { BackToSummaryLink } from "./BackToSummaryLink";
import { BackToTopLink } from "./BackToTopLink";
import { getCachedArticleDetail } from "./cachedArticles";
import { SITE_TITLE } from "./siteTitle";
import { StatusMessage } from "./StatusMessage";
import styles from "./ArticleSourceLoader.module.css";

// 記事が見つからないときのタブの題名
export const NOT_FOUND_TITLE = `記事が見つかりません - ${SITE_TITLE}`;

/**
 * 元ソース1件の表示(題名・取得日時・区切り線・英語の本文・「要約に戻る」)。取得はしない
 * @param props.detail: 表示する記事1件
 * @return 元ソースの要素
 */
export function ArticleSourceView({ detail }: { detail: ArticleDetail }) {
  // 英語の本文には lang="en" を付ける(読み上げソフトが英語として読むため)
  return (
    <section>
      <p className={styles.label}>元ソース</p>
      <div className={styles.card}>
        <ArticleHeader title={detail.title} fetchedAt={detail.fetchedAt} fetchedAtText={detail.fetchedAtText} />
        <hr />
        <p lang="en" className={styles.body}>
          {detail.fetchedBody}
        </p>
      </div>
      <div className={styles.actions}>
        <BackToSummaryLink id={detail.id} />
      </div>
    </section>
  );
}

/**
 * lib から記事1件を取り、ArticleSourceView に渡す(サーバーコンポーネント)
 * @param props.id: 記事のid
 * @return 元ソースの要素。見つからなければ notFound()(見つからないときの画面)、失敗すればエラー文
 */
export async function ArticleSourceLoader({ id }: { id: string }) {
  // 取得: 失敗は詳細を画面に出さず、ログに残して固定文を返す
  let detail: ArticleDetail | null;
  try {
    detail = await getCachedArticleDetail(getApiBaseUrl(), id);
  } catch (error) {
    console.error("元ソースの取得に失敗しました", error);
    return (
      <section>
        <StatusMessage role="alert">{ERROR_MESSAGE}</StatusMessage>
        <div className={styles.actions}>
          <BackToTopLink />
        </div>
      </section>
    );
  }

  // 見つからない: try の外で呼ぶ(notFound() が投げる特別な例外を、上の catch で潰さないため)
  if (detail === null) notFound();

  // 表示: 取得できた元ソースを出す
  return <ArticleSourceView detail={detail} />;
}

/**
 * lib から記事1件を取り、元ソースのページのタブの題名を作る
 * @param id: 記事のid
 * @return 「記事名(元ソース) - 海外news要約byずんだ」。見つからない・失敗のときは決まった題名
 */
export async function getArticleSourceTitle(id: string): Promise<string> {
  // 取得: 失敗してもページ全体をエラーにしないよう、ログに残してサイト名だけ返す
  let detail: ArticleDetail | null;
  try {
    detail = await getCachedArticleDetail(getApiBaseUrl(), id);
  } catch (error) {
    console.error("タブの題名用の元ソースの取得に失敗しました", error);
    return SITE_TITLE;
  }

  // 題名: 見つからなければ案内の題名、あれば記事名と「(元ソース)」を前に付ける
  if (detail === null) return NOT_FOUND_TITLE;
  return `${detail.title}(元ソース) - ${SITE_TITLE}`;
}
