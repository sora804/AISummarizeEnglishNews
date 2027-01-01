import Link from "next/link";
import type { ReactNode } from "react";
import styles from "./LinkButton.module.css";

/**
 * ボタンに見えるリンク(見た目は LinkButton.module.css。SourceLink、BackToTopLink、BackToSummaryLink が使う)
 * @param props.href: リンク先
 * @param props.children: リンクの中身(文字)
 * @return リンクの要素。href が空なら何も出さない(null)
 */
export function LinkButton({ href, children }: { href: string; children: ReactNode }) {
  // 行き先が無いリンクは、押しても何も起きないので出さない
  if (!href) return null;

  // 見た目はクラスで決め、リンク先と中身は渡されたものをそのまま使う
  return (
    <Link href={href} className={styles.button}>
      {children}
    </Link>
  );
}
