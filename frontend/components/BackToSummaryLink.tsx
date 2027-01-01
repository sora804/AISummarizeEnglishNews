import { LinkButton } from "./LinkButton";

/**
 * 「要約に戻る」のリンク(ブラウザの「戻る」ではなく、その記事の要約のページ /articles/{id} へ移る)
 * @param props.id: 記事のid
 * @return リンクの要素
 */
export function BackToSummaryLink({ id }: { id: string }) {
  // ブックマークから来ても、前に見ていた別のサイトへ行かないよう、要約のページへのリンクにする
  return <LinkButton href={`/articles/${encodeURIComponent(id)}`}>要約に戻る</LinkButton>;
}
