import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { ArticleHeader } from "@/components/ArticleHeader";
import { FETCHED_AT, FETCHED_AT_TEXT } from "./fixtures";

afterEach(() => cleanup());

describe("ArticleHeader_test", () => {
  it("題名と、「取得」付きの整形済みの日時を time タグで出す(成功)", () => {
    const { container } = render(<ArticleHeader title="題名" fetchedAt={FETCHED_AT} fetchedAtText={FETCHED_AT_TEXT} />);

    expect(screen.getByRole("heading", { name: "題名" })).toBeTruthy();
    const time = container.querySelector("time");
    expect(time?.getAttribute("datetime")).toBe(FETCHED_AT);
    expect(time?.textContent).toBe(`取得 ${FETCHED_AT_TEXT}`);
  });

  it("長い題名でも日時が出る(失敗側)", () => {
    const longTitle = "とても長い題名".repeat(30);
    const { container } = render(<ArticleHeader title={longTitle} fetchedAt={FETCHED_AT} fetchedAtText={FETCHED_AT_TEXT} />);

    expect(screen.getByRole("heading", { name: longTitle })).toBeTruthy();
    expect(container.querySelector("time")?.textContent).toBe(`取得 ${FETCHED_AT_TEXT}`);
  });
});
