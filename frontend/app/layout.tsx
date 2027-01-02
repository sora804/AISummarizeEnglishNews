import type { Metadata } from "next";
import { M_PLUS_Rounded_1c } from "next/font/google";
import { SITE_TITLE } from "@/components/siteTitle";
import "./globals.css";

// 記事の題名用の丸ゴシック。ビルド時に取り込み、配信は自分のサーバーから行う
const roundedFont = M_PLUS_Rounded_1c({
  weight: "700",
  subsets: ["latin"],
  variable: "--font-rounded",
  preload: false,
});

export const metadata: Metadata = {
  title: SITE_TITLE,
  description: "海外の経済・政治ニュースを日本語の要約で読む",
};

/**
 * 全画面共通のHTMLの骨組み
 * @param props.children: 各画面の中身
 * @return html と body の要素
 */
export default function RootLayout({ children }: LayoutProps<"/">) {
  // 画面の言語は日本語(英語の本文だけ、部品の側で lang="en" にする)
  return (
    <html lang="ja">
      <body className={roundedFont.variable}>{children}</body>
    </html>
  );
}
