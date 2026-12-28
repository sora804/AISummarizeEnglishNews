# Frontend screen design (article list and original source)

What this file covers: the screens of the frontend (the top page and the original-source page), their layout, colors, states, and how readers move between them.

## 1. Purpose of the screens and users
- Users: people who want to read overseas news as Japanese summaries. They use a PC or a smartphone.
- Purpose: to let users read the summarized articles of the day, newest first.
- The screens are read-only. The only operations are a button from the list to the original-source page, and a button back to the list. There is no input or update. Reason: only the scheduled job of the backend updates the data (see "Role of the frontend" in `2system-design.md`).

## 2. List of screens
| Screen | Path | Implementation |
|---|---|---|
| Article list (top) | `/` | `app/page.tsx` |
| Original source (the English body we fetched) | `/articles/[id]` | `app/articles/[id]/page.tsx` (the screen for "not found" is `app/articles/[id]/not-found.tsx`) |

There are two screens. We do not make a detail screen for the summary. Reason: the card in the list already shows the whole title and summary. The original-source page shows the English body we fetched. Reason: so that readers can compare the summary with the original text. It shows the body in our DB, not an outside site, so we do not keep the original URL.

## 3. Structure of the screens
```
main (max width 800px, centered)
├─ h1 "海外ニュース要約" (Overseas news summary)
└─ Article list
   └─ Article card x up to 20 (stacked vertically)
      ├─ Row 1: h2 title (left) / time fetch time (right)
      ├─ Row 2: p  Japanese summary
      └─ Row 3: a  "元ソースを見る" (View original source; a link to the original-source page)
```

Original-source page (`/articles/[id]`):
```
main (max width 800px, centered)
├─ h1 "海外ニュース要約"
├─ p  "元ソース" (Original source; a label that shows this page is the body)
├─ Row 1: h2 title (left) / time fetch time (right)
├─ Row 2: p  English body (fetchedBody)
└─ Row 3: a  "トップページに戻る" (Back to top page; a link to `/`)
```
- "元ソースを見る" and "トップページに戻る" look like buttons, but the tag is `<a>` (a link). Reason: they only move to another page, and a link is handled correctly by keyboard operation and screen readers.
- "トップページに戻る" is a link to `/`, not the "Back" of the browser. Reason: when a user comes by a bookmark or a direct access, the browser "Back" goes to another site they saw before.
- The title and fetch time of the original-source page look the same as in the list (the same part is used). Reason: to keep the look the same and to fix it in one place.
- The wording of the heading is unified as "海外ニュース要約" (same as the implementation).
- The title of the original-source page stays in Japanese. Reason: the title is translated to Japanese when we summarize and replaces the original, and the DB does not keep the English title. Only the body (`fetchedBody`) is English.
- The fetch time (`fetchedAt`) is shown in Japan time, like "取得 2026/12/28 17:00" ("取得" means "fetched"). Reason: readers are in Japan, and it is easy to relate it to the update at 8:00 every morning. We add "取得" so that it is not mistaken for the publication time of the article. The API returns the time with a time zone such as UTC, so `formatFetchedAt` of the frontend converts it, and `ArticleHeader` adds the word "取得".
- The English body has `lang="en"`. Reason: so that a screen reader does not read English in the Japanese way. All other pages use `lang="ja"`.
- The `<title>` shown in the browser tab: "海外ニュース要約" for the list, and "title - 海外ニュース要約" for the original source. Reason: so that users can tell which article it is when many tabs are open. If the original source is not found, "記事が見つかりません - 海外ニュース要約" ("Article not found - ...").
- The fetch time is written with `<time datetime="...">`. Reason: so that screen readers and search engines understand that it is a date and time.
- The heading is shown first, and the list is shown as soon as it is fetched (Suspense). Reason: to show the frame of the screen first, without waiting for the API.
- The original-source page does not use Suspense. It returns the page after it finishes fetching the article. If there is no article, it uses `notFound()` of Next.js to make the HTTP status a real 404. Reason: if we start sending the frame first, the status is fixed at 200, and we cannot make a real 404 (the official Next.js docs, `not-found.md`).
- While the original source is being fetched, "Loading" is shown not on the page, but on the "元ソースを見る" button in the list. From the press until the move ends, the text of the button becomes "読み込み中…" (`useLinkStatus` of Next.js). Reason: since we cannot show it on the page, we show it where the user pressed, so that they know they are waiting. When the URL is opened directly (for example, by a bookmark), only the browser tab shows that it is loading.
- The list is fetched at each request. Reason: the articles change at 8:00 every morning, so we do not fix it at build time.

## 4. Layout
| Item | Value | Reason |
|---|---|---|
| Max width of the body | 800px | If a line is too long, it is hard to read |
| Margin (top and bottom / left and right) | 40px / 20px | To keep a margin on both sides even on a smartphone |
| Space between cards | 16px | To tell the border of cards |
| Padding inside a card | 16px 20px | Not to put the text on the frame |
| h1 (with its underline) to the list | 24px | To make the break between the heading and the articles larger than between cards (16px) |
| Title row to summary | 8px | To show the title and summary as one group |
| Summary to button | 12px | To separate the part to read from the part to operate |

- There is only one column. PC and smartphone have the same order. Reason: the articles are mainly text, and putting them side by side is hard to read.
- The title and fetch time are placed side by side. If the title is long, the title wraps, and the time stays at the top right. Reason: so that the time is not crushed by line breaks or pushed out by the title. Wrapping the time is forbidden.
- If the width is narrow (under 480px) and the title becomes too narrow when they are side by side, the time moves below the title. Reason: to prevent the title from wrapping one character at a time on a smartphone.
- The space between the title and the time is 12px. The time has a smaller font (0.85rem) and a lighter color (65% of the text color). Reason: what we want readers to read is the title and the summary, and the time is a supplement. Even when lighter, it stays dark enough to read on the background.

## 5. Colors and text
- The colors are fixed to light (`color-scheme: light`, `app/globals.css`). We do not write `prefers-color-scheme` for dark.
  - Reason: if the look changed with the dark/light setting of the OS, the screen would be different for each person.
- Policy: "business newspaper". A paper color with a salmon-pink tint as the background, dark brown text, and only one accent color, deep green. Reason: to match the icon (a newspaper), and to give a calm and tight impression with few colors.
- The colors are defined in one place, as variables in `app/globals.css`, and used from other places through the variables. Reason: to change the colors in one place.

| Variable | Value | Where it is used | Reason |
|---|---|---|---|
| `--background` | `#fdf1e3` | Page background | Easier on the eyes than pure white, and fits a business newspaper |
| `--surface` | `#fffaf3` | Card background | To lift the card from the background and tell articles one by one |
| `--foreground` | `#2b2118` | Title, summary, button | Brown close to black. The contrast with the background is about 14:1, so long text is easy to read |
| `--muted` | `#6b5a4a` | Fetch time | The supplement is lighter. The contrast with the background is about 5.9:1, so it stays readable |
| `--accent` | `#0f5c4d` | Underline of h1 (3px), border of a card on hover, background of a button on hover, border of a button on focus (2px) | Deep green is used only for emphasis, to make it stand out. The contrast with the text on a button (`--surface`) is about 7.6:1 |
| `--border` | 15% of `--foreground` (`color-mix`) | Border lines of cards and buttons | Made from the text color, so we do not add a color |

- Looks other than colors:
  - Under h1, we draw a line of `--accent`, 3px thick. Reason: it reminds us of the rule under the title of a business newspaper, and it becomes the face of the page.
  - Cards have no shadow, only a border line. On hover, the border becomes `--accent`. Reason: to avoid showy movement and give a calm impression. This is a screen for reading text, so movement is kept to a minimum.
- Text contrast keeps WCAG AA (4.5:1 for normal text) or higher. Reason: this is a screen for reading, so we do not use colors that cannot be read.
- Fonts: the body is Arial, Helvetica, sans-serif. Only h1 and the article title use `Georgia, "Hiragino Mincho ProN", "Yu Mincho", serif` (a serif font). Reason: to make the title look like a newspaper headline, and to tell it apart from the sans-serif body.
- Font sizes: heading 1.6rem, article title 1.1rem.
- The line height of the summary is 1.7, and line breaks are shown as they are (`white-space: pre-wrap`). Reason: to make long Japanese text easy to read, and to keep the line breaks in the summary.
- The English body of the original source also has line height 1.7 and shows line breaks as they are (`pre-wrap`). Reason: to keep the breaks between paragraphs and to make long English text easy to read.
- The body wraps with `overflow-wrap: anywhere`, so that a long word or URL does not run out sideways. Reason: to prevent a horizontal scroll on a smartphone.
- The buttons "元ソースを見る" and "トップページに戻る": background `--foreground`, text `--surface`, font size 1rem (same as the body), padding 8px 16px, corner radius 8px. On hover, the background becomes `--accent`. When selected by keyboard, a border of `--accent` (2px) is shown. Reason: filling them makes it clear at a glance that they can be pressed, and a keyboard user can tell where they are now.

## 6. Display for each state
Article list (`/`):
| State | Display | Reason |
|---|---|---|
| Loading | "読み込み中…" (Loading...) | With a blank, users cannot tell whether it is broken or they should wait |
| 0 articles | "まだ記事がありません。毎朝8時に更新されます。" (No articles yet. Updated at 8:00 every morning.) | To tell when to look next |
| Fetching failed | "記事を取得できませんでした。時間をおいて再読み込みしてください。" (Could not get articles. Please wait and reload.) (`role="alert"`) | With an empty screen, users cannot tell the cause. We do not show internal details; they go to the log |
| A field of some article is missing, or the fetch time cannot be read as a date and time | Same as fetching failed | If we show only a part, we cannot notice that something is missing |

Original source (`/articles/[id]`):
| State | Display | Reason |
|---|---|---|
| Loading | Not shown on the page. The text of the "元ソースを見る" button in the list becomes "読み込み中…" (chapter 3) | The page is returned after fetching ends (chapter 3) |
| Not found (404) | The HTTP status is 404. The screen shows "記事が見つかりません。記事は、要約から48時間たつと削除されます。" (Article not found. An article is deleted 48 hours after its summary.) and "トップページに戻る" (`not-found.tsx`) | A deleted article is a normal event, not a problem. We separate it from the error message, and tell the reason and what to do next. With 404, Next.js automatically adds `noindex` (a mark that keeps the page out of search results) |
| Fetching failed | The same fixed error message as the list (`role="alert"`), and "トップページに戻る" | With an empty screen, users cannot tell the cause. We do not show internal details; they go to the log |
| A field is missing, or the fetch time cannot be read as a date and time | Same as fetching failed | Same reason as the list |

## 7. APIs used
Only GET is used. The specification follows `2system-design.md`, and we do not repeat it here. Reason: if we write it in two places, only one of them becomes old.
- Article list (`/`): `GET /articles` ("Article list API")
- Original source (`/articles/[id]`): `GET /articles/{id}` ("Single article API")

## 8. Not supported (we do not build now)
- Dark mode. Reason: as in chapter 5, to keep only one look.
- Refresh button, sorting, search. Reason: the requirement is read-only, and they are not needed now.
- A link to the outside site of the original article (The Guardian). Reason: the DB has no column for the original URL. "Original source" means our own page that shows the body we fetched.

## 9. Screen transitions

### Pages we prepare
- Top page
- Original-source page

### Top page
```
海外ニュース要約

----------------------------------
title, and fetchedAt on its right

summarizedBody

元ソースを見る
----------------------------------
```

### Original-source page
```
海外ニュース要約

----------------------------------
元ソース
title, and fetchedAt on its right

fetchedBody

トップページに戻る
----------------------------------
```

### Transitions
| Current page | What is pressed | Destination |
|---|---|---|
| Top page (`/`) | "元ソースを見る" of a card | The original-source page of that article (`/articles/{id}`) |
| Original-source page | "トップページに戻る" | Top page (`/`) |
| Original-source page (404 or fetching failed) | "トップページに戻る" | Top page (`/`) |

- While moving from the list to the original source, the pressed button shows "読み込み中…" (chapter 3).
- All the transitions above are plain links (`<a>`). Moving between screens does not need an API call. The destination page calls the API by itself. Reason: so that opening a URL directly gives the same screen.
- We also expect that users open the original-source page directly (for example, by a bookmark). If the article is already deleted, the 404 display is shown (chapter 6).

## 10. Layout design (with sizes)
This draws the values of chapter 4 as positions on the screen. Chapter 4 is the master for the values, and we do not decide them again here. Reason: if we write them in two places, only one of them becomes old.

### 10-1. PC and tablet (width 480px or more)
```
|<------------------- screen width ------------------->|
|        |<------ main max 800px ------>|              |
|        | margin top 40px              |              |
|        | 海外ニュース要約 (h1 1.6rem) |              |
|        | ↕ 24px                       |              |
|        | ┌─────────────────────────┐ |              |
|        | │ inside 16px 20px         │ |              |
|        | │ title (left) ←12px→ time (right) │       |
|        | │ ↕ 8px                    │ |              |
|        | │ summary                  │ |              |
|        | │ ↕ 12px                   │ |              |
|        | │ [元ソースを見る]         │ |              |
|        | └─────────────────────────┘ |              |
|        |   ↕ 16px (between cards)     |              |
|        | ┌─────────────────────────┐ |              |
|        | │ next card                │ |              |
|        | └─────────────────────────┘ |              |
```
- main is placed at the center, and the left and right margins are decided by the rest of the screen width (`margin: 0 auto`).
- When the width is under 800px (480 to 799px), the width of main becomes the screen width, and only 20px on each side (the padding inside main) remains. Reason: the max width of main is 800px, and below that it does not reach the max. The margin is included inside the 800px. The title and time stay side by side. Only under 480px, the time moves below the title (10-2).
- A card fills the whole width of main. Reason: if each card had a different width, the vertical lines would not line up and it would be hard to read.

### 10-2. Smartphone (width under 480px)
```
| left/right 20px | 海外ニュース要約            | left/right 20px |
|                 | ┌──────────────────────┐   |                 |
|                 | │ title (may wrap)      │   |                 |
|                 | │ 取得 2026/12/28 17:00 (below the title) │ |
|                 | │ summary               │   |                 |
|                 | │ [元ソースを見る]      │   |                 |
|                 | └──────────────────────┘   |                 |
```
- The number of columns and the order are the same as on PC. Only two things change: the time moves below the title, and the width of main becomes the screen width. Reason: if we had two kinds of layout, checking and fixing would increase.
- 20px on each side always remains. No horizontal scroll appears (`overflow-wrap: anywhere`, `overflow-x: hidden`).

### 10-3. Rules of arrangement (top to bottom)
For the spaces from top to bottom (top edge to h1, h1 to list, title to summary, summary to button, card to card), see the table in chapter 4. Reason: if we write the values in two places, only one of them becomes old.

- The button is aligned to the left, and its width fits the length of the text. Reason: if it filled the whole width, the place to press would be too large and would stand out more than the body.
- The original-source page has the same order as one card of the list. The differences: the label "元ソース" comes under h1, the summary becomes the English body, and the button becomes "トップページに戻る". Reason: to use the same parts and fix them in one place.
- The body of the original-source page is not surrounded by a card frame. Reason: only one article is shown, so there is no need to tell the borders.
