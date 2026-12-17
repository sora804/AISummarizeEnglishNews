import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

// テストファイルは対象と同じ場所に「元のファイル名_test」で置く(CLAUDE.mdと設計書の規則に合わせる)
export default defineConfig({
  plugins: [react()],
  test: {
    environment: "jsdom",
    include: ["**/*_test.{ts,tsx}"],
    exclude: ["node_modules/**", ".next/**"],
  },
  resolve: {
    alias: { "@": fileURLToPath(new URL(".", import.meta.url)) },
  },
});
