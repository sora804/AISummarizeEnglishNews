import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("next/server", () => ({ connection: async () => {} }));

import { ArticleCard } from "@/components/ArticleCard";
import { ArticleList, ArticleListView, EMPTY_MESSAGE, ERROR_MESSAGE } from "@/components/ArticleList";

const ARTICLES = [
  { id: "a1", title: "題名1", summarizedBody: "要約1" },
  { id: "a2", title: "題名2", summarizedBody: "要約2" },
];

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("ArticleCard", () => {
  it("題名と要約を表示する(成功)", () => {
    render(<ArticleCard article={ARTICLES[0]} />);
    expect(screen.getByRole("heading", { name: "題名1" })).toBeTruthy();
    expect(screen.getByText("要約1")).toBeTruthy();
  });
});

describe("ArticleListView", () => {
  it("記事を件数分表示する(成功)", () => {
    render(<ArticleListView articles={ARTICLES} />);
    expect(screen.getAllByRole("article")).toHaveLength(ARTICLES.length);
  });

  it("0件なら案内文を出す(失敗側)", () => {
    render(<ArticleListView articles={[]} />);
    expect(screen.getByText(EMPTY_MESSAGE)).toBeTruthy();
  });
});

describe("ArticleList", () => {
  it("取得できたら一覧を表示する(成功)", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: true, json: async () => ARTICLES }));
    render(await ArticleList());
    expect(screen.getAllByRole("article")).toHaveLength(ARTICLES.length);
  });

  it("取得に失敗したら固定のエラー文を出し、詳細は出さない(失敗)", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue({ ok: false, status: 500 }));
    render(await ArticleList());
    expect(screen.getByRole("alert").textContent).toBe(ERROR_MESSAGE);
  });
});
