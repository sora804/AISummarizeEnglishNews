import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

// lib の関数の名前(表示専用の部品が呼んではいけないもの)
const LIB_FUNCTION_NAMES = [
  "getApiBaseUrl",
  "fetchArticles",
  "parseArticles",
  "isArticle",
  "formatFetchedAt",
  "fetchArticleDetail",
  "parseArticleDetail",
  "isArticleDetail",
  "isValidDateText",
  "splitParagraphs",
  "findNextArticle",
];

// 表示専用の部品と、その部品があるファイル(依存ルール3)
const DISPLAY_ONLY_COMPONENTS = [
  { name: "ArticleCard", path: "components/ArticleCard.tsx" },
  { name: "ArticleHeader", path: "components/ArticleHeader.tsx" },
  { name: "ArticleListView", path: "components/ArticleList.tsx" },
  { name: "ArticleSummaryView", path: "components/ArticleSummaryLoader.tsx" },
  { name: "ArticleSourceView", path: "components/ArticleSourceLoader.tsx" },
  { name: "NextArticleView", path: "components/NextArticle.tsx" },
];

// import 文の取り込み元を、ファイルの中身から集める
function readImports(path: string): string[] {
  const source = readFileSync(path, "utf-8");
  return [...source.matchAll(/^import\s+(type\s+)?[\s\S]*?from\s+["']([^"']+)["']/gm)].map(
    (match) => `${match[1] ? "type " : ""}${match[2]}`,
  );
}

// 部品1つの中身(export function から、次の export まで)を取り出す
function readComponentBody(path: string, name: string): string {
  const source = readFileSync(path, "utf-8");
  const start = source.indexOf(`export function ${name}(`);
  if (start < 0) throw new Error(`${path} に ${name} がありません`);
  const next = source.indexOf("\nexport ", start + 1);
  return source.slice(start, next < 0 ? undefined : next);
}

describe("dependencyRule_test", () => {
  it("lib は React と Next.js を import しない(成功)", () => {
    const imports = readImports("lib/articles.ts");
    expect(imports.filter((name) => /react|next/.test(name))).toEqual([]);
  });

  it.each(DISPLAY_ONLY_COMPONENTS)("表示専用の部品 $name は lib の関数を呼ばない(失敗の防止)", ({ name, path }) => {
    const body = readComponentBody(path, name);
    expect(LIB_FUNCTION_NAMES.filter((fn) => new RegExp(`\\b${fn}\\(`).test(body))).toEqual([]);
  });

  it.each(["components/ArticleCard.tsx", "components/ArticleHeader.tsx", "components/NextArticle.tsx"])(
    "表示専用の部品だけのファイル %s は lib から型だけを import する(失敗の防止)",
    (path) => {
      const imports = readImports(path);
      expect(imports.filter((name) => name.endsWith("@/lib/articles") && !name.startsWith("type "))).toEqual([]);
    },
  );
});
