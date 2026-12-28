import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));

import { ArticleCard } from "@/components/ArticleCard";
import { ARTICLES, FETCHED_AT_TEXT } from "./fixtures";

afterEach(() => cleanup());

describe("ArticleCard_test", () => {
  it("題名・取得日時・要約・元ソースへのリンクを出す(成功)", () => {
    render(<ArticleCard article={ARTICLES[0]} />);

    expect(screen.getByRole("heading", { name: "題名1" })).toBeTruthy();
    expect(screen.getByText(`取得 ${FETCHED_AT_TEXT}`)).toBeTruthy();
    expect(screen.getByText("要約1")).toBeTruthy();
    expect(screen.getByRole("link", { name: "元ソースを見る" }).getAttribute("href")).toBe("/articles/a1");
  });

  it("長い題名でも日時が出る(失敗側)", () => {
    const longTitle = "とても長い題名".repeat(30);
    render(<ArticleCard article={{ ...ARTICLES[0], title: longTitle }} />);
    expect(screen.getByText(`取得 ${FETCHED_AT_TEXT}`)).toBeTruthy();
  });
});
