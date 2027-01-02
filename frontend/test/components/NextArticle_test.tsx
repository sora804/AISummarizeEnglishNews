import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));

import { NEXT_ARTICLE_LABEL, NextArticleView } from "@/components/NextArticle";
import { ARTICLES, FETCHED_AT, FETCHED_AT_TEXT } from "./fixtures";

afterEach(() => {
  cleanup();
});

describe("NextArticleView_test", () => {
  it("「次の記事」・題名のリンク・日時が、この順で出る。区切り線は出ない(成功)", () => {
    render(<NextArticleView article={ARTICLES[1]} />);

    const order = [
      screen.getByText(NEXT_ARTICLE_LABEL),
      screen.getByRole("link", { name: "題名2" }),
      screen.getByText(FETCHED_AT_TEXT),
    ];
    expect(screen.queryByRole("separator")).toBeNull();
    order.slice(1).forEach((element, index) => {
      expect(order[index].compareDocumentPosition(element) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    });
  });

  it("ラベルの文言は「次の記事」(成功)", () => {
    expect(NEXT_ARTICLE_LABEL).toBe("次の記事");
  });

  it("題名のリンク先は、次の記事の要約のページ。日時は time タグ(成功)", () => {
    render(<NextArticleView article={ARTICLES[1]} />);

    expect(screen.getByRole("link", { name: "題名2" }).getAttribute("href")).toBe("/articles/a2");
    expect(screen.getByText(FETCHED_AT_TEXT).closest("time")?.getAttribute("datetime")).toBe(FETCHED_AT);
  });

  it("要約の1行は出さない(失敗)", () => {
    render(<NextArticleView article={ARTICLES[1]} />);
    expect(screen.queryByText("要約2")).toBeNull();
  });
});
