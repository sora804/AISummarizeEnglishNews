import type { ReactNode } from "react";
import styles from "./StatusMessage.module.css";

/**
 * 0件・エラーの文を、状態の知らせだと分かる見た目(左の線)で出す
 * @param props.children: 出す文
 * @param props.role: エラーのときだけ "alert"。0件では渡さない
 * @return 文の要素
 */
export function StatusMessage({ children, role }: { children: ReactNode; role?: "alert" }) {
  // 0件は異常ではないので、role を渡されたときだけ読み上げソフトに割り込ませる
  return (
    <p role={role} className={styles.status}>
      {children}
    </p>
  );
}
