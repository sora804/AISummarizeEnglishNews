import { connection } from "next/server";
import { getApiBaseUrl } from "@/lib/articles";
import type { Article } from "@/lib/articles";
import { ArticleCard } from "./ArticleCard";
import { getCachedArticles } from "./cachedArticles";
import { StatusMessage } from "./StatusMessage";
import styles from "./ArticleList.module.css";

export const EMPTY_MESSAGE = "まだ記事がありません。毎朝8時に更新されます。";
export const ERROR_MESSAGE = "記事を取得できませんでした。時間をおいて再読み込みしてください。";

/**
 * 記事の配列を一覧にして表示する(取得は行わない)
 * @param props.articles: 表示する記事の配列
 * @return 一覧の要素。0件なら案内文
 */
export function ArticleListView({ articles }: { articles: Article[] }) {
  // 0件: 異常ではないので、alert にせず案内文を出す
  if (articles.length === 0) return <StatusMessage>{EMPTY_MESSAGE}</StatusMessage>;

  // 一覧: 記事をカードにして縦に並べる
  return (
    <div className={styles.list}>
      {articles.map((article) => (
        <ArticleCard key={article.id} article={article} />
      ))}
    </div>
  );
}

/**
 * バックエンドから記事を取得して一覧を表示する(サーバーコンポーネント)
 * @return 一覧の要素。取得失敗時はエラー文(内部の詳細は出さない)
 */
export async function ArticleList() {
  // 待機: ビルド時の事前描画では取得せず、リクエストごとに取得するため
  await connection();

  // 取得: 失敗は詳細を画面に出さず、ログに残して固定文を返す
  let articles: Article[];
  try {
    articles = await getCachedArticles(getApiBaseUrl());
  } catch (error) {
    console.error("記事一覧の取得に失敗しました", error);
    return <StatusMessage role="alert">{ERROR_MESSAGE}</StatusMessage>;
  }

  // 表示: 取得できた記事を一覧にする
  return <ArticleListView articles={articles} />;
}
