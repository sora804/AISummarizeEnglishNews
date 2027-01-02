import Image from "next/image";
import Link from "next/link";
import { SITE_TITLE } from "./siteTitle";
import styles from "./SiteHeading.module.css";

// ロゴの画像(public/images/logo.png)の場所と、元の大きさ(ピクセル)。6screen-design.md の3章
const LOGO_IMAGE_PATH = "/images/logo.png";
const LOGO_SOURCE_WIDTH = 1276;
const LOGO_SOURCE_HEIGHT = 270;

/**
 * 見出し(h1)。ロゴの画像を、トップページ(/)へのリンクにして出す
 * @return 見出しの要素
 */
export function SiteHeading() {
  // 多くのサイトと同じく、題字を押すとトップへ戻れるようにする。画像の代替テキストは、サイト名にする
  // 表示の幅は CSS(SiteHeading.module.css)で決める。ページを開いて最初に見える所なので、先に読み込む(priority)
  return (
    <h1 className={styles.heading}>
      <Link href="/" className={styles.link}>
        <Image
          src={LOGO_IMAGE_PATH}
          alt={SITE_TITLE}
          width={LOGO_SOURCE_WIDTH}
          height={LOGO_SOURCE_HEIGHT}
          priority
          className={styles.logo}
        />
      </Link>
    </h1>
  );
}
