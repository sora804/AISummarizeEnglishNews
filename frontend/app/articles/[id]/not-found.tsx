import { SITE_TITLE } from "@/components/siteTitle";
import { BackToTopLink } from "@/components/BackToTopLink";
import styles from "../../page.module.css";

// 記事が見つからないときの案内文(削除済みは普通に起きるので、理由を伝える)
export const NOT_FOUND_MESSAGE = "記事が見つかりません。記事は、要約から48時間たつと削除されます。";

/**
 * 元ソースが見つからないときの画面(notFound() が呼ばれたときに出る)
 * @return 案内文と「トップページに戻る」の要素
 */
export default function ArticleNotFound() {
  // 削除済みは普通に起きるので、理由と、次にすることを伝える
  return (
    <main className={styles.main}>
      <h1 className={styles.heading}>{SITE_TITLE}</h1>
      <p className={styles.message}>{NOT_FOUND_MESSAGE}</p>
      <BackToTopLink />
    </main>
  );
}
