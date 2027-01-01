import { describe, expect, it } from "vitest";
import {
  FAKE_ARTICLE,
  FAKE_NEXT_ARTICLE,
  HTTP_NOT_FOUND,
  HTTP_OK,
  SCREEN_PAGES,
  SCREEN_WIDTHS,
  buildFakeResponse,
  buildShotPlan,
} from "@/scripts/screenPlan.mjs";

// .mjs は型の検査の対象外なので、テストで使う形だけ書く
type Shot = { page: string; width: number; path: string; fileName: string };

describe("buildShotPlan_test", () => {
  it("3ページ × 2幅 = 6枚を、重ならないファイル名で作る(成功)", () => {
    const plan = buildShotPlan();

    expect(plan).toHaveLength(SCREEN_PAGES.length * SCREEN_WIDTHS.length);
    expect(new Set(plan.map((shot: Shot) => shot.fileName)).size).toBe(plan.length);
  });

  it("要約のページのスマホ幅は、パス・幅・ファイル名が合っている(成功)", () => {
    expect(buildShotPlan()).toContainEqual({
      page: "summary",
      width: 375,
      path: "/articles/a1",
      fileName: "summary-sp.png",
    });
  });

  it("480px以上と480px未満の両方の幅を含む(失敗の防止: スマホの確認漏れ)", () => {
    const widths = buildShotPlan().map((shot: Shot) => shot.width);
    expect(widths.some((width: number) => width >= 480)).toBe(true);
    expect(widths.some((width: number) => width < 480)).toBe(true);
  });
});

describe("buildFakeResponse_test", () => {
  it("/articles は、偽の記事と次の記事の一覧(4項目ずつ、この順)を返す(成功: 次の記事を撮るため)", () => {
    const { id, title, summarizedBody, fetchedAt } = FAKE_ARTICLE;
    expect(buildFakeResponse("/articles")).toEqual({
      status: HTTP_OK,
      body: [{ id, title, summarizedBody, fetchedAt }, FAKE_NEXT_ARTICLE],
    });
  });

  it("次の記事は、偽の記事と id が違う(失敗の防止: 同じ id だと次の記事にならない)", () => {
    expect(FAKE_NEXT_ARTICLE.id).not.toBe(FAKE_ARTICLE.id);
  });

  it("/articles/a1 は、記事1件(5項目)を返す(成功)", () => {
    expect(buildFakeResponse("/articles/a1")).toEqual({ status: HTTP_OK, body: FAKE_ARTICLE });
  });

  it("偽の記事の要約は2段落ある(成功: 段落の間を撮るため)", () => {
    expect(FAKE_ARTICLE.summarizedBody.split(/\n+/)).toHaveLength(2);
  });

  it.each([
    ["無いid", "/articles/zzz"],
    ["知らないパス", "/unknown"],
  ])("%s は 404 と {detail: not found} を返す(失敗)", (_name, path) => {
    expect(buildFakeResponse(path)).toEqual({ status: HTTP_NOT_FOUND, body: { detail: "not found" } });
  });
});
