import Link from "next/link";
import { SITE_TITLE } from "./siteTitle";
import styles from "./SiteHeading.module.css";

/**
 * 見出し「海外ニュース要約」。トップページ(/)へのリンクにする(見た目は変えない)
 * @return 見出しの要素
 */
export function SiteHeading() {
  // 多くのサイトと同じく、題字を押すとトップへ戻れるようにする(見た目は globals.css の a の指定で、普通の文字のまま)
  return (
    <h1 className={styles.heading}>
      <Link href="/" className={styles.link}>
        {SITE_TITLE}
      </Link>
    </h1>
  );
}
