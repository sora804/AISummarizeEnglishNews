# Frontend screen design (article list, summary, and original source)

What this file covers: the screens of the frontend (the top page, the summary page, and the original-source page), their layout, colors, states, and how readers move between them.

## 1. Purpose of the screens and users
- Users: people who want to read overseas news as Japanese summaries. They use a PC or a smartphone.
- Purpose: to let users read the summarized articles of the day, newest first.
- The screens are read-only. The only operations are: the title in the list (it moves to the summary page), "元ソースを見る" (View original source) and "トップページに戻る" (Back to top page) on the summary page, and "要約に戻る" (Back to summary) on the original-source page. There is no input or update. Reason: only the scheduled job of the backend updates the data (see "Role of the frontend" in `2system-design.md`).

## 2. List of screens
| Screen | Path | Implementation |
|---|---|---|
| Article list (top) | `/` | `app/page.tsx` |
| Summary (the full Japanese summary) | `/articles/[id]` | `app/articles/[id]/page.tsx` (the screen for "not found" is `app/articles/[id]/not-found.tsx`) |
| Original source (the English body we fetched) | `/articles/[id]/source` | `app/articles/[id]/source/page.tsx` (the screen for "not found" is the same `app/articles/[id]/not-found.tsx` as the summary) |

There are three screens. The list shows only one line of the summary, and the summary page shows the full text. Reason: so that readers can look over many articles in the list, and open only the ones they want to read (a spec change on 2027-01-02). The summary page is `/articles/[id]`, and the original source moves to `/articles/[id]/source`. Reason: readers mainly read the summary, so the short URL is used for the summary. The original source is an extra screen reached from the summary, so it is placed one level below. The original-source page shows the English body we fetched. Reason: so that readers can compare the summary with the original text. It shows the body in our DB, not an outside site, so we do not keep the original URL.

## 3. Structure of the screens
```
main (max width 800px, centered)
├─ h1 "海外news要約byずんだ" (Overseas news summary)
└─ Article list
   └─ Article card x up to 20 (stacked vertically)
      ├─ Row 1: h2 title (a link to the summary page)
      ├─ Row 2: time fetch time (below the title)
      └─ Row 3: p  Japanese summary (one line only. The rest becomes "…")
```

Summary page (`/articles/[id]`):
```
main (max width 800px, centered)
├─ h1 "海外news要約byずんだ"
└─ Article (full width of main, max 800px)
   ├─ White card (holds the title, time, divider line, and body)
   │  ├─ Row 1: h2 title
   │  ├─ Row 2: time fetch time (below the title)
   │  ├─ Divider line (1px)
   │  └─ Row 3: p x number of paragraphs  Japanese summary (summarizedBody. The full text split into paragraphs)
   ├─ Row of buttons (outside the card)
   │  ├─ Left: a "トップページに戻る" (Back to top page; a link to `/`)
   │  └─ Right: a "元ソースを見る" (View original source; a link to the original-source page)
   └─ Next article (a card with a border only. If there is none, it is not shown at all)
      ├─ p  "次の記事" (Next article; a label)
      ├─ h2 title of the next article (a link to the summary page of that article)
      └─ time fetch time of the next article (below the title)
```

Original-source page (`/articles/[id]/source`):
```
main (max width 800px, centered)
├─ h1 "海外news要約byずんだ"
├─ p  "元ソース" (Original source; a label that shows this page is the body)
├─ White card (holds the title, time, divider line, and body)
│  ├─ Row 1: h2 title
│  ├─ Row 2: time fetch time (below the title)
│  ├─ Divider line (1px)
│  └─ Row 3: p  English body (fetchedBody)
└─ Row 4: a  "要約に戻る" (Back to summary; outside the card; a link to the summary page of that article, `/articles/{id}`)
```
- The cards in the list have no button. The title itself is the link to the summary page. Reason: the summary became one line and the card became short, so a button would stand out more than the article. Also, opening an article by pressing its title is common on news sites.
- The look of the title link in the list: usually the same as the title now (text color `--foreground`, no underline). Only on hover, the text color becomes `--muted`. We add no animation. When it is selected by keyboard, it shows an `--accent` border (2px). Reason: to use the same rules as the link of the heading "海外news要約byずんだ", and not to add new rules for the look.
- The summary in the list shows only one line, and the end of the rest becomes "…" (`white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis`). Line breaks in the summary are treated as spaces, to fit in one line. Reason: the user asked for this. Every article has the same height, so the list is easy to look over. `overflow: hidden` is set only on the p of the summary (the rule "do not use `overflow-x: hidden`" in chapter 5 forbids hiding what runs out of the whole page. Here we hide it on purpose, to show "…").
- The buttons of the summary page are on the same row: "トップページに戻る" on the left, and "元ソースを見る" on the right. Reason: the user asked for this. Putting "go back" on the left and "go forward" on the right is a common order for page navigation. Even when the screen is narrow, they stay on one row. Reason: both are small buttons (chapter 5), and they fit in one row even at smartphone width (375px).
- The button of the original-source page is "要約に戻る", and it goes back to the summary page of that article. Reason: the user asked for this. Users come to the original source from the summary page, so going back to where they came from makes it easy to go back and forth and compare the summary with the original text. Users can also go to the top from the heading.
- "元ソースを見る", "トップページに戻る", and "要約に戻る" look like buttons, but the tag is `<a>` (a link). Reason: they only move to another page, and a link is handled correctly by keyboard operation and screen readers.
- "トップページに戻る" and "要約に戻る" are links to their destinations (`/`, `/articles/{id}`), not the "Back" of the browser. Reason: when a user comes by a bookmark or a direct access, the browser "Back" goes to another site they saw before.
- The heading (h1) is an image of the logo, not text (a spec change on 2027-01-03). Reason: the user asked for it, because the logo was made. The image is `frontend/public/images/logo.png` (1276×270px, transparent background, the text "海外NEWS要約 byずんだ").
  - The alternative text (`alt`, the text shown when the image does not load, and read by screen readers) is the site name "海外news要約byずんだ" (`SITE_TITLE`). Reason: the name of the heading stays the same as before, and it does not differ from the title of the browser tab.
  - The size is 360px wide (about 76px high, keeping the aspect ratio). On a narrow screen it shrinks to the screen width with `max-width: 100%`. Reason: the text in the image takes about 89% of the width and about 41% of the height. At 360px the text is about 31px high, a little larger than the old heading (1.6rem, about 26px), so it stands out as the face of the page. On a smartphone (375px) it keeps 20px of margin on both sides, so no horizontal scroll appears. The image has a transparent margin (about 20px) on its left, so we cancel it with `margin-left: -20px`, and the left edge of the logo text lines up with the left edge of the cards. Reason: with the margin left as it is, the text looks inside the cards. Check it again when the image is replaced.
  - The image is loaded first (`priority` of Next.js). Reason: it is in the first view of the page, and the heading should not appear late.
  - Of the rules in "the link of the heading" below, the rule to change the text color on hover is not used for the image. Reason: an image has no text color. We keep the policy of not changing the usual look, so we add no sign that it can be pressed. The `--accent` border (2px) on keyboard selection is shown as it is.
- The heading is a link to `/` on every page. Its usual look does not change (the text color stays `--foreground`, no underline). Only when the mouse is over it (hover), the text color becomes `--muted` (a brown with a touch of gray). We add no animation. When it is selected by keyboard, it shows the same `--accent` border (2px) as the buttons. Reason: on many sites, pressing the site name goes to the top. On the original-source page, users can go back without scrolling down. We keep the usual look so as not to break the face of the page. The color changes on hover so that users can tell it can be pressed. We use a gray color so as not to make the face of the page too prominent and to keep a calm impression. It uses the existing `--muted`, so we add no new color. We add no animation, because this is a screen for reading text, and we keep movement to a minimum. The contrast with the background (`--background`) is about 5.9:1, so it is still readable after the color changes.
- The title and fetch time of the summary page and the original-source page look the same as in the list (the same part is used. Only in the list, the title is a link). Reason: to keep the look the same and to fix it in one place.
- The summary page and the original-source page have a divider line under the time. Reason: to make the border between the information of the article (title and time) and the part to read (body) easy to see. This is common on Japanese news sites. The two pages use the same order of parts, so both have the line. The cards in the list do not have it. Reason: a card has only a one-line summary and is short, so a line would make too many breaks.
- The summary on the summary page is shown as one `<p>` per paragraph (a spec change on 2027-01-02). A line break (one or more line breaks in a row) separates paragraphs. Spaces at the start and end are removed, and empty paragraphs are dropped. Reason: our instruction to Gemini does not decide the form of the summary, so whether there is one line break or two changes from response to response. Both become the same paragraphs. A summary with no line break is shown as one paragraph.
- A "next article" is shown at the very bottom of the summary page (a spec change on 2027-01-02). Reason: the user asked for this. So that readers can go on reading without going back to the top page.
  - The next article is the article just below the current one in the list of the top page (newest first). Reason: readers can read in the same order as the top page, and they do not get lost.
  - The list comes from the same list API as the top page (`GET /articles`). The backend does not change. Reason: so that we do not add an API. The list has 20 items at most, so one more call on the summary page is not heavy.
  - The look is the same part as the title and time of a card in the list (the title link and the time. The one-line summary is not shown). A label "次の記事" (0.85rem, `--muted`) is put above. Reason: so that we do not add a new rule of look. The summary is not shown, so that it does not look mixed with the body of the article just read. It is put in a card with a border only and no background (border 1px `--border`, corners 12px, padding 16px 20px) (a spec change on 2027-01-03; before, there was only a divider line above). Reason: to make it look weaker than the white card of the article being read, so that readers can tell which is the main one. The border shows that it is a group that can be pressed.
  - The "読み込み中…" shown when the title is pressed is the same as for the title in the list (after the title).
  - When it is not shown: when the current article is the last in the list, when the current article is not in the list (deleted, or older than the 20 items), and when fetching the list fails. In every case, nothing is shown, including the label, and no error message is shown. Reason: the next article is a supplement, and the current article can be read without it. A failure to fetch the list is written to the log.
  - It is not shown on the original-source page. Reason: the user's request is for "below the article" on the summary page. The original source is a supplement screen to compare with the summary, not a place to go forward.
- The site name is "海外news要約byずんだ" (a spec change on 2027-01-02. It was "海外ニュース要約" before. Reason: the user asked for this). The same name is used for the heading (h1) and the title of the browser tab (decided in one place, the constant `SITE_TITLE` in `siteTitle.ts`, to fix it in one place). The wording of the heading is unified as this name (same as the implementation).
- The title of the original-source page stays in Japanese. Reason: the title is translated to Japanese when we summarize and replaces the original, and the DB does not keep the English title. Only the body (`fetchedBody`) is English.
- The fetch time (`fetchedAt`) is shown in Japan time, like "2026年12月28日 17:00", and only the date and time are shown (a spec change on 2027-01-02. It was "2026/12/28 17:00" before. Reason: the user asked for this. It is a common way to write on Japanese news sites). Month, day, and hour have no leading zero (example: "2027年1月2日 8:00"). Only the minute has two digits. Reason: Japanese dates are not usually written as "01月", but "8:5" cannot be read, so the minute has two digits. The same form is used on all pages (list, summary, original source, and next article). Reason: readers are in Japan, and it is easy to relate it to the update at 8:00 every morning. We do not add the word "取得" ("fetched"), to keep the screen simple. So it cannot be told apart from the publication time of the article. We accept this, because the list is made of articles collected by the update at 8:00 every morning. The API returns the time with a time zone such as UTC, so `formatFetchedAt` of the frontend converts it.
- The English body has `lang="en"`. Reason: so that a screen reader does not read English in the Japanese way. All other pages use `lang="ja"`.
- The `<title>` shown in the browser tab: "海外news要約byずんだ" for the list, "title - 海外news要約byずんだ" for the summary, and "title(元ソース) - 海外news要約byずんだ" for the original source. Reason: so that users can tell which article it is, and whether it is the summary or the original source, when many tabs are open. If the summary or the original source is not found, "記事が見つかりません - 海外news要約byずんだ" ("Article not found - ..."), and if fetching fails, "海外news要約byずんだ". How to make it: `generateMetadata` in `4detail-design.md`.
- The fetch time is written with `<time datetime="...">`. Reason: so that screen readers and search engines understand that it is a date and time.
- The heading is shown first, and the list is shown as soon as it is fetched (Suspense). Reason: to show the frame of the screen first, without waiting for the API.
- The summary page and the original-source page do not use Suspense. Reason: while loading, we show it on the pressed link, as written below. If there is no article, it uses `notFound()` of Next.js to show the screen for "not found". The HTTP status stays 200, and Next.js adds `noindex`. Reason: with Cache Components, the frame of the page is sent first, and the status is fixed at 200. We decided not to make a real 404 (the Next.js docs `loading.md`, Status codes. We ran it and checked on 2026-12-28).
- While fetching, "Loading" is shown not on the page, but on the pressed link (`useLinkStatus` of Next.js). Reason: since we cannot show it on the page, we show it where the user pressed, so that they know they are waiting.
  - When the title in the list is pressed: until the move ends, a small "読み込み中…" (Loading...) is shown after the title (0.85rem, `--muted`). The title text does not disappear. Reason: if the title disappeared, users could not tell which article they pressed. It uses the same size and color as the time, so we add no new value.
  - When the title of the next article on the summary page is pressed: the same as the title in the list ("読み込み中…" after the title).
  - When "元ソースを見る" on the summary page is pressed: until the move ends, the text of the button becomes "読み込み中…" (the same as the button in the list now).
  - When the URL is opened directly (for example, by a bookmark), only the browser tab shows that it is loading.
- The list is fetched at each request. Reason: the articles change at 8:00 every morning, so we do not fix it at build time.

## 4. Layout
| Item | Value | Reason |
|---|---|---|
| Max width of the body | 800px | If a line is too long, it is hard to read |
| Margin (top and bottom / left and right) | 40px / 20px | To keep a margin on both sides even on a smartphone |
| Space between cards | 20px | To tell the border of cards. It is larger than the spaces inside a card (12px at most), so that readers can see where one article ends |
| Padding inside a card | 16px 20px | Not to put the text on the frame |
| h1 (with its underline) to the list | 24px | To make the break between the heading and the articles larger than between cards (20px) |
| Title to time | 4px | To show the time as a supplement of the title, close to it |
| Time to summary | 12px | Used only in the cards of the list. The title is large and bold, so 8px makes it look like it leans on the summary. To show the title, the time, and the summary as one group, and still keep the break visible |
| Time to divider line | 12px | Used on the summary page and the original-source page. The same value as "time to summary" in the list, to keep the same space under the title and time |
| Divider line to body | 16px | Used on the summary page and the original-source page. Wider than the space above the line (12px), so that the line looks like it belongs to the title and time |
| Paragraph to paragraph of the summary | 1em (about 17px) | Used only on the summary page. A space of one line, to show the break between paragraphs (common on Japanese news sites) |
| Summary (body) to button | 24px | Used on the summary page. If it is not wider than the space between paragraphs (about 17px), the buttons look like the next paragraph |
| Original-source body to button | 16px | Used on the original-source page. To separate the part to read from the part to operate. The body has line height 1.7, so with 12px the button looks like a continuation of the body |
| Row of buttons to the card of the next article | 32px | Used on the summary page only when there is a next article. It is wider than body to button (24px), so that the buttons do not look like part of the next article |
| Inner padding of the card of the next article | 16px 20px | The same value as the cards in the list, so we add no new value |
| "次の記事" to title | 4px | The same value as "title to time". To show the label as a supplement of the title, close to it |
| Max width of the article on the summary page | 800px (the same as main) | Changed from 680px on 2027-01-03. To line up the right edges of the card and the row of buttons with the underline of h1 (800px). Inside the card (20px padding on both sides and the border), a line of the body has about 44 characters. It is close to the upper end of the easy range (35 to 45 characters), but it stays in it |

- There is only one column. PC and smartphone have the same order. Reason: the articles are mainly text, and putting them side by side is hard to read.
- The fetch time is placed below the title, on both PC and smartphone (not side by side). Wrapping the time is forbidden. Reason: we made the title larger and bolder, so side by side would make the title narrow, and a long title would break into many lines. We do not change the arrangement by width, so checking and fixing decrease.
- The time has a smaller font (0.85rem) and a lighter color (`--muted`, chapter 5). Reason: what we want readers to read is the title and the summary, and the time is a supplement. Even when lighter, it stays dark enough to read on the background.

## 5. Colors and text
- The colors are fixed to light (`color-scheme: light`, `app/globals.css`). We do not write `prefers-color-scheme` for dark.
  - Reason: if the look changed with the dark/light setting of the OS, the screen would be different for each person.
- Policy: "Zundamon" (changed from "business newspaper" on 2027-01-03). A pale yellow-green like zunda mochi (sweet edamame paste) as the background, greenish dark brown text, and only one accent color, the deep green of an edamame pod. Reason: to match the colors of the screen to the logo (the green of Zundamon), so that only the logo does not stand out. A bright yellow-green cannot be read as text or lines, so text and lines use the deep green, and we add no colors.
- The colors are defined in one place, as variables in `app/globals.css`, and used from other places through the variables. Reason: to change the colors in one place.

| Variable | Value | Where it is used | Reason |
|---|---|---|---|
| `--background` | `#eef7dc` | Page background | A pale yellow-green like zunda mochi. The same family as the yellow-green of the logo, and easier on the eyes than pure white |
| `--surface` | `#fffef6` | Card background | To lift the card from the background and tell articles one by one. A white with a touch of yellow, close to the white of Zundamon's clothes |
| `--foreground` | `#1f2a17` | Title (the title link in the list), summary | A greenish dark brown. The contrast with the background is about 13.5:1, so long text is easy to read |
| `--muted` | `#56644a` | Fetch time, "読み込み中…" after the title in the list, the label "次の記事", text of the heading and of the title in the list (including the title of the next article) on hover | The supplement is lighter. The heading and the title get lighter on hover, so that users can tell it can be pressed. The contrast with the background is about 5.7:1, so it stays readable |
| `--accent` | `#2f6b14` | Underline of h1 (3px), left line of the "0 articles" and error messages (3px), border and text of a button, background of a button on hover, border of a button, the heading, and the title in the list on focus (2px) | The deep green of an edamame pod is used only for emphasis, to make it stand out. The contrast with the card background (`--surface`) is about 6.4:1, and the text (`--surface`) on a button filled on hover has the same contrast |
| `--border` | 15% of `--foreground` (`color-mix`) | Border lines of cards and buttons, divider line on the summary page and the original-source page (1px. Including the line above the next article) | Made from the text color, so we do not add a color. The divider line is thinner and lighter than the underline of h1 (`--accent` 3px), so it does not stand out more than the face of the page |

- Looks other than colors:
  - Under h1 (the logo image), we draw a line of `--accent`, 3px thick. Reason: to separate the logo from the body and to make it the face of the page. The role of the rule does not change.
  - The corners of the cards are rounded to 12px (8px before). The buttons stay at 6px. Reason: to move closer to the roundness of beans and mochi, and to give the soft impression of Zundamon. The buttons are small, and rounding them too much would make them close to a text.
  - The summary page and the original-source page put the title, time, divider line, and body on one white card (`--surface`) (a spec change on 2027-01-03). The width of the card is the full width of main (max 800px, the same as the cards in the list), the padding is 16px 20px, the border is 1px `--border`, and the corners are 12px (the same values as the cards in the list). The row of buttons and the "next article" are outside the card. Reason: if the whole background is green, thin text sinks into the background and is hard to read. With the title, time, and body on one card, the part to read looks like one group, and it matches the cards in the list. We use the same values as the cards in the list, so we add no new colors or values. Operations are kept outside, apart from the part to read.
  - The favicon (the small picture shown on the browser tab, `app/icon.svg`) changes from a newspaper to a picture of an edamame. Reason: a newspaper is out of the policy. We do not use pictures of the character, because we would need to check the terms of use.
  - Cards have no shadow, only a border line. The border does not change on hover. Reason: to avoid showy movement and give a calm impression. Only the title can be pressed, so we do not let users think the whole card can be pressed.
  - The "0 articles" and error messages (0 articles in the list, and fetching failed in the list, on the summary page, and on the original-source page) have a line of `--accent` (3px) on the left, with 12px between the line and the text. "0 articles" and errors look the same, and we add no color. Reason: if they look the same as normal text, readers do not notice that they tell a state, and skip them. The line has the same thickness and color as the underline of the heading, so we add no new value or color.
- Text contrast keeps WCAG AA (4.5:1 for normal text) or higher. Reason: this is a screen for reading, so we do not use colors that cannot be read.
- Fonts: the body is `Arial, Helvetica, "Hiragino Sans", "Yu Gothic", Meiryo, sans-serif` (Latin letters use Arial; Japanese uses Hiragino Sans, Yu Gothic, and Meiryo, in this order). Reason: if the OS picks the Japanese font, the weight and shape of characters change from one environment to another. Latin fonts come first to keep the look of Latin letters as it is now. Only the article title uses the rounded gothic font `"M PLUS Rounded 1c"` (taken in at build time with `next/font/google`, and served from our own server. If it fails, it goes back to the same setting as the body). Reason: to match the impression of the rounded logo, and to tell it apart from the gothic body. h1 is the logo image, so it uses no font.
- Font sizes: heading 1.6rem (not used now, because the heading became the logo image on 2027-01-03; we keep it to compare sizes with the title), article title 1.35rem (bold, line height 1.4). Reason: what we want readers to read first in the list is the title, so we make it larger and bolder than the summary (1rem). It stays smaller than the heading (1.6rem), so it does not beat the face of the page.
- The summary on the summary page has a font size of 1.0625rem (17px) and line height 1.8 (a spec change on 2027-01-02). Reason: the body of Japanese news sites is 16 to 18px with line height around 1.8, and this makes long Japanese text easy to read. The paragraphs are split into `<p>`, so `pre-wrap` is not used (chapter 3). The summary in the list stays 1rem. Reason: the list is one line to look over, not a part to read carefully. It is smaller than the title (1.35rem), so readers still see the title first.
- The English body of the original source has line height 1.7 and shows line breaks as they are (`pre-wrap`). The font size stays 1rem. Reason: to keep the breaks between paragraphs and to make long English text easy to read. The changes to the summary (17px, 1.8, paragraphs) are made only on the summary page. Reason: the user asked for the summary page. Also, the English body is saved with its paragraphs joined when fetched (`backend/infra/scraper.py`), so it has no line breaks to split at.
- The English body of the original source has a max line width of `65ch` (about 65 characters). Reason: 45 to 75 characters per line is easy to read in English, and at 800px a line has more than 100 characters. The Japanese summary uses the inner width of the card (the max width of the article, 800px, minus the padding and border on both sides: about 758px, about 44 characters, chapter 4).
- The summary on the summary page and the body of the original source wrap with `overflow-wrap: anywhere`, so that a long word or URL does not run out sideways. Reason: to prevent a horizontal scroll on a smartphone. We do not use `overflow-x: hidden`. Reason: it only hides what runs out, so we cannot notice the cause. It also stops `position: sticky` from working.
- The buttons "元ソースを見る", "トップページに戻る", and "要約に戻る" (on the summary page and the original-source page): a light green fill (`--accent` mixed 12% into `--surface`, `color-mix`), with text and a border (1px) of `--accent` (a spec change on 2027-01-03; it was outline style before). On hover, the fill becomes 18%. When it is selected by keyboard (focus), it shows an `--accent` border (2px) outside, so users can tell where they are. Reason: an outline style is hard to see as pressable, and a fill of deep green stands out more than the card and feels heavy. A light fill still shows that it can be pressed, and does not stand out more than the title. The contrast between the text (`--accent`) and the fill is about 5.4:1 usually and about 4.9:1 on hover, so it stays at AA (4.5:1) or higher.
  - While pressed (`:active`), the fill becomes 22%, darker again (the contrast is about 4.6:1). Reason: to give feedback that it was pressed. Like `--border`, it is made from `--accent`, so we add no color.
  - All buttons have the same size: font size 0.7rem (about 11px), padding 6px 11px, corner radius 6px. Reason: this is 0.7 times the earlier size (1rem, 8px 16px, 8px). The buttons are secondary, and we want readers to read the title and the summary, so we make the buttons less prominent. With the same size, we do not need several kinds of size, and the rules of the look stay in one place. "トップページに戻る" also becomes small, and we accept this.
  - The two buttons are the same component (`LinkButton`), and we pass only the link target and the text. Reason: to keep the rules of color, border, size, hover, and focus in one place, so that the look of the two buttons does not drift apart.
  - The font is about 11px, and the pressing area is about 32px high (checked with a screenshot on 2027-01-02. It includes the line height `normal`). This is below the common guide (font 12px or more, pressing area 44px). We accept this. Reason: to give the screen a calm impression. If it is hard to press on a smartphone, we review it.

## 6. Display for each state
Article list (`/`):
| State | Display | Reason |
|---|---|---|
| Loading | "読み込み中…" (Loading...) | With a blank, users cannot tell whether it is broken or they should wait |
| 0 articles | "まだ記事がありません。毎朝8時に更新されます。" (No articles yet. Updated at 8:00 every morning.) | To tell when to look next |
| Fetching failed | "記事を取得できませんでした。時間をおいて再読み込みしてください。" (Could not get articles. Please wait and reload.) (`role="alert"`) | With an empty screen, users cannot tell the cause. We do not show internal details; they go to the log |
| A field of some article is missing, or the fetch time cannot be read as a date and time | Same as fetching failed | If we show only a part, we cannot notice that something is missing |

Summary (`/articles/[id]`): the same table as the original source below. The only difference: while loading, "読み込み中…" is shown after the title in the list (chapter 3). The states of the next article are in the next table.

Next article on the summary page:
| State | Display | Reason |
|---|---|---|
| There is a next article | "次の記事", title link, time (in a card with a border only) | Chapter 3 |
| The current article is the last in the list, or not in the list | Nothing is shown | There is no article to read next. It is not a problem |
| Fetching the list fails, or an item of the list is missing | Nothing is shown (written to the log). The summary of the current article is shown as it is | The next article is a supplement, so it must not make the current article unreadable |
| The current article is not found (404), or fetching fails | Nothing is shown (only the screen in the table below) | Without the current article, we cannot decide the next one |

Original source (`/articles/[id]/source`):
| State | Display | Reason |
|---|---|---|
| Loading | Not shown on the page. The text of the "元ソースを見る" button on the summary page becomes "読み込み中…" (chapter 3) | The page is returned after fetching ends (chapter 3) |
| Not found (404) | The HTTP status is 200 (chapter 3). The screen shows "記事が見つかりません。記事は、要約から48時間たつと削除されます。" (Article not found. An article is deleted 48 hours after its summary.) and "トップページに戻る" (`not-found.tsx`) | A deleted article is a normal event, not a problem. We separate it from the error message, and tell the reason and what to do next. Next.js automatically adds `noindex` (a mark that keeps the page out of search results) |
| Fetching failed | The same fixed error message as the list (`role="alert"`), and "トップページに戻る" | With an empty screen, users cannot tell the cause. We do not show internal details; they go to the log. For 404 and fetching failure, we show "トップページに戻る", not "要約に戻る". Reason: the summary page gets the same article, so it is also not found or fails, and going back does not let users read it |
| A field is missing, or the fetch time cannot be read as a date and time | Same as fetching failed | Same reason as the list |

## 7. APIs used
Only GET is used. The specification follows `2system-design.md`, and we do not repeat it here. Reason: if we write it in two places, only one of them becomes old.
- Article list (`/`): `GET /articles` ("Article list API")
- Summary (`/articles/[id]`): `GET /articles/{id}` ("Single article API"), and `GET /articles` ("List API". Chapter 3) to find the next article
- Original source (`/articles/[id]/source`): `GET /articles/{id}` ("Single article API". The same API as the summary page)

## 8. Not supported (we do not build now)
- Dark mode. Reason: as in chapter 5, to keep only one look.
- Refresh button, sorting, search. Reason: the requirement is read-only, and they are not needed now.
- A link to the outside site of the original article (The Guardian). Reason: the DB has no column for the original URL. "Original source" means our own page that shows the body we fetched.

## 9. Screen transitions

### Pages we prepare
- Top page
- Summary page
- Original-source page

### Top page
```
海外news要約byずんだ

----------------------------------
title (pressing it goes to the summary page), and fetchedAt below it

summarizedBody (one line. The rest becomes …)
----------------------------------
```

### Summary page
```
海外news要約byずんだ

----------------------------------
title, and fetchedAt below it
---- (divider line) ----
paragraph 1 of summarizedBody (the full text split into paragraphs. About 44 characters per line)

paragraph 2 of summarizedBody

トップページに戻る            元ソースを見る
---- (divider line) ----
次の記事 (Next article)
title of the next article (press it to go to the summary page of that article), and fetchedAt below it
----------------------------------
```

### Original-source page
```
海外news要約byずんだ

----------------------------------
元ソース
title, and fetchedAt below it
---- (divider line) ----
fetchedBody

要約に戻る
----------------------------------
```

### Transitions
| Current page | What is pressed | Destination |
|---|---|---|
| Top page (`/`) | The title of a card | The summary page of that article (`/articles/{id}`) |
| Summary page | "トップページに戻る" (left) | Top page (`/`) |
| Summary page | "元ソースを見る" (right) | The original-source page of that article (`/articles/{id}/source`) |
| Summary page | Title of the next article | The summary page of the next article (`/articles/{next id}`) |
| Original-source page | "要約に戻る" | The summary page of that article (`/articles/{id}`) |
| Summary or original-source page (404 or fetching failed) | "トップページに戻る" | Top page (`/`) |
| Any page | The heading "海外news要約byずんだ" | Top page (`/`) |

- While moving, the pressed link shows "読み込み中…" (chapter 3).
- All the transitions above are plain links (`<a>`). Moving between screens does not need an API call. The destination page calls the API by itself. Reason: so that opening a URL directly gives the same screen.
- We also expect that users open the summary page and the original-source page directly (for example, by a bookmark). If the article is already deleted, the 404 display is shown (chapter 6).

## 10. Layout design (with sizes)
This draws the values of chapter 4 as positions on the screen. Chapter 4 is the master for the values, and we do not decide them again here. Reason: if we write them in two places, only one of them becomes old.

### 10-1. PC and tablet (width 480px or more)
```
|<------------------- screen width ------------------->|
|        |<------ main max 800px ------>|              |
|        | margin top 40px              |              |
|        | Logo image (h1, 360px wide)   |              |
|        | ↕ 24px                       |              |
|        | ┌─────────────────────────┐ |              |
|        | │ inside 16px 20px         │ |              |
|        | │ title                    │ |              |
|        | │ ↕ 4px                    │ |              |
|        | │ time                     │ |              |
|        | │ ↕ 12px                   │ |              |
|        | │ only line 1 of summary…  │ |              |
|        | └─────────────────────────┘ |              |
|        |   ↕ 20px (between cards)     |              |
|        | ┌─────────────────────────┐ |              |
|        | │ next card                │ |              |
|        | └─────────────────────────┘ |              |
```
- main is placed at the center, and the left and right margins are decided by the rest of the screen width (`margin: 0 auto`).
- When the width is under 800px (480 to 799px), the width of main becomes the screen width, and only 20px on each side (the padding inside main) remains. Reason: the max width of main is 800px, and below that it does not reach the max. The margin is included inside the 800px. The arrangement of the title and time does not change (the time is below the title).
- A card fills the whole width of main. Reason: if each card had a different width, the vertical lines would not line up and it would be hard to read.

### 10-2. Smartphone (width under 480px)
```
| left/right 20px | 海外news要約byずんだ            | left/right 20px |
|                 | ┌──────────────────────┐   |                 |
|                 | │ title (may wrap)      │   |                 |
|                 | │ 2026年12月28日 17:00  │   |
|                 | │ only line 1 of summary… │ |                 |
|                 | └──────────────────────┘   |                 |
```
- The number of columns and the order are the same as on PC. Only one thing changes: the width of main becomes the screen width. Reason: if we had two kinds of layout, checking and fixing would increase.
- 20px on each side always remains. No horizontal scroll appears (prevented by `overflow-wrap: anywhere`. We do not use `overflow-x: hidden`; see chapter 5).

### 10-3. Rules of arrangement (top to bottom)
For the spaces from top to bottom (top edge to h1, h1 to list, title to time, time to summary, time to divider line, divider line to body, paragraph to paragraph, body to button, button to next article, card to card), see the table in chapter 4. Reason: if we write the values in two places, only one of them becomes old.

- The width of a button fits the length of the text. Reason: if it filled the whole width, the place to press would be too large and would stand out more than the body. "要約に戻る" on the original-source page is aligned to the left. On the summary page, "トップページに戻る" is on the left, and "元ソースを見る" is on the right (chapter 3).
- The summary page has this order: title, time, divider line, summary (the full text split into paragraphs), the row of buttons, and the next article. On the original-source page, the label "元ソース" comes under h1, the summary becomes the English body, and the only button is "要約に戻る". Reason: to use the same parts and fix them in one place.
- The summary page and the original-source page surround the title, time, divider line, and body with one white card. The row of buttons is outside the card. Reason: to put the part to read into one group and to match the cards in the list, and not to mix operations and information. The "next article" is surrounded by a card with a border only (chapter 3).

Summary page (PC. The smartphone has the same order):
```
|        |<------------ main max 800px ------------>|
|        | 海外news要約byずんだ (h1)                     |
|        | ↕ 24px                                   |
|        |<------ article max 800px ------>|        |
|        | ┌─────────────────────────┐   |        |
|        | │ padding 16px 20px        │   |        |
|        | │ title                    │   |        |
|        | │ ↕ 4px                    │   |        |
|        | │ time                     │   |        |
|        | │ ↕ 12px                   │   |        |
|        | │ ── (divider line 1px) ── │   |        |
|        | │ ↕ 16px                   │   |        |
|        | │ summary paragraph 1 (~44 chars) │ |    |
|        | │ ↕ 1em                    │   |        |
|        | │ summary paragraph 2      │   |        |
|        | └─────────────────────────┘   |        |
|        | ↕ 24px                          |        |
|        | [トップページに戻る] [元ソースを見る] |   |
|        | ↕ 32px                          |        |
|        | ┌─────────────────────────┐   |        |
|        | │ 次の記事 (0.85rem, border only) │ |    |
|        | │ ↕ 4px                    │   |        |
|        | │ title of the next article │  |        |
|        | │ ↕ 4px                    │   |        |
|        | │ time                     │   |        |
|        | └─────────────────────────┘   |        |
```

## 11. Design improvement proposals (not built yet)
This is the place for proposals found by reviewing the current screens. When we adopt one, we move it into the matching place in chapters 1 to 10 and remove it from here. Reason: if we write a value in two places, only one of them becomes old. The values are rough, and we decide them by taking a screenshot (see "How to handle CSS" in `5how-to-code`).

There are no proposals that are not built now.
- 1 to 4 and 6 to 8 (Japanese font, line width of the English body, the look of "0 articles" and errors, stopping the hover of the card, the pressed state of the button, removing `overflow-x: hidden`, and making the heading a link) were adopted on 2026-12-31 and moved to chapters 3, 5, 9, and 10.
- 5 (add space between the title and the time on a smartphone) was already adopted as "Title to time 4px" in chapter 4.
- We do not renumber. Reason: past records and commits point to proposals by number.
