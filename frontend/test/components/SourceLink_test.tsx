import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { linkStatus, MockLink, useMockLinkStatus } from "./nextLinkMock";
vi.mock("next/link", () => ({ default: MockLink, useLinkStatus: useMockLinkStatus }));

import { SourceLink } from "@/components/SourceLink";

afterEach(() => {
  cleanup();
  linkStatus.pending = false;
});

describe("SourceLink_test", () => {
  it("移動中でなければ「元ソースを見る」で、行き先は /articles/{id}/source(成功)", () => {
    render(<SourceLink id="a1" />);
    const link = screen.getByRole("link", { name: "元ソースを見る" });
    expect(link.getAttribute("href")).toBe("/articles/a1/source");
  });

  it("LinkButton と同じ、ボタンの見た目のクラスが付く(成功)", () => {
    render(<SourceLink id="a1" />);
    expect(screen.getByRole("link", { name: "元ソースを見る" }).className).toContain("button");
  });

  it("移動中(pending)なら「読み込み中…」(失敗側の待ち状態)", () => {
    linkStatus.pending = true;
    render(<SourceLink id="a1" />);
    expect(screen.getByRole("link", { name: "読み込み中…" })).toBeTruthy();
  });
});
