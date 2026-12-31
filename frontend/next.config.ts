import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // 開発中に画面の左下に出る Next.js のアイコンを消す(本番には出ないので、開発時の見た目だけの設定)
  devIndicators: false,
};

export default nextConfig;
