import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));
vi.mock("next/server", () => ({ connection: async () => {} }));
// notFound() は、Next.js では特別な例外を投げる。テストでも例外にして、呼ばれたかを確かめる
const notFoundMock = vi.hoisted(() =>
  vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
);
vi.mock("next/navigation", () => ({ notFound: notFoundMock }));

import { ArticleSummaryLoader, ArticleSummaryView, getArticleSummaryTitle } from "@/components/ArticleSummaryLoader";
import { ERROR_MESSAGE } from "@/components/ArticleList";
import { API_DETAIL, FETCHED_AT_TEXT, DETAIL, MULTI_PARAGRAPH_DETAIL } from "./fixtures";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  notFoundMock.mockClear();
});

describe("ArticleSummaryView_test", () => {
  it("題名・取得日時・要約の全文を出し、英語の本文は出さない(成功)", () => {
    render(<ArticleSummaryView detail={DETAIL} />);

    expect(screen.getByRole("heading", { name: "題名1" })).toBeTruthy();
    expect(screen.getByText(FETCHED_AT_TEXT)).toBeTruthy();
    expect(screen.getByText("要約1の全文")).toBeTruthy();
    expect(screen.queryByText("English body")).toBeNull();
  });

  it("要約は、段落ごとに別の p で出る(成功)", () => {
    render(<ArticleSummaryView detail={MULTI_PARAGRAPH_DETAIL} />);

    const first = screen.getByText("段落1");
    const second = screen.getByText("段落2");
    expect(first.tagName).toBe("P");
    expect(second.tagName).toBe("P");
    expect(first).not.toBe(second);
  });

  it("題名・日時・区切り線・要約・ボタンの順で並ぶ(成功)", () => {
    render(<ArticleSummaryView detail={MULTI_PARAGRAPH_DETAIL} />);

    const order = [
      screen.getByRole("heading", { name: "題名1" }),
      screen.getByText(FETCHED_AT_TEXT),
      screen.getByRole("separator"),
      screen.getByText("段落1"),
      screen.getByText("段落2"),
      screen.getByRole("link", { name: "トップページに戻る" }),
    ];
    order.slice(1).forEach((element, index) => {
      expect(order[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it("要約の改行を、段落の中の文字として残さない(失敗)", () => {
    render(<ArticleSummaryView detail={MULTI_PARAGRAPH_DETAIL} />);
    expect(screen.queryByText((_content, element) => element?.textContent === "段落1\n\n段落2")).toBeNull();
  });

  it("「トップページに戻る」(左)、「元ソースを見る」(右)の順で並ぶ(成功)", () => {
    render(<ArticleSummaryView detail={DETAIL} />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["トップページに戻る", "元ソースを見る"]);
    expect(links[0].getAttribute("href")).toBe("/");
    expect(links[1].getAttribute("href")).toBe("/articles/a1/source");
  });
});

describe("ArticleSummaryLoader_test", () => {
  it("取得できたら要約を表示する(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByText("要約1の全文")).toBeTruthy();
  });

  it("取得した要約に改行があれば、段落に分けて表示する(成功)", async () => {
    const apiDetail = { ...API_DETAIL, summarizedBody: "段落1\n\n段落2" };
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => apiDetail }));
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByText("段落1").tagName).toBe("P");
    expect(screen.getByText("段落2").tagName).toBe("P");
  });

  it("404なら notFound() を呼ぶ(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(ArticleSummaryLoader({ id: "a1" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it("取得に失敗したら固定のエラー文とトップページへのリンクだけを出し、詳細は出さない(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByRole("alert").textContent).toBe(ERROR_MESSAGE);
    expect(screen.getByRole("link", { name: "トップページに戻る" }).getAttribute("href")).toBe("/");
    expect(screen.queryByRole("link", { name: "元ソースを見る" })).toBeNull();
    expect(notFoundMock).not.toHaveBeenCalled();
  });
});

describe("getArticleSummaryTitle_test", () => {
  it("取得できたら「記事名 - 海外ニュース要約」(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    await expect(getArticleSummaryTitle("a1")).resolves.toBe("題名1 - 海外ニュース要約");
  });

  it("404なら「記事が見つかりません - 海外ニュース要約」(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(getArticleSummaryTitle("a1")).resolves.toBe("記事が見つかりません - 海外ニュース要約");
  });

  it("取得に失敗したら、例外を投げず「海外ニュース要約」(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(getArticleSummaryTitle("a1")).resolves.toBe("海外ニュース要約");
  });
});
