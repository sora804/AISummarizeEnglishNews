import { afterEach, describe, expect, it, vi } from "vitest";
import {
  ARTICLES_PATH,
  DEFAULT_API_BASE_URL,
  fetchArticles,
  getApiBaseUrl,
  isArticle,
  parseArticles,
} from "@/lib/articles";

const VALID_ARTICLE = { id: "a1", title: "題名", summarizedBody: "要約" };
const BASE_URL = "http://api.test";
const HTTP_ERROR_STATUS = 500;

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("getApiBaseUrl", () => {
  it("環境変数があればそれを返す(成功)", () => {
    vi.stubEnv("API_BASE_URL", "http://backend:8000");
    expect(getApiBaseUrl()).toBe("http://backend:8000");
  });

  it("未設定なら既定値を返す(失敗側の既定動作)", () => {
    vi.stubEnv("API_BASE_URL", "");
    expect(getApiBaseUrl()).toBe(DEFAULT_API_BASE_URL);
  });
});

describe("isArticle", () => {
  it("3項目が揃っていれば true(成功)", () => {
    expect(isArticle(VALID_ARTICLE)).toBe(true);
  });

  it.each([
    ["null", null],
    ["文字列", "text"],
    ["summarizedBodyがnull", { ...VALID_ARTICLE, summarizedBody: null }],
    ["titleが空白のみ", { ...VALID_ARTICLE, title: "  " }],
    ["idが欠けている", { title: "t", summarizedBody: "b" }],
  ])("不正なら false: %s(失敗)", (_name, value) => {
    expect(isArticle(value)).toBe(false);
  });
});

describe("parseArticles", () => {
  it("正しい配列はそのまま返す(成功)", () => {
    expect(parseArticles([VALID_ARTICLE])).toEqual([VALID_ARTICLE]);
  });

  it("空配列は許す(成功)", () => {
    expect(parseArticles([])).toEqual([]);
  });

  it("配列でなければ例外(失敗)", () => {
    expect(() => parseArticles({})).toThrow();
  });

  it("1件でも不正なら例外(失敗)", () => {
    expect(() => parseArticles([VALID_ARTICLE, { id: "" }])).toThrow();
  });
});

describe("fetchArticles", () => {
  it("200なら記事を返し、正しいURLを呼ぶ(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => [VALID_ARTICLE] });
    vi.stubGlobal("fetch", fetchMock);

    await expect(fetchArticles(BASE_URL)).resolves.toEqual([VALID_ARTICLE]);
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
