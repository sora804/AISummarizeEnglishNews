import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
// 一覧は取得が終わらない(待ち続ける)状態にして、読み込み中の表示を確かめる
vi.mock("@/components/ArticleList", () => ({
  ArticleList: () => {
    throw new Promise(() => {});
  },
}));

import Home from "@/app/page";

afterEach(() => cleanup());

describe("Home_test", () => {
  it("見出しを出す(成功)", () => {
    render(<Home />);
    expect(screen.getByRole("heading", { level: 1, name: "海外news要約byずんだ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "海外news要約byずんだ" }).getAttribute("href")).toBe("/");
  });

  it("一覧の取得中は「読み込み中…」を出す(失敗側の待ち状態)", () => {
    render(<Home />);
    expect(screen.getByText("読み込み中…")).toBeTruthy();
  });
});
