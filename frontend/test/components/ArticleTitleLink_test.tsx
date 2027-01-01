import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkStatus, MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));

import { ArticleTitleLink } from "@/components/ArticleTitleLink";

afterEach(() => {
  cleanup();
  linkStatus.pending = false;
});

describe("ArticleTitleLink_test", () => {
  it("移動中でなければ題名だけで、行き先は /articles/{id}(成功)", () => {
    render(<ArticleTitleLink id="a1" title="題名1" />);
    const link = screen.getByRole("link", { name: "題名1" });
    expect(link.getAttribute("href")).toBe("/articles/a1");
    expect(screen.queryByText("読み込み中…")).toBeNull();
  });

  it("id に記号が混ざっても、エンコードして別のURLにしない(失敗の防止)", () => {
    render(<ArticleTitleLink id="a/b?c" title="題名1" />);
    expect(screen.getByRole("link").getAttribute("href")).toBe("/articles/a%2Fb%3Fc");
  });

  it("移動中(pending)なら、題名を残したまま「読み込み中…」を足す(失敗側の待ち状態)", () => {
    linkStatus.pending = true;
    render(<ArticleTitleLink id="a1" title="題名1" />);
    expect(screen.getByRole("link").textContent).toContain("題名1");
    expect(screen.getByText("読み込み中…")).toBeTruthy();
  });
});
