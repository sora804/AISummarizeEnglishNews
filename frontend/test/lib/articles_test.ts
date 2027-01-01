import { afterEach, describe, expect, it, vi } from "vitest";
import type { Article } from "@/lib/articles";
import {
  ARTICLES_PATH,
  DEFAULT_API_BASE_URL,
  fetchArticles,
  fetchArticleDetail,
  findNextArticle,
  formatFetchedAt,
  getApiBaseUrl,
  isArticle,
  isArticleDetail,
  isValidDateText,
  parseArticles,
  parseArticleDetail,
  splitParagraphs,
} from "@/lib/articles";

// APIが返す形(fetchedAtText は無い)と、lib が付ける表示用の日時
const FETCHED_AT = "2026-12-28T08:00:12+00:00";
const FETCHED_AT_TEXT = "2026年12月28日 17:00";
const API_ARTICLE = { id: "a1", title: "題名", summarizedBody: "要約", fetchedAt: FETCHED_AT };
const API_DETAIL = { id: "a1", title: "題名", summarizedBody: "要約", fetchedBody: "English body", fetchedAt: FETCHED_AT };
const BASE_URL = "http://api.test";
const HTTP_ERROR_STATUS = 500;
const HTTP_NOT_FOUND_STATUS = 404;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("isValidDateText_test", () => {
  it("ISO 8601の日時は true(成功)", () => {
    expect(isValidDateText(FETCHED_AT)).toBe(true);
  });

  it.each([["空文字", ""], ["日時でない文字列", "not a date"]])("日時として読めなければ false: %s(失敗)", (_name, value) => {
    expect(isValidDateText(value)).toBe(false);
  });
});

describe("formatFetchedAt_test", () => {
  it("UTCの日時を、日本時間の yyyy年M月d日 H:mm にする(成功)", () => {
    expect(formatFetchedAt(FETCHED_AT)).toBe(FETCHED_AT_TEXT);
  });

  it("日本時間で日付をまたぐ場合も正しい。時が0でも0を重ねない(成功)", () => {
    expect(formatFetchedAt("2026-12-28T15:30:00Z")).toBe("2026年12月29日 0:30");
  });

  it("月・日・時が1桁なら0を付けず、分が1桁なら0を付ける(成功)", () => {
    expect(formatFetchedAt("2027-01-01T23:05:00Z")).toBe("2027年1月2日 8:05");
  });

  it("以前の形(yyyy/MM/dd)にはしない(失敗)", () => {
    expect(formatFetchedAt(FETCHED_AT)).not.toContain("/");
  });

  it("日時でなければ例外(失敗)", () => {
    expect(() => formatFetchedAt("not a date")).toThrow();
  });
});

describe("findNextArticle_test", () => {
  // 一覧と同じ新しい順に並んだ3件
  const ordered: Article[] = ["a1", "a2", "a3"].map((id) => ({
    id,
    title: `題名${id}`,
    summarizedBody: "要約",
    fetchedAt: FETCHED_AT,
    fetchedAtText: FETCHED_AT_TEXT,
  }));

  it("途中の記事なら、1つ後ろの記事を返す(成功)", () => {
    expect(findNextArticle(ordered, "a1")).toBe(ordered[1]);
    expect(findNextArticle(ordered, "a2")).toBe(ordered[2]);
  });

  it("最後の記事なら null(失敗)", () => {
    expect(findNextArticle(ordered, "a3")).toBeNull();
  });

  it("一致する id が無ければ null(失敗)", () => {
    expect(findNextArticle(ordered, "zzz")).toBeNull();
  });

  it("空の配列なら null(失敗)", () => {
    expect(findNextArticle([], "a1")).toBeNull();
  });
});

describe("getApiBaseUrl_test", () => {
  it("環境変数があればそれを返す(成功)", () => {
    vi.stubEnv("API_BASE_URL", "http://backend:8000");
    expect(getApiBaseUrl()).toBe("http://backend:8000");
  });

  it("未設定なら既定値を返す(失敗側の既定動作)", () => {
    vi.stubEnv("API_BASE_URL", "");
    expect(getApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);
  });
});

describe("isArticle_test", () => {
  it("4項目が揃っていれば true(成功)", () => {
    expect(isArticle(API_ARTICLE)).toBe(true);
  });

  it.each([
    ["null", null],
    ["文字列", "text"],
    ["summarizedBodyがnull", { ...API_ARTICLE, summarizedBody: null }],
    ["titleが空白のみ", { ...API_ARTICLE, title: "  " }],
    ["idが欠けている", { title: "t", summarizedBody: "b", fetchedAt: FETCHED_AT }],
    ["fetchedAtが欠けている", { id: "a1", title: "t", summarizedBody: "b" }],
    ["fetchedAtが日時でない", { ...API_ARTICLE, fetchedAt: "yesterday" }],
  ])("不正なら false: %s(失敗)", (_name, value) => {
    expect(isArticle(value)).toBe(false);
  });
});

describe("parseArticles_test", () => {
  it("正しい配列は、各記事に fetchedAtText を付けて返す(成功)", () => {
    expect(parseArticles([API_ARTICLE])).toEqual([{ ...API_ARTICLE, fetchedAtText: FETCHED_AT_TEXT }]);
  });

  it("空配列は許す(成功)", () => {
    expect(parseArticles([])).toEqual([]);
  });

  it("配列でなければ例外(失敗)", () => {
    expect(() => parseArticles({})).toThrow();
  });

  it("1件でも不正なら例外(失敗)", () => {
    expect(() => parseArticles([API_ARTICLE, { id: "" }])).toThrow();
  });

  it("日時が読めない記事が1件でもあれば例外(失敗)", () => {
    expect(() => parseArticles([API_ARTICLE, { ...API_ARTICLE, fetchedAt: "x" }])).toThrow();
  });
});

describe("fetchArticles_test", () => {
  it("200なら記事を返し、正しいURLを呼ぶ(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [API_ARTICLE] });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchArticles(BASE_URL)).resolves.toEqual([{ ...API_ARTICLE, fetchedAtText: FETCHED_AT_TEXT }]);
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}${ARTICLES_PATH}`);
  });

  it("HTTPエラーなら例外(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: HTTP_ERROR_STATUS }));
    await expect(fetchArticles(BASE_URL)).rejects.toThrow(String(HTTP_ERROR_STATUS));
  });

  it("応答の中身が不正なら例外(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => [{ id: "x" }] }));
    await expect(fetchArticles(BASE_URL)).rejects.toThrow();
  });

  it("通信自体の失敗は例外のまま伝える(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    await expect(fetchArticles(BASE_URL)).rejects.toThrow("network");
  });
});

describe("isArticleDetail_test", () => {
  it("4項目が揃っていれば true(成功)", () => {
    expect(isArticleDetail(API_DETAIL)).toBe(true);
  });

  it.each([
    ["null", null],
    ["summarizedBodyが空", { ...API_DETAIL, summarizedBody: "" }],
    ["summarizedBodyが無い", { id: "a1", title: "題名", fetchedBody: "English body", fetchedAt: FETCHED_AT }],
    ["fetchedBodyが空", { ...API_DETAIL, fetchedBody: "" }],
    ["titleが数値", { ...API_DETAIL, title: 1 }],
    ["fetchedAtが日時でない", { ...API_DETAIL, fetchedAt: "yesterday" }],
  ])("不正なら false: %s(失敗)", (_name, value) => {
    expect(isArticleDetail(value)).toBe(false);
  });
});

describe("parseArticleDetail_test", () => {
  it("正しい応答は fetchedAtText と summarizedParagraphs を付けて返す(成功)", () => {
    expect(parseArticleDetail(API_DETAIL)).toEqual({
      ...API_DETAIL,
      fetchedAtText: FETCHED_AT_TEXT,
      summarizedParagraphs: ["要約"],
    });
  });

  it("改行のある要約は、段落に分けて返す(成功)", () => {
    const detail = parseArticleDetail({ ...API_DETAIL, summarizedBody: "段落1\n\n段落2" });
    expect(detail.summarizedParagraphs).toEqual(["段落1", "段落2"]);
    expect(detail.summarizedBody).toBe("段落1\n\n段落2");
  });

  it.each([
    ["配列", [API_DETAIL]],
    ["項目が欠けている", { id: "a1" }],
    ["日時が読めない", { ...API_DETAIL, fetchedAt: "x" }],
    ["要約が空白と改行だけ", { ...API_DETAIL, summarizedBody: " \n\n " }],
  ])("不正なら例外: %s(失敗)", (_name, value) => {
    expect(() => parseArticleDetail(value)).toThrow();
  });
});

describe("splitParagraphs_test", () => {
  it.each([
    ["改行1つで分ける", "段落1\n段落2", ["段落1", "段落2"]],
    ["改行2つ以上でも、空の段落は作らない", "段落1\n\n\n段落2", ["段落1", "段落2"]],
    ["\\r\\n でも分ける", "段落1\r\n\r\n段落2", ["段落1", "段落2"]],
    ["段落の前後の空白を除く", "  段落1  \n\n  段落2  ", ["段落1", "段落2"]],
    ["末尾の改行は段落にしない", "段落1\n\n", ["段落1"]],
    ["改行が無ければ1段落", "段落1", ["段落1"]],
  ])("%s(成功)", (_name, text, expected) => {
    expect(splitParagraphs(text)).toEqual(expected);
  });

  it.each([
    ["空文字", ""],
    ["空白と改行だけ", "  \n\n \r\n "],
  ])("中身が無ければ空の配列: %s(失敗)", (_name, text) => {
    expect(splitParagraphs(text)).toEqual([]);
  });
});

describe("fetchArticleDetail_test", () => {
  it("200なら元ソースを返し、正しいURLを呼ぶ(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchArticleDetail(BASE_URL, "a1")).resolves.toEqual({
      ...API_DETAIL,
      fetchedAtText: FETCHED_AT_TEXT,
      summarizedParagraphs: ["要約"],
    });
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}${ARTICLES_PATH}/a1`);
  });

  it("id は URL に入れる前にエンコードする(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL });
    vi.stubGlobal("fetch", fetchMock);

    await fetchArticleDetail(BASE_URL, "a/b?c");
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}${ARTICLES_PATH}/a%2Fb%3Fc`);
  });

  it("404なら null(失敗側の通常動作)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: HTTP_NOT_FOUND_STATUS }));
    await expect(fetchArticleDetail(BASE_URL, "a1")).resolves.toBeNull();
  });

  it("404 と 2xx 以外は例外(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: HTTP_ERROR_STATUS }));
    await expect(fetchArticleDetail(BASE_URL, "a1")).rejects.toThrow(String(HTTP_ERROR_STATUS));
  });

  it("応答の中身が不正なら例外(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: "a1" }) }));
    await expect(fetchArticleDetail(BASE_URL, "a1")).rejects.toThrow();
  });
});
