// 撮影の計画と、偽のAPIの応答(5how-to-code.md の「撮影の仕組み」)。ブラウザは動かさない

// 撮る幅(PC と、480px未満を確かめるスマホ)
export const SCREEN_WIDTHS = [
  { name: "pc", width: 1280 },
  { name: "sp", width: 375 },
];

// 偽の記事のid
export const FAKE_ARTICLE_ID = "a1";

// 撮るページ
export const SCREEN_PAGES = [
  { name: "top", path: "/" },
  { name: "summary", path: `/articles/${FAKE_ARTICLE_ID}` },
  { name: "source", path: `/articles/${FAKE_ARTICLE_ID}/source` },
];

// 偽の記事。2段落の要約と長い題名を入れる(段落の間と、題名の折り返しを確かめるため)
export const FAKE_ARTICLE = {
  id: FAKE_ARTICLE_ID,
  title: "欧州中央銀行が政策金利を据え置き、物価の先行きと域内の景気の減速について慎重な見方を示す",
  summarizedBody:
    "欧州中央銀行は、政策金利を据え置くと発表した。物価の上昇は落ち着いてきたが、目標の2%にはまだ届いていないと説明した。\n\n総裁は記者会見で、域内の景気が減速していることに触れ、次の利下げの時期は、今後の指標を見て決めると述べた。",
  fetchedBody:
    "The European Central Bank kept its key interest rates unchanged on Thursday.\n\nThe president said the timing of the next cut would depend on future data.",
  fetchedAt: "2026-12-28T08:00:12+00:00",
};

// 一覧で偽の記事の次に並ぶ記事(要約のページの「次の記事」を撮るため)
export const FAKE_NEXT_ARTICLE = {
  id: "a2",
  title: "英国の小売売上高が3か月ぶりに増加",
  summarizedBody: "英国の小売売上高は、前の月より増えた。",
  fetchedAt: "2026-12-28T08:00:12+00:00",
};

// 偽のAPIが返すHTTPステータス
export const HTTP_OK = 200;
export const HTTP_NOT_FOUND = 404;

/**
 * 撮るページと幅の、すべての組み合わせを作る
 * @return { page: ページ名, width: 幅(px), path: URLのパス, fileName: 画像のファイル名 } の配列
 */
export function buildShotPlan() {
  // ページごとに、すべての幅を組み合わせる
  return SCREEN_PAGES.flatMap((page) =>
    SCREEN_WIDTHS.map((screen) => ({
      page: page.name,
      width: screen.width,
      path: page.path,
      fileName: `${page.name}-${screen.name}.png`,
    })),
  );
}

/**
 * 偽のAPIの応答を、リクエストのパスから決める
 * @param path: リクエストのパス(例: "/articles/a1")
 * @return { status: HTTPステータス, body: JSONにする値 }
 */
export function buildFakeResponse(path) {
  // 一覧: 本物の記事一覧APIと同じ4項目だけ返す。次の記事も並べる(要約のページの「次の記事」を撮るため)
  if (path === "/articles") {
    const { id, title, summarizedBody, fetchedAt } = FAKE_ARTICLE;
    return { status: HTTP_OK, body: [{ id, title, summarizedBody, fetchedAt }, FAKE_NEXT_ARTICLE] };
  }

  // 1件: 本物の記事1件APIと同じ5項目を返す
  if (path === `/articles/${FAKE_ARTICLE_ID}`) return { status: HTTP_OK, body: FAKE_ARTICLE };

  // それ以外: 本物のAPIと同じ 404 の形にする
  return { status: HTTP_NOT_FOUND, body: { detail: "not found" } };
}
