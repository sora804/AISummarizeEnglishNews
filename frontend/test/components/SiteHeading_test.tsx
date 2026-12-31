import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MockLink } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink }));

import { SiteHeading } from "@/components/SiteHeading";
import { SITE_TITLE } from "@/components/siteTitle";

afterEach(cleanup);

describe("SiteHeading_test", () => {
  it("見出し(h1)の中に、サイト名のトップページへのリンクを出す(成功)", () => {
    render(<SiteHeading />);
    const heading = screen.getByRole("heading", { level: 1, name: SITE_TITLE });
    const link = screen.getByRole("link", { name: SITE_TITLE });
    expect(heading.contains(link)).toBe(true);
    expect(link.getAttribute("href")).toBe("/");
  });

  it("見出しは1つだけで、ボタンの見た目のクラスは付かない(見た目を変えない)(失敗側)", () => {
    render(<SiteHeading />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    expect(screen.getByRole("link", { name: SITE_TITLE }).className).not.toContain("button");
  });
});
