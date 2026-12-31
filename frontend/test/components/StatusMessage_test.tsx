import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { StatusMessage } from "@/components/StatusMessage";

afterEach(cleanup);

describe("StatusMessage_test", () => {
  it("渡した文を、状態の見た目のクラス付きで出す(成功)", () => {
    render(<StatusMessage>お知らせ</StatusMessage>);
    expect(screen.getByText("お知らせ").className).toContain("status");
  });

  it("role に alert を渡すと、alert として出す(成功)", () => {
    render(<StatusMessage role="alert">エラー</StatusMessage>);
    expect(screen.getByRole("alert").textContent).toBe("エラー");
  });

  it("role を渡さなければ、alert にしない(0件を読み上げで割り込ませない)(失敗側)", () => {
    render(<StatusMessage>まだ記事がありません</StatusMessage>);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.getByText("まだ記事がありません").getAttribute("role")).toBeNull();
  });
});
