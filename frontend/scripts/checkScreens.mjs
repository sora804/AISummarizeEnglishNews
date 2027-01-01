// 画面を撮影し、画像とブラウザが計算したスタイルを screenshots/ に書き出す(5how-to-code.md の「撮影の仕組み」)
import { spawn, execSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright";
import { buildFakeResponse, buildShotPlan } from "./screenPlan.mjs";

// frontend のフォルダと、書き出し先
const FRONTEND_DIR = join(dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_DIR = join(FRONTEND_DIR, "screenshots");

// 偽のAPIと next dev のポート(普段の開発の 8000・3000 と重ならないようにする)
const FAKE_API_PORT = 18765;
const APP_PORT = 13100;
// localhost にする(Next.js は 127.0.0.1 からの開発用の通信を、別の接続元として止めるため)
const APP_URL = `http://localhost:${APP_PORT}`;

// next dev の起動を待つ上限と、確かめる間隔(初回のコンパイルに時間がかかるため長めにする)
const APP_START_TIMEOUT_MS = 120000;
const APP_POLL_INTERVAL_MS = 1000;

// 撮影するときの画面の高さ(全体を撮るので、最初の表示の高さだけ決める)
const VIEWPORT_HEIGHT = 800;

// styles.json に書く要素(6screen-design.md の確認に使うもの)
const STYLE_TARGETS = {
  heading: "h1",
  title: "h2",
  time: "time",
  divider: "hr",
  article: "main section",
  paragraphs: "main section p",
  buttons: "main section a",
};

// styles.json に書くスタイルの項目
const STYLE_PROPERTIES = [
  "fontSize",
  "lineHeight",
  "fontFamily",
  "fontWeight",
  "color",
  "backgroundColor",
  "marginTop",
  "marginBottom",
  "paddingTop",
  "paddingRight",
  "borderTopWidth",
  "borderTopColor",
  "maxWidth",
];

/**
 * 偽のAPIを起動する
 * @return 起動した http.Server
 */
function startFakeApi() {
  // パスから応答を決めて、JSONで返す
  const server = createServer((request, response) => {
    const { status, body } = buildFakeResponse(new URL(request.url, "http://localhost").pathname);
    response.writeHead(status, { "Content-Type": "application/json" });
    response.end(JSON.stringify(body));
  });
  server.listen(FAKE_API_PORT, "127.0.0.1");
  return server;
}

/**
 * 偽のAPIにつなぐ next dev を起動する
 * @return 起動した子プロセス
 */
function startApp() {
  // npx を通さず next を直接起動する(Windows でも同じ書き方で動かすため)
  const nextBin = join(FRONTEND_DIR, "node_modules", "next", "dist", "bin", "next");
  return spawn(process.execPath, [nextBin, "dev", "-p", String(APP_PORT)], {
    cwd: FRONTEND_DIR,
    env: { ...process.env, API_BASE_URL: `http://127.0.0.1:${FAKE_API_PORT}` },
    // エラーだけ画面に出す(起動に失敗したとき、原因が分かるようにするため)
    stdio: ["ignore", "ignore", "inherit"],
  });
}

/**
 * next dev がトップページを返すまで待つ
 * @param app: 起動した next dev の子プロセス
 * @return 応答したら解決する Promise。上限を過ぎるか、next dev が終了したら例外
 */
async function waitForApp(app) {
  // 決まった間隔で、上限の時間まで確かめる。next dev が先に終わったら、待たずに失敗にする
  const deadline = Date.now() + APP_START_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (app.exitCode !== null) throw new Error(`next dev が起動中に終了しました(終了コード ${app.exitCode})`);
    const ok = await fetch(APP_URL).then((response) => response.ok, () => false);
    if (ok) return;
    await new Promise((resolve) => setTimeout(resolve, APP_POLL_INTERVAL_MS));
  }
  throw new Error(`next dev が ${APP_START_TIMEOUT_MS}ms 以内に起動しませんでした`);
}

/**
 * 開いているページから、決めた要素の計算済みスタイルと大きさを集める
 * @param page: Playwright のページ
 * @return 要素名ごとの、スタイルと大きさの配列
 */
function collectStyles(page) {
  // ブラウザの中で計算値を読む(関数はブラウザ側で動く)
  return page.evaluate(
    ({ targets, properties }) =>
      Object.fromEntries(
        Object.entries(targets).map(([name, selector]) => [
          name,
          [...document.querySelectorAll(selector)].map((element) => {
            const style = getComputedStyle(element);
            const rect = element.getBoundingClientRect();
            return {
              text: element.textContent.slice(0, 20),
              top: Math.round(rect.top + window.scrollY),
              left: Math.round(rect.left),
              width: Math.round(rect.width),
              height: Math.round(rect.height),
              ...Object.fromEntries(properties.map((property) => [property, style[property]])),
            };
          }),
        ]),
      ),
    { targets: STYLE_TARGETS, properties: STYLE_PROPERTIES },
  );
}

/**
 * 撮影の計画どおりに撮り、画像とスタイルを書き出す
 * @param browser: Playwright のブラウザ
 * @return すべて撮り終えたら解決する Promise
 */
async function takeShots(browser) {
  // 1枚ずつ、幅を合わせて開き、全体を撮ってスタイルを集める
  const styles = {};
  for (const shot of buildShotPlan()) {
    const page = await browser.newPage({ viewport: { width: shot.width, height: VIEWPORT_HEIGHT } });
    await page.goto(`${APP_URL}${shot.path}`, { waitUntil: "networkidle", timeout: APP_START_TIMEOUT_MS });
    await page.screenshot({ path: join(OUTPUT_DIR, shot.fileName), fullPage: true });
    styles[shot.fileName] = await collectStyles(page);
    await page.close();
  }

  // スタイルは1つのファイルにまとめる
  writeFileSync(join(OUTPUT_DIR, "styles.json"), JSON.stringify(styles, null, 2));
}

/**
 * 偽のAPIと next dev を起動して撮影し、最後に両方を止める
 * @return 終わったら解決する Promise
 */
async function checkScreens() {
  // 起動: 書き出し先を作り、偽のAPIとアプリを立ち上げる
  mkdirSync(OUTPUT_DIR, { recursive: true });
  const api = startFakeApi();
  const app = startApp();

  // 撮影: 失敗しても、下で必ず止める
  try {
    await waitForApp(app);
    const browser = await chromium.launch();
    await takeShots(browser).finally(() => browser.close());
    console.log(`撮影しました: ${OUTPUT_DIR}`);
  } finally {
    // 停止: Windows では next の子プロセスも残るので、木ごと止める。既に終わっていても、元のエラーを隠さない
    try {
      if (process.platform === "win32") execSync(`taskkill /pid ${app.pid} /T /F`, { stdio: "ignore" });
      else app.kill();
    } catch (error) {
      console.error("next dev は既に終了していました", error.message);
    }
    api.close();
  }
}

await checkScreens();
