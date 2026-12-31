import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink }));

import { BackToTopLink } from "@/components/BackToTopLink";

afterEach(cleanup);

describe("BackToTopLink_test", () => {
  it("「トップページに戻る」で、行き先は /(成功)", () => {
    render(<BackToTopLink />);
    const link = screen.getByRole("link", { name: "トップページに戻る" });
    expect(link.getAttribute("href")).toBe("/");
  });

  it("LinkButton と同じ、ボタンの見た目のクラスが付く(成功)", () => {
    render(<BackToTopLink />);
    expect(screen.getByRole("link", { name: "トップページに戻る" }).className).toContain("button");
  });
});
