import { LinkButton } from "./LinkButton";

/**
 * 「トップページに戻る」のリンク(ブラウザの「戻る」ではなく、/ へ移る)
 * @return リンクの要素
 */
export function BackToTopLink() {
  // ブックマークから来ても、前に見ていた別のサイトへ行かないよう、/ へのリンクにする
  return <LinkButton href="/">トップページに戻る</LinkButton>;
}
