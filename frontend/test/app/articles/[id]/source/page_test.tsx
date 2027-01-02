import { readFileSync } from "node:fs";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
vi.mock("@/components/ArticleSourceLoader", () => ({
  ArticleSourceLoader: ({ id }: { id: string }) => <p>loader:{id}</p>,
  getArticleSourceTitle: async (id: string) => `title:${id}`,
}));

import ArticleSourcePage, { generateMetadata } from "@/app/articles/[id]/source/page";

afterEach(() => cleanup());

describe("ArticleSourcePage_test", () => {
  it("見出しを出し、params の id を ArticleSourceLoader に渡す(成功)", async () => {
    render(await ArticleSourcePage({ params: Promise.resolve({ id: "a1" }) }));
    expect(screen.getByRole("heading", { level: 1, name: "海外news要約byずんだ" })).toBeTruthy();
    expect(screen.getByRole("link", { name: "海外news要約byずんだ" }).getAttribute("href")).toBe("/");
    expect(screen.getByText("loader:a1")).toBeTruthy();
  });

  it("Suspense で包まない(読み込み中はボタンに出すため)(失敗の防止)", () => {
    const source = readFileSync("app/articles/[id]/source/page.tsx", "utf-8");
    // コメントの文字には反応せず、import とタグだけを見る
    expect(source).not.toMatch(/import[^;]*\bSuspense\b|<Suspense/);
  });
});

describe("generateMetadata_test", () => {
  it("title に、params の id で作ったタブの題名を入れる(成功)", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ id: "a1" }) });
    expect(metadata.title).toBe("title:a1");
  });

  it("別の id なら、その id の題名になる(取り違えの防止)", async () => {
    const metadata = await generateMetadata({ params: Promise.resolve({ id: "b2" }) });
    expect(metadata.title).toBe("title:b2");
  });
});
