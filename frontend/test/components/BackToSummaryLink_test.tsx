import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink }));

import { BackToSummaryLink } from "@/components/BackToSummaryLink";

afterEach(() => cleanup());

describe("BackToSummaryLink_test", () => {
  it("「要約に戻る」で、行き先はその記事の要約のページ(成功)", () => {
    render(<BackToSummaryLink id="a1" />);
    expect(screen.getByRole("link", { name: "要約に戻る" }).getAttribute("href")).toBe("/articles/a1");
  });

  it("LinkButton と同じ、ボタンの見た目のクラスが付く(成功)", () => {
    render(<BackToSummaryLink id="a1" />);
    expect(screen.getByRole("link", { name: "要約に戻る" }).className).toContain("button");
  });

  it("id に記号が混ざっても、エンコードして別のURLにしない(失敗の防止)", () => {
    render(<BackToSummaryLink id="a/b?c" />);
    expect(screen.getByRole("link", { name: "要約に戻る" }).getAttribute("href")).toBe("/articles/a%2Fb%3Fc");
  });
});
