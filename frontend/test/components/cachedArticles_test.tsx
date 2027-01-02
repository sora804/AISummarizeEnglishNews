import { readFileSync } from "node:fs";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// cacheLife は Next.js の中でしか動かないので、偽物に差し替えて、呼ばれ方だけ確かめる
const { cacheLifeMock } = vi.hoisted(() => ({ cacheLifeMock: vi.fn() }));
vi.mock("next/cache", () => ({ cacheLife: cacheLifeMock }));

import { getCachedArticleDetail, getCachedArticles } from "@/components/cachedArticles";
import { API_ARTICLES, API_DETAIL, ARTICLES, DETAIL } from "./fixtures";

const BASE_URL = "http://backend.test";
const EXPECTED_CACHE_LIFE = { stale: 60, revalidate: 600, expire: 86400 };

beforeEach(() => {
  cacheLifeMock.mockClear();
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("getCachedArticles_test", () => {
  it("lib の結果(整形済みの記事の配列)をそのまま返す(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => API_ARTICLES }));
    expect(await getCachedArticles(BASE_URL)).toEqual(ARTICLES);
  });

  it("baseUrl を、そのまま backend の取得先に渡す(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, json: async () => API_ARTICLES });
    vi.stubGlobal("fetch", fetchMock);
    await getCachedArticles(BASE_URL);
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}/articles`);
  });

  it("cacheLife を 60・600・86400秒で呼ぶ(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => API_ARTICLES }));
    await getCachedArticles(BASE_URL);
    expect(cacheLifeMock).toHaveBeenCalledWith(EXPECTED_CACHE_LIFE);
  });

  it("取得に失敗したら、例外をそのまま投げる(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(getCachedArticles(BASE_URL)).rejects.toThrow("HTTP 500");
  });
});

describe("getCachedArticleDetail_test", () => {
  it("lib の結果(記事1件)をそのまま返す(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    expect(await getCachedArticleDetail(BASE_URL, DETAIL.id)).toEqual(DETAIL);
  });

  it("baseUrl と id を、そのまま backend の取得先に渡す(成功)", async () => {
    const fetchMock = vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL });
    vi.stubGlobal("fetch", fetchMock);
    await getCachedArticleDetail(BASE_URL, DETAIL.id);
    expect(fetchMock.mock.calls[0][0]).toBe(`${BASE_URL}/articles/${DETAIL.id}`);
  });

  it("cacheLife を 60・600・86400秒で呼ぶ(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    await getCachedArticleDetail(BASE_URL, DETAIL.id);
    expect(cacheLifeMock).toHaveBeenCalledWith(EXPECTED_CACHE_LIFE);
  });

  it("404 は null のまま返す(失敗側)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    expect(await getCachedArticleDetail(BASE_URL, "missing")).toBeNull();
  });

  it("404 以外の失敗は、例外をそのまま投げる(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(getCachedArticleDetail(BASE_URL, DETAIL.id)).rejects.toThrow("HTTP 500");
  });
});

describe("cachedArticles のソースの検査", () => {
  // 単体テストでは、"use cache" が効くかは確かめられないので、宣言が2関数に書かれているかだけ確かめる
  it("\"use cache\" を、2つの関数にそれぞれ書いている(成功)", () => {
    const source = readFileSync("components/cachedArticles.ts", "utf-8");
    expect(source.match(/^\s*["']use cache["'];?$/gm)).toHaveLength(2);
  });

  it("\"use cache\" は、cachedArticles.ts 以外の components に書かない(失敗の防止)", () => {
    const others = ["ArticleList", "ArticleSummaryLoader", "ArticleSourceLoader"].map((name) =>
      readFileSync(`components/${name}.tsx`, "utf-8"),
    );
    expect(others.filter((source) => source.includes("use cache"))).toEqual([]);
  });
});
