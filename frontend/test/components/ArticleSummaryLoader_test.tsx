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

import {
  ArticleSummaryLoader,
  ArticleSummaryView,
  getArticleSummaryTitle,
  loadNextArticle,
} from "@/components/ArticleSummaryLoader";
import { ERROR_MESSAGE } from "@/components/ArticleList";
import { NEXT_ARTICLE_LABEL } from "@/components/NextArticle";
import { API_ARTICLES, API_DETAIL, ARTICLES, FETCHED_AT_TEXT, DETAIL, MULTI_PARAGRAPH_DETAIL } from "./fixtures";

// 偽の fetch の1つ分の応答
type FakeResponse = { ok: boolean; status: number; json?: () => Promise<unknown> };

const HTTP_OK = 200;
const HTTP_NOT_FOUND = 404;
const HTTP_ERROR = 500;

// 成功の応答を作る
function okResponse(body: unknown): FakeResponse {
  return { ok: true, status: HTTP_OK, json: async () => body };
}

// 失敗の応答を作る
function errorResponse(status: number): FakeResponse {
  return { ok: false, status };
}

// 一覧(/articles)と1件(/articles/{id})で、別の応答を返す偽の fetch にする
function stubFetchByPath({ list, detail }: { list: FakeResponse; detail: FakeResponse }) {
  const fetchMock = vi.fn(async (url: string) => (url.endsWith("/articles") ? list : detail));
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  notFoundMock.mockClear();
});

describe("ArticleSummaryView_test", () => {
  it("題名・取得日時・要約の全文を出し、英語の本文は出さない(成功)", () => {
    render(<ArticleSummaryView detail={DETAIL} nextArticle={null} />);

    expect(screen.getByRole("heading", { name: "題名1" })).toBeTruthy();
    expect(screen.getByText(FETCHED_AT_TEXT)).toBeTruthy();
    expect(screen.getByText("要約1の全文")).toBeTruthy();
    expect(screen.queryByText("English body")).toBeNull();
  });

  it("要約は、段落ごとに別の p で出る(成功)", () => {
    render(<ArticleSummaryView detail={MULTI_PARAGRAPH_DETAIL} nextArticle={null} />);

    const first = screen.getByText("段落1");
    const second = screen.getByText("段落2");
    expect(first.tagName).toBe("P");
    expect(second.tagName).toBe("P");
    expect(first).not.toBe(second);
  });

  it("題名・日時・区切り線・要約・ボタンの順で並ぶ(成功)", () => {
    render(<ArticleSummaryView detail={MULTI_PARAGRAPH_DETAIL} nextArticle={null} />);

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
    render(<ArticleSummaryView detail={MULTI_PARAGRAPH_DETAIL} nextArticle={null} />);
    expect(screen.queryByText((_content, element) => element?.textContent === "段落1\n\n段落2")).toBeNull();
  });

  it("「トップページに戻る」(左)、「元ソースを見る」(右)の順で並ぶ(成功)", () => {
    render(<ArticleSummaryView detail={DETAIL} nextArticle={null} />);

    const links = screen.getAllByRole("link");
    expect(links.map((link) => link.textContent)).toEqual(["トップページに戻る", "元ソースを見る"]);
    expect(links[0].getAttribute("href")).toBe("/");
    expect(links[1].getAttribute("href")).toBe("/articles/a1/source");
  });

  it("次の記事があれば、ボタンの行の下に「次の記事」と、その記事の題名のリンクが出る(成功)", () => {
    render(<ArticleSummaryView detail={DETAIL} nextArticle={ARTICLES[1]} />);

    const sourceLink = screen.getByRole("link", { name: "元ソースを見る" });
    const label = screen.getByText(NEXT_ARTICLE_LABEL);
    const nextLink = screen.getByRole("link", { name: "題名2" });
    expect(sourceLink.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(label.compareDocumentPosition(nextLink) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(nextLink.getAttribute("href")).toBe("/articles/a2");
  });

  it("次の記事が null なら「次の記事」を出さない(失敗)", () => {
    render(<ArticleSummaryView detail={DETAIL} nextArticle={null} />);
    expect(screen.queryByText(NEXT_ARTICLE_LABEL)).toBeNull();
  });
});

describe("loadNextArticle_test", () => {
  it("一覧から、今の記事の次の記事を返す(成功)", async () => {
    stubFetchByPath({ list: okResponse(API_ARTICLES), detail: okResponse(API_DETAIL) });
    await expect(loadNextArticle("a1")).resolves.toEqual(ARTICLES[1]);
  });

  it("今の記事が一覧の最後なら null(失敗)", async () => {
    stubFetchByPath({ list: okResponse(API_ARTICLES), detail: okResponse(API_DETAIL) });
    await expect(loadNextArticle("a2")).resolves.toBeNull();
  });

  it("一覧の取得に失敗したら、例外を投げず null を返し、ログに残す(失敗)", async () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetchByPath({ list: errorResponse(HTTP_ERROR), detail: okResponse(API_DETAIL) });
    await expect(loadNextArticle("a1")).resolves.toBeNull();
    expect(consoleError).toHaveBeenCalled();
  });

  it("一覧の項目が欠けていたら、例外を投げず null を返す(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetchByPath({ list: okResponse([{ id: "a1" }]), detail: okResponse(API_DETAIL) });
    await expect(loadNextArticle("a1")).resolves.toBeNull();
  });
});

describe("ArticleSummaryLoader_test", () => {
  it("取得できたら要約と次の記事を表示する(成功)", async () => {
    stubFetchByPath({ list: okResponse(API_ARTICLES), detail: okResponse(API_DETAIL) });
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByText("要約1の全文")).toBeTruthy();
    expect(screen.getByText(NEXT_ARTICLE_LABEL)).toBeTruthy();
    expect(screen.getByRole("link", { name: "題名2" }).getAttribute("href")).toBe("/articles/a2");
  });

  it("1件と一覧の取得を、同時に始める(成功)", async () => {
    const fetchMock = vi.fn(() => new Promise(() => {}));
    vi.stubGlobal("fetch", fetchMock);
    void ArticleSummaryLoader({ id: "a1" });
    await Promise.resolve();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("一覧の取得に失敗しても、要約は出し、次の記事とエラー文は出さない(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetchByPath({ list: errorResponse(HTTP_ERROR), detail: okResponse(API_DETAIL) });
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByText("要約1の全文")).toBeTruthy();
    expect(screen.queryByText(NEXT_ARTICLE_LABEL)).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("取得した要約に改行があれば、段落に分けて表示する(成功)", async () => {
    const apiDetail = { ...API_DETAIL, summarizedBody: "段落1\n\n段落2" };
    stubFetchByPath({ list: okResponse(API_ARTICLES), detail: okResponse(apiDetail) });
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByText("段落1").tagName).toBe("P");
    expect(screen.getByText("段落2").tagName).toBe("P");
  });

  it("404なら、一覧が取れても notFound() を呼ぶ(失敗)", async () => {
    stubFetchByPath({ list: okResponse(API_ARTICLES), detail: errorResponse(HTTP_NOT_FOUND) });
    await expect(ArticleSummaryLoader({ id: "a1" })).rejects.toThrow("NEXT_NOT_FOUND");
    expect(notFoundMock).toHaveBeenCalledTimes(1);
  });

  it("取得に失敗したら固定のエラー文とトップページへのリンクだけを出し、詳細は出さない(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    stubFetchByPath({ list: okResponse(API_ARTICLES), detail: errorResponse(HTTP_ERROR) });
    render(await ArticleSummaryLoader({ id: "a1" }));
    expect(screen.getByRole("alert").textContent).toBe(ERROR_MESSAGE);
    expect(screen.queryByText(NEXT_ARTICLE_LABEL)).toBeNull();
    expect(screen.getByRole("link", { name: "トップページに戻る" }).getAttribute("href")).toBe("/");
    expect(screen.queryByRole("link", { name: "元ソースを見る" })).toBeNull();
    expect(notFoundMock).not.toHaveBeenCalled();
  });
});

describe("getArticleSummaryTitle_test", () => {
  it("取得できたら「記事名 - 海外news要約byずんだ」(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, status: 200, json: async () => API_DETAIL }));
    await expect(getArticleSummaryTitle("a1")).resolves.toBe("題名1 - 海外news要約byずんだ");
  });

  it("404なら「記事が見つかりません - 海外news要約byずんだ」(失敗)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 404 }));
    await expect(getArticleSummaryTitle("a1")).resolves.toBe("記事が見つかりません - 海外news要約byずんだ");
  });

  it("取得に失敗したら、例外を投げず「海外news要約byずんだ」(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    await expect(getArticleSummaryTitle("a1")).resolves.toBe("海外news要約byずんだ");
  });
});
