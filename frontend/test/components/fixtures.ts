import type { Article, ArticleDetail } from "@/lib/articles";

// 表示部品のテストに渡す偽のデータ(依存ルール3: 表示だけを確かめるため)
export const FETCHED_AT = "2026-12-28T08:00:12+00:00";
export const FETCHED_AT_TEXT = "2026年12月28日 17:00";

export const ARTICLES: Article[] = [
  { id: "a1", title: "題名1", summarizedBody: "要約1", fetchedAt: FETCHED_AT, fetchedAtText: FETCHED_AT_TEXT },
  { id: "a2", title: "題名2", summarizedBody: "要約2", fetchedAt: FETCHED_AT, fetchedAtText: FETCHED_AT_TEXT },
];

export const DETAIL: ArticleDetail = {
  id: "a1",
  title: "題名1",
  summarizedBody: "要約1の全文",
  fetchedBody: "English body",
  fetchedAt: FETCHED_AT,
  fetchedAtText: FETCHED_AT_TEXT,
  summarizedParagraphs: ["要約1の全文"],
};

// 要約が2段落の記事(段落ごとに p で出るか確かめるため)
export const MULTI_PARAGRAPH_DETAIL: ArticleDetail = {
  ...DETAIL,
  summarizedBody: "段落1\n\n段落2",
  summarizedParagraphs: ["段落1", "段落2"],
};

// APIが返す形(fetchedAtText は無い)
export const API_ARTICLES = ARTICLES.map(({ id, title, summarizedBody, fetchedAt }) => ({ id, title, summarizedBody, fetchedAt }));
export const API_DETAIL = {
  id: DETAIL.id,
  title: DETAIL.title,
  summarizedBody: DETAIL.summarizedBody,
  fetchedBody: DETAIL.fetchedBody,
  fetchedAt: DETAIL.fetchedAt,
};
