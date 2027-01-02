import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import ArticleNotFound from "@/app/articles/[id]/not-found";

afterEach(() => cleanup());

describe("ArticleNotFound_test", () => {
  it("案内文と、トップページへのリンクを出す(成功)", () => {
    render(<ArticleNotFound />);
    expect(screen.getByText("記事が見つかりません。記事は、要約から48時間たつと削除されます。")).toBeTruthy();
    expect(screen.getByRole("link", { name: "トップページに戻る" }).getAttribute("href")).toBe("/");
  });

  it("見出しも出す(画面の枠が消えないこと)(失敗側)", () => {
    render(<ArticleNotFound />);
    expect(screen.getByRole("heading", { level: 1, name: "海外news要約byずんだ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "海外news要約byずんだ" }).getAttribute("href")).toBe("/");
  });

  it("案内文には、0件・エラーの見た目を付けない(普通の文のまま)(失敗側)", () => {
    render(<ArticleNotFound />);
    expect(screen.getByText("記事が見つかりません。記事は、要約から48時間たつと削除されます。").className).not.toContain("status");
  });
});
