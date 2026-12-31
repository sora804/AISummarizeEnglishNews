import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink }));

import { LinkButton } from "@/components/LinkButton";

afterEach(cleanup);

describe("LinkButton_test", () => {
  it("渡した href と文字のリンクを出し、ボタンの見た目のクラスが付く(成功)", () => {
    render(<LinkButton href="/x">押す</LinkButton>);
    const link = screen.getByRole("link", { name: "押す" });
    expect(link.getAttribute("href")).toBe("/x");
    expect(link.className).toContain("button");
  });

  it("href が空なら、リンクを出さない(失敗側)", () => {
    render(<LinkButton href="">押す</LinkButton>);
    expect(screen.queryByRole("link")).toBeNull();
  });
});
