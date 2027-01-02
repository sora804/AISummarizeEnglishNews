import { notFound } from "next/navigation";
import { findNextArticle, getApiBaseUrl } from "@/lib/articles";
import type { Article, ArticleDetail } from "@/lib/articles";
import { ERROR_MESSAGE } from "./ArticleList";
import { ArticleHeader } from "./ArticleHeader";
import { NOT_FOUND_TITLE } from "./ArticleSourceLoader";
import { BackToTopLink } from "./BackToTopLink";
import { getCachedArticleDetail, getCachedArticles } from "./cachedArticles";
import { NextArticleView } from "./NextArticle";
import { SITE_TITLE } from "./siteTitle";
import { SourceLink } from "./SourceLink";
import { StatusMessage } from "./StatusMessage";
import styles from "./ArticleSummaryLoader.module.css";

/**
 * 要約1件の表示(題名・取得日時・区切り線・段落に分けた要約・左に「トップページに戻る」、右に「元ソースを見る」・次の記事)。取得はしない
 * @param props.detail: 表示する記事1件
 * @param props.nextArticle: 次の記事。無ければ null
 * @return 要約の要素
 */
export function ArticleSummaryView({ detail, nextArticle }: { detail: ArticleDetail; nextArticle: Article | null }) {
  // 段落は lib が分けたものを1つずつ p で出す。戻る操作を左、先へ進む操作を右に置く
  return (
    <section>
      <div className={styles.card}>
        <ArticleHeader title={detail.title} fetchedAt={detail.fetchedAt} fetchedAtText={detail.fetchedAtText} />
        <hr />
        <div className={styles.body}>
          {detail.summarizedParagraphs.map((paragraph, index) => (
            <p key={index}>{paragraph}</p>
          ))}
        </div>
      </div>
      <div className={styles.actions}>
        <BackToTopLink />
        <SourceLink id={detail.id} />
      </div>
      {nextArticle && <NextArticleView article={nextArticle} />}
    </section>
  );
}

/**
 * lib から記事1件と次の記事を取り、ArticleSummaryView に渡す(サーバーコンポーネント)
 * @param props.id: 記事のid
 * @return 要約の要素。見つからなければ notFound()、失敗すればエラー文
 */
export async function ArticleSummaryLoader({ id }: { id: string }) {
  // 取得: 次の記事も同時に取り始める(順に待つと表示が遅くなるため)。次の記事の失敗は loadNextArticle が null にする
  const nextArticlePromise = loadNextArticle(id);

  // 取得: 失敗は詳細を画面に出さず、ログに残して固定文を返す
  let detail: ArticleDetail | null;
  try {
    detail = await getCachedArticleDetail(getApiBaseUrl(), id);
  } catch (error) {
    console.error("要約の取得に失敗しました", error);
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

  // 表示: 取得できた要約と、次の記事(無ければ null)を出す
  const nextArticle = await nextArticlePromise;
  return <ArticleSummaryView detail={detail} nextArticle={nextArticle} />;
}

/**
 * lib から記事1件を取り、要約のページのタブの題名を作る
 * @param id: 記事のid
 * @return 「記事名 - 海外news要約byずんだ」。見つからない・失敗のときは決まった題名
 */
export async function getArticleSummaryTitle(id: string): Promise<string> {
  // 取得: 失敗してもページ全体をエラーにしないよう、ログに残してサイト名だけ返す
  let detail: ArticleDetail | null;
  try {
    detail = await getCachedArticleDetail(getApiBaseUrl(), id);
  } catch (error) {
    console.error("タブの題名用の要約の取得に失敗しました", error);
    return SITE_TITLE;
  }

  // 題名: 見つからなければ案内の題名、あれば記事名を前に付ける
  if (detail === null) return NOT_FOUND_TITLE;
  return `${detail.title} - ${SITE_TITLE}`;
}

/**
 * lib から記事一覧を取り、今の記事の次の記事を返す
 * @param id: 今の記事のid
 * @return 次の記事。無い、または取得に失敗したら null
 */
export async function loadNextArticle(id: string): Promise<Article | null> {
  // 取得: 次の記事は補足なので、失敗しても要約のページを壊さないよう、ログに残して null を返す
  try {
    return findNextArticle(await getCachedArticles(getApiBaseUrl()), id);
  } catch (error) {
    console.error("次の記事の一覧の取得に失敗しました", error);
    return null;
  }
}
