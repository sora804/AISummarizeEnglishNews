import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("next/server", () => ({ connection: async () => {} }));
// notFound() は、Next.js では特別な例外を投げる。テストでも例外にして、呼ばれたかを確かめる
const notFoundMock = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
vi.mock("next/navigation", () => ({ notFound: notFoundMock }));

import { ArticleSourceLoader, ArticleSourceView, getArticleSourceTitle } from "@/components/ArticleSourceLoader";
import { ERROR_MESSAGE } from "@/components/ArticleList";
import { API_DETAIL, FETCHED_AT_TEXT, DETAIL } from "./fixtures";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  notFoundMock.mockClear();
});

describe("ArticleSourceView_test", () => {
  it("題名・取得日時・英語の本文(lang=en)・要約のページへのリンクを出す(成功)", () => {
    render(<ArticleSourceView detail={DETAIL} />);

    expect(screen.getByRole("heading", { name: "題名1" })).toBeTruthy();
    expect(screen.getByText(FETCHED_AT_TEXT)).toBeTruthy();
    expect(screen.getByText("English body").getAttribute("lang")).toBe("en");
    expect(screen.getByText("元ソース")).toBeTruthy();
    expect(screen.getByRole("link", { name: "要約に戻る" }).getAttribute("href")).toBe("/articles/a1");
  });

  it("日時と英語の本文の間に、区切り線を出す(成功)", () => {
    render(<ArticleSourceView detail={DETAIL} />);

    const separator = screen.getByRole("separator");
    const time = screen.getByText(FETCHED_AT_TEXT);
    const body = screen.getByText("English body");
    expect(time.compareDocumentPosition(separator) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(separator.compareDocumentPosition(body) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
  });

  it("要約は出さず、「トップページに戻る」も出さない(取り違えの防止)", () => {
    render(<ArticleSourceView detail={DETAIL} />);
    expect(screen.queryByText("要約1の全文")).toBeNull();
    expect(screen.queryByRole("link", { name: "トップページに戻る" })).toBeNull();
  });
});

describe("ArticleSourceLoader_test", () => {
  it("取得できたら元ソースを表示する(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    render(await ArticleSourceLoader({ id: "a1" }));
    expect(screen.getByText("English body")).toBeTruthy();
  });

  it("404なら notFound() を呼ぶ(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(ArticleSourceLoader({ id: "a1" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it("取得に失敗したら固定のエラー文とトップページへのリンクを出し、詳細は出さない(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    render(await ArticleSourceLoader({ id: "a1" }));
    expect(screen.getByRole("alert").textContent).toBe(ERROR_MESSAGE);
    expect(screen.getByRole("alert").className).toContain("status");
    expect(screen.getByRole("link", { name: "トップページに戻る" }).getAttribute("href")).toBe("/");
    expect(notFoundMock).not.toHaveBeenCalled();
  });
});

describe("getArticleSourceTitle_test", () => {
  it("取得できたら「記事名(元ソース) - 海外news要約byずんだ」(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    await expect(getArticleSourceTitle("a1")).resolves.toBe("題名1(元ソース) - 海外news要約byずんだ");
  });

  it("404なら「記事が見つかりません - 海外news要約byずんだ」(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(getArticleSourceTitle("a1")).resolves.toBe("記事が見つかりません - 海外news要約byずんだ");
  });

  it("取得に失敗したら、例外を投げず「海外news要約byずんだ」(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(getArticleSourceTitle("a1")).resolves.toBe("海外news要約byずんだ");
  });
});
