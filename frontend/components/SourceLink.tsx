"use client";

import { useLinkStatus } from "next/link";
import { LinkButton } from "./LinkButton";

/**
 * リンクの文字。移動している間は「読み込み中…」にする(useLinkStatus は Link の中でしか使えない)
 * @return リンクの文字
 */
function SourceLinkText() {
  // 移動中かどうかで、文字を切り替える
  const { pending } = useLinkStatus();
  return pending ? "読み込み中…" : "元ソースを見る";
}

/**
 * 「元ソースを見る」のリンク(/articles/{id}/source へ)。移動している間は「読み込み中…」を出す
 * @param props.id: 記事のid
 * @return リンクの要素
 */
export function SourceLink({ id }: { id: string }) {
  // id に記号が混ざっても別のURLにならないよう、エンコードしてから入れる
  return (
    <LinkButton href={`/articles/${encodeURIComponent(id)}/source`}>
      <SourceLinkText />
    </LinkButton>
  );
}
