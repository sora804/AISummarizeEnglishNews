// 記事一覧APIの1件分(2system-design.md の「記事一覧API」の4項目)。fetchedAtText は lib が付ける表示用の日時
export type Article = {
  id: string;
  title: string;
  summarizedBody: string;
  fetchedAt: string;
  fetchedAtText: string;
};

// 記事1件APIの応答(2system-design.md の「記事1件API」の5項目)。fetchedAtText と summarizedParagraphs は lib が付ける表示用
export type ArticleDetail = {
  id: string;
  title: string;
  summarizedBody: string;
  fetchedBody: string;
  fetchedAt: string;
  fetchedAtText: string;
  summarizedParagraphs: string[];
};

// 接続先の既定値(ローカル開発用)。Docker では環境変数 API_BASE_URL で上書きする
export const DEFAULT_API_BASE_URL = "http://localhost:8000";

// 一覧取得のパス
export const ARTICLES_PATH = "/articles";

// 記事が見つからないときのHTTPステータス(記事1件API)
export const HTTP_NOT_FOUND = 404;

// 表示用の日時のタイムゾーン(読者は日本にいるため)
export const DISPLAY_TIME_ZONE = "Asia/Tokyo";

// 「yyyy年M月d日 H:mm」を作るための書式(24時間表記。月・日・時は0を付けず、分だけ2桁)
const FETCHED_AT_FORMAT = new Intl.DateTimeFormat("ja-JP", {
  timeZone: DISPLAY_TIME_ZONE,
  year: "numeric",
  month: "numeric",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  hourCycle: "h23",
});

/**
 * バックエンドAPIの接続先URLを返す
 * @return 環境変数 API_BASE_URL。未設定なら既定値
 */
export function getApiBaseUrl(): string {
  // 環境ごとに変わるため、コードに書かず環境変数から読む
  return process.env.API_BASE_URL || DEFAULT_API_BASE_URL;
}

/**
 * 値が、空白だけではない文字列か調べる
 * @param value: 調べる値(型は未検証)
 * @return 空でない文字列なら true
 */
function isFilledText(value: unknown): value is string {
  // 空白だけの文字列も、中身が無いものとして扱う
  return typeof value === "string" && value.trim() !== "";
}

/**
 * 値がオブジェクトで、指定した項目がすべて空でない文字列で、fetchedAt が日時として読めるか調べる
 * @param item: APIから受け取った値(型は未検証)
 * @param textKeys: 空でない文字列であるべき項目の名前(fetchedAt を含める)
 * @return すべて満たせば true
 */
function hasValidFields(item: unknown, textKeys: readonly string[]): boolean {
  // 形: オブジェクトでなければ、項目を調べられない
  if (typeof item !== "object" || item === null) return false;

  // 項目: すべて空でない文字列か調べる
  const record = item as Record<string, unknown>;
  if (!textKeys.every((key) => isFilledText(record[key]))) return false;

  // 日時: fetchedAt が日時として読めるか調べる
  return isValidDateText(record.fetchedAt as string);
}

// 記事一覧APIの1件が持つべき4項目と、記事1件APIが持つべき5項目
const ARTICLE_KEYS = ["id", "title", "summarizedBody", "fetchedAt"] as const;
const ARTICLE_DETAIL_KEYS = ["id", "title", "summarizedBody", "fetchedBody", "fetchedAt"] as const;

/**
 * 1件分のデータが、4項目とも空でない文字列で、fetchedAt が日時として読めるか調べる
 * @param item: APIから受け取った1件分の値(型は未検証)
 * @return Article として使えるなら true
 */
export function isArticle(item: unknown): item is Article {
  // 記事一覧APIの4項目で調べる
  return hasValidFields(item, ARTICLE_KEYS);
}

/**
 * APIの応答を記事の配列に変換する(各記事に fetchedAtText を付ける)。1件でも不正なら例外
 * @param data: APIから受け取ったJSON(型は未検証)
 * @return 記事の配列
 */
export function parseArticles(data: unknown): Article[] {
  // 検証: 一部だけ表示すると欠けに気づけないため、1件でも不正なら全体を失敗にする
  if (!Array.isArray(data)) throw new Error("応答が配列ではありません");
  if (!data.every(isArticle)) throw new Error("空または不正な項目を含む記事があります");

  // 整形: 表示用の日本時間の日時を付ける
  return data.map(({ id, title, summarizedBody, fetchedAt }) => ({
    id,
    title,
    summarizedBody,
    fetchedAt,
    fetchedAtText: formatFetchedAt(fetchedAt),
  }));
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

  // 検証: 4項目が揃っているものだけ通す
  return parseArticles(await response.json());
}

/**
 * 文字列が日時として読めるか調べる(isArticle と isArticleDetail で共通に使う)
 * @param text: 調べる文字列
 * @return 日時として読めれば true
 */
export function isValidDateText(text: string): boolean {
  // 読めない文字列は、Date.parse が NaN を返す
  return !Number.isNaN(Date.parse(text));
}

/**
 * 要約の文字列を、改行で段落の配列に分ける
 * @param text: 要約の文字列
 * @return 段落の配列。空白だけなら空の配列
 */
export function splitParagraphs(text: string): string[] {
  // 改行が1つでも2つ以上でも同じ段落になるよう、続く改行をまとめて区切り、空の段落は捨てる
  return text
    .split(/(?:\r?\n)+/)
    .map((paragraph) => paragraph.trim())
    .filter((paragraph) => paragraph !== "");
}

/**
 * 取得日時を、日本時間の「yyyy年M月d日 H:mm」の文字列にする
 * @param fetchedAt: APIが返したISO 8601の日時
 * @return 表示用の日時。日時として読めなければ例外
 */
export function formatFetchedAt(fetchedAt: string): string {
  // 検証: 日時として読めなければ、誤った日時を出さないよう例外にする
  if (!isValidDateText(fetchedAt)) throw new Error(`日時として読めません: ${fetchedAt}`);

  // 整形: 日本時間の各部分を取り出し、「yyyy年M月d日 H:mm」に並べる
  const parts = FETCHED_AT_FORMAT.formatToParts(new Date(fetchedAt));
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value;
  return `${part("year")}年${part("month")}月${part("day")}日 ${part("hour")}:${part("minute")}`;
}

/**
 * 記事1件分のデータが、5項目とも空でない文字列で、fetchedAt が日時として読めるか調べる
 * @param item: APIから受け取った値(型は未検証)
 * @return ArticleDetail として使えるなら true
 */
export function isArticleDetail(item: unknown): item is ArticleDetail {
  // 記事1件APIの5項目で調べる
  return hasValidFields(item, ARTICLE_DETAIL_KEYS);
}

/**
 * APIの応答を記事1件に変換する(fetchedAtText と summarizedParagraphs を付ける)
 * @param data: APIから受け取ったJSON(型は未検証)
 * @return 記事1件。不正なら例外
 */
export function parseArticleDetail(data: unknown): ArticleDetail {
  // 検証: 5項目が揃い、日時が読めるものだけ通す
  if (!isArticleDetail(data)) throw new Error("空または不正な項目を含む元ソースです");

  // 検証: 段落が0個だと空の要約になり、欠けに気づけないため例外にする
  const { id, title, summarizedBody, fetchedBody, fetchedAt } = data;
  const summarizedParagraphs = splitParagraphs(summarizedBody);
  if (summarizedParagraphs.length === 0) throw new Error("要約に段落がありません");

  // 整形: 表示用の日本時間の日時と、段落に分けた要約を付ける
  return {
    id,
    title,
    summarizedBody,
    fetchedBody,
    fetchedAt,
    fetchedAtText: formatFetchedAt(fetchedAt),
    summarizedParagraphs,
  };
}

/**
 * バックエンドから記事1件(要約と元ソース)を取得する
 * @param baseUrl: バックエンドの接続先URL
 * @param id: 記事のid
 * @return 記事1件。404 なら null
 */
export async function fetchArticleDetail(baseUrl: string, id: string): Promise<ArticleDetail | null> {
  // 取得: id に記号が混ざっても別のURLにならないよう、エンコードしてから入れる
  const response = await fetch(`${baseUrl}${ARTICLES_PATH}/${encodeURIComponent(id)}`, { cache: "no-store" });

  // 404 は削除済みの記事として普通に起きるので、例外にせず null を返す
  if (response.status === HTTP_NOT_FOUND) return null;
  if (!response.ok) throw new Error(`元ソースの取得に失敗しました: HTTP ${response.status}`);

  // 検証: 5項目が揃っているものだけ通す
  return parseArticleDetail(await response.json());
}

/**
 * 記事の配列から、指定した id の1つ後ろの記事を探す(通信はしない)
 * @param articles: 一覧と同じ新しい順の記事の配列
 * @param id: 今の記事のid
 * @return 1つ後ろの記事。最後の記事、または一致する記事が無ければ null
 */
export function findNextArticle(articles: Article[], id: string): Article | null {
  // 一致する記事が無いときは、次を決められない
  const index = articles.findIndex((article) => article.id === id);
  if (index < 0) return null;

  // 最後の記事なら、次は無い
  return articles[index + 1] ?? null;
}
