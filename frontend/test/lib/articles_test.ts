import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ARTICLES_PATH,
  DEFAULT_API_BASE_URL,
  fetchArticles,
  fetchArticleSource,
  formatFetchedAt,
  getApiBaseUrl,
  isArticle,
  isArticleSource,
  isValidDateText,
  parseArticles,
  parseArticleSource,
} from "@/lib/articles";

// APIが返す形(fetchedAtText は無い)と、lib が付ける表示用の日時
const FETCHED_AT = "2026-12-28T08:00:12+00:00";
const FETCHED_AT_TEXT = "2026/12/28 17:00";
const API_ARTICLE = { id: "a1", title: "題名", summarizedBody: "要約", fetchedAt: FETCHED_AT };
const API_SOURCE = { id: "a1", title: "題名", summarizedBody: "要約", fetchedBody: "English body", fetchedAt: FETCHED_AT };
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
  it("UTCの日時を、日本時間の yyyy/MM/dd HH:mm にする(成功)", () => {
    expect(formatFetchedAt(FETCHED_AT)).toBe(FETCHED_AT_TEXT);
  });

  it("日本時間で日付をまたぐ場合も正しい(成功)", () => {
    expect(formatFetchedAt("2026-12-28T15:30:00Z")).toBe("2026/12/29 00:30");
  });

  it("日時でなければ例外(失敗)", () => {
    expect(() => formatFetchedAt("not a date")).toThrow();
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

describe("isArticleSource_test", () => {
  it("4項目が揃っていれば true(成功)", () => {
    expect(isArticleSource(API_SOURCE)).toBe(true);
  });

  it.each([
    ["null", null],
    ["summarizedBodyが空", { ...API_SOURCE, summarizedBody: "" }],
    ["summarizedBodyが無い", { id: "a1", title: "題名", fetchedBody: "English body", fetchedAt: FETCHED_AT }],
    ["fetchedBodyが空", { ...API_SOURCE, fetchedBody: "" }],
    ["titleが数値", { ...API_SOURCE, title: 1 }],
    ["fetchedAtが日時でない", { ...API_SOURCE, fetchedAt: "yesterday" }],
  ])("不正なら false: %s(失敗)", (_name, value) => {
    expect(isArticleSource(value)).toBe(false);
  });
});

describe("parseArticleSource_test", () => {
  it("正しい応答は fetchedAtText を付けて返す(成功)", () => {
    expect(parseArticleSource(API_SOURCE)).toEqual({ ...API_SOURCE, fetchedAtText: FETCHED_AT_TEXT });
  });

  it.each([
    ["配列", [API_SOURCE]],
    ["項目が欠けている", { id: "a1" }],
    ["日時が読めない", { ...API_SOURCE, fetchedAt: "x" }],
  ])("不正なら例外: %s(失敗)", (_name, value) => {
    expect(() => parseArticleSource(value)).toThrow();
  });
});

describe("fetchArticleSource_test", () => {
  it("200なら元ソースを返し、正しいURLを呼ぶ(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_SOURCE });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchArticleSource(BASE_URL, "a1")).resolves.toEqual({ ...API_SOURCE, fetchedAtText: FETCHED_AT_TEXT });
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}${ARTICLES_PATH}/a1`);
  });

  it("id は URL に入れる前にエンコードする(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_SOURCE });
    vi.stubGlobal("fetch", fetchMock);

    await fetchArticleSource(BASE_URL, "a/b?c");
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}${ARTICLES_PATH}/a%2Fb%3Fc`);
  });

  it("404なら null(失敗側の通常動作)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: HTTP_NOT_FOUND_STATUS }));
    await expect(fetchArticleSource(BASE_URL, "a1")).resolves.toBeNull();
  });

  it("404 と 2xx 以外は例外(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: HTTP_ERROR_STATUS }));
    await expect(fetchArticleSource(BASE_URL, "a1")).rejects.toThrow(String(HTTP_ERROR_STATUS));
  });

  it("応答の中身が不正なら例外(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => ({ id: "a1" }) }));
    await expect(fetchArticleSource(BASE_URL, "a1")).rejects.toThrow();
  });
});
