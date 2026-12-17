// 記事一覧APIの1件分。設計書 2system-design.md の「id, title, summarizedBody」の3項目
export type Article = {
  id: string;
  title: string;
  summarizedBody: string;
};

// 接続先の既定値(ローカル開発用)。Docker では環境変数 API_BASE_URL で上書きする
export const DEFAULT_API_BASE_URL = "http://localhost:8000";

// 一覧取得のパス
export const ARTICLES_PATH = "/articles";

/**
 * バックエンドAPIの接続先URLを返す
 * @return 環境変数 API_BASE_URL。未設定なら既定値
 */
export function getApiBaseUrl(): string {
  return process.env.API_BASE_URL || DEFAULT_API_BASE_URL;
}

/**
 * 1件分のデータが、3項目とも空でない文字列か調べる
 * @param item: APIから受け取った1件分の値(型は未検証)
 * @return Article として使えるなら true
 */
export function isArticle(item: unknown): item is Article {
  if (typeof item !== "object" || item === null) return false;
  const { id, title, summarizedBody } = item as Record<string, unknown>;
  return [id, title, summarizedBody].every(
    (value) => typeof value === "string" && value.trim() !== "",
  );
}

/**
 * APIの応答を記事の配列に変換する。1件でも不正なら例外(設計書: 空なら異常として扱う)
 * @param data: APIから受け取ったJSON(型は未検証)
 * @return 記事の配列
 */
export function parseArticles(data: unknown): Article[] {
  if (!Array.isArray(data)) throw new Error("応答が配列ではありません");
  if (!data.every(isArticle)) throw new Error("空または不正な項目を含む記事があります");
  return data;
}

/**
 * バックエンドから記事一覧(新しい順20件)を取得する
 * @param baseUrl: バックエンドの接続先URL
 * @return 記事の配列
 */
export async function fetchArticles(baseUrl: string): Promise<Article[]> {
  // 取得: キャッシュせず、リクエストごとに最新を取る
  const response = await fetch(`${baseUrl}${ARTICLES_PATH}`, { cache: "no-store" });
  if (!response.ok) throw new Error(`記事の取得に失敗しました: HTTP ${response.status}`);

  // 検証: 3項目が揃っているものだけ通す
  return parseArticles(await response.json());
}
