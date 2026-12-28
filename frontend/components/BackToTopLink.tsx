import Link from "next/link";
import styles from "./LinkButton.module.css";

/**
 * 「トップページに戻る」のリンク(ブラウザの「戻る」ではなく、/ へ移る)
 * @return リンクの要素
 */
export function BackToTopLink() {
  // ブックマークから来ても、前に見ていた別のサイトへ行かないよう、/ へのリンクにする
  return (
    <Link href="/" className={styles.button}>
      トップページに戻る
    </Link>
  );
}
