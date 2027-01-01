import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkStatus, MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));

import { ArticleCard } from "@/components/ArticleCard";
import { ARTICLES, FETCHED_AT_TEXT } from "./fixtures";

afterEach(() => {
  cleanup();
  linkStatus.pending = false;
});

describe("ArticleCard_test", () => {
  it("題名(要約のページへのリンク)・取得日時・要約を出す(成功)", () => {
    render(<ArticleCard article={ARTICLES[0]} />);

    expect(screen.getByRole("heading", { name: "題名1" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "題名1" }).getAttribute("href")).toBe("/articles/a1");
    expect(screen.getByText(FETCHED_AT_TEXT)).toBeTruthy();
    expect(screen.getByText("要約1")).toBeTruthy();
  });

  it("ボタン(元ソースを見る)は置かない。リンクは題名の1つだけ(失敗の防止)", () => {
    render(<ArticleCard article={ARTICLES[0]} />);
    expect(screen.queryByRole("link", { name: "元ソースを見る" })).toBeNull();
    expect(screen.getAllByRole("link")).toHaveLength(1);
  });

  it("長い題名でも日時が出る(失敗側)", () => {
    const longTitle = "とても長い題名".repeat(30);
    render(<ArticleCard article={{ ...ARTICLES[0], title: longTitle }} />);
    expect(screen.getByText(FETCHED_AT_TEXT)).toBeTruthy();
  });
});
