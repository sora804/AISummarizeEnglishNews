import { cacheLife } from "next/cache";
import { fetchArticleDetail, fetchArticles } from "@/lib/articles";
import type { Article, ArticleDetail } from "@/lib/articles";

// ためる時間(秒)。理由: 記事は毎朝8時に1回しか変わらず、10分古くても読者に害が少ないため(2system-design.md)
export const CACHE_STALE_SECONDS = 60;
export const CACHE_REVALIDATE_SECONDS = 600;
export const CACHE_EXPIRE_SECONDS = 86400;

// cacheLife に渡す設定。理由: 2つの関数で同じ値を使い、書き換えを1か所にするため
const CACHE_LIFE = {
  stale: CACHE_STALE_SECONDS,
  revalidate: CACHE_REVALIDATE_SECONDS,
  expire: CACHE_EXPIRE_SECONDS,
};

/**
 * 記事一覧を、サーバー側にためる付きで取得する(失敗の例外はためず、そのまま投げる)
 * @param baseUrl: バックエンドの接続先URL(キャッシュのキーに入る)
 * @return 記事の配列
 */
export async function getCachedArticles(baseUrl: string): Promise<Article[]> {
  "use cache";

  // 設定: ためる時間を決める
  cacheLife(CACHE_LIFE);

  // 取得: 通信と検証は lib に任せる
  return fetchArticles(baseUrl);
}

/**
 * 記事1件を、サーバー側にためる付きで取得する(失敗の例外はためず、そのまま投げる。404 の null はためる)
 * @param baseUrl: バックエンドの接続先URL(キャッシュのキーに入る)
 * @param id: 記事のid(キャッシュのキーに入る)
 * @return 記事1件。404 なら null
 */
export async function getCachedArticleDetail(baseUrl: string, id: string): Promise<ArticleDetail | null> {
  "use cache";

  // 設定: ためる時間を決める
  cacheLife(CACHE_LIFE);

  // 取得: 通信と検証は lib に任せる
  return fetchArticleDetail(baseUrl, id);
}
