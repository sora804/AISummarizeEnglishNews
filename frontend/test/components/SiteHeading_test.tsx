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

  it("リンクの中に、ロゴの画像を出す。代替テキストはサイト名で、元の大きさが付く(成功)", () => {
    render(<SiteHeading />);
    const logo = screen.getByRole("img", { name: SITE_TITLE });
    const link = screen.getByRole("link", { name: SITE_TITLE });
    expect(link.contains(logo)).toBe(true);
    expect(decodeURIComponent(logo.getAttribute("src") ?? "")).toContain("/images/logo.png");
    expect(logo.getAttribute("width")).toBe("1276");
    expect(logo.getAttribute("height")).toBe("270");
  });

  it("画像は1つだけで、文字のサイト名は見出しの中に重ねて出さない(失敗側)", () => {
    render(<SiteHeading />);
    expect(screen.getAllByRole("img")).toHaveLength(1);
    // 見出しの文字(テキスト)としては出さない。名前は画像の代替テキストだけ
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("");
  });
});
