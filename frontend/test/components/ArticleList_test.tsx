import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/cache", () => ({ cacheLife: () => {} }));
vi.mock("next/server", () => ({ connection: async () => {} }));
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));

import { ArticleList, ArticleListView, EMPTY_MESSAGE, ERROR_MESSAGE } from "@/components/ArticleList";
import { API_ARTICLES, ARTICLES, FETCHED_AT_TEXT } from "./fixtures";

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ArticleListView_test", () => {
  it("記事を件数分表示する(成功)", () => {
    render(<ArticleListView articles={ARTICLES} />);
    expect(screen.getAllByRole("article")).toHaveLength(ARTICLES.length);
  });

  it("0件なら案内文を出す(失敗側)", () => {
    render(<ArticleListView articles={[]} />);
    expect(screen.getByText(EMPTY_MESSAGE)).toBeTruthy();
  });

  it("0件の案内文は、状態の見た目で出し、alert にしない(失敗側)", () => {
    render(<ArticleListView articles={[]} />);
    expect(screen.getByText(EMPTY_MESSAGE).className).toContain("status");
    expect(screen.queryByRole("alert")).toBeNull();
  });
});

describe("ArticleList_test", () => {
  it("取得できたら、整形済みの日時つきで一覧を表示する(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => API_ARTICLES }));
    render(await ArticleList());
    expect(screen.getAllByRole("article")).toHaveLength(ARTICLES.length);
    expect(screen.getAllByText(FETCHED_AT_TEXT)).toHaveLength(ARTICLES.length);
  });

  it("取得に失敗したら固定のエラー文を出し、詳細は出さない(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    render(await ArticleList());
    expect(screen.getByRole("alert").textContent).toBe(ERROR_MESSAGE);
    expect(screen.getByRole("alert").className).toContain("status");
  });
});
