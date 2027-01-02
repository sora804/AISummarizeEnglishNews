# Requirements

This document explains why this app exists and what it does. Design and implementation details are in the next documents (`2system-design.md` and later).

AISermerizeEnglishNews is a web app. It collects overseas economic and political news, summarizes it in Japanese with AI, and shows the summaries as a list.

## Problems we want to solve

Japanese news has few overseas topics, and the information is not always accurate. To learn about overseas events, you have to visit many news sites, and this takes effort. Articles are long, so reading them takes time. You can ask an AI in a chat, but asking every time is a hassle. Reading overseas sites needs English skills, and many people have no time to build them.

So this app does the following: it shows economic and political news from many overseas sites, as Japanese summaries, in one place.

The target users are curious people, people who must make decisions at work, and people who need to predict what comes next.

## Functional requirements

### Fetch articles

We start with sites from the US and the UK: BBC, CNN, Reuters, Financial Times, Bloomberg, and Al Jazeera English. We will think about Arabic and Chinese sites later.

We fetch only the part of each site that is free to read.

We fetch The Guardian (by scraping), and BBC and Bloomberg (by RSS). We added BBC and Bloomberg on 2027-01-02. Reason: the flow from fetching to summarizing now works with The Guardian. We add other sites later.

The page we fetch is `https://www.theguardian.com/uk/business` (UK business). From the articles on this page, we take only those published within the last 24 hours.

We dropped scraping BBC. Reason: the `robots.txt` of BBC forbids Scrapy on the whole site, so we could not get even one article (checked on 2026-12-27). We fetch BBC by RSS, as described below.

#### How to fetch the candidate sites (from the Google Doc "AI要約変更設計")

| Source | RSS | Scraping | AI summary |
|---|---|---|---|
| BBC | business (https://feeds.bbci.co.uk/news/business/rss.xml) | No | Same way as The Guardian |
| Bloomberg | markets (https://feeds.bloomberg.com/markets/news.rss) / economics (https://feeds.bloomberg.com/economics/news.rss) | No | Same way as The Guardian |

- We do not fetch CNN. Reason: its RSS has stopped updating and we do not scrape, so there is no way to get its articles.
- The AI summary is done in the same way as now for The Guardian. Reason: so that the summary process is not split by site. See "Summarize with AI".
- This time we fetch BBC business and Bloomberg markets / economics by RSS (added on 2027-01-02, by the user's instruction).
- The original design (the Google Doc) said Bloomberg's AI summary is "not allowed until we get consent". We changed it to "the same way as The Guardian" and decided to fetch it (the user's instruction). We have not checked whether the terms allow this.
- We have not checked the original text of each site's `robots.txt` and terms. We check them before adding a site. Reason: the table above was not written from the original texts.

### Save articles

Fetched articles are saved in a database. We do not save the same article twice. How we check for duplicates is explained in `2system-design.md`.

### Summarize with AI

An AI summarizes each saved article in Japanese. The AI only summarizes.

To use the AI, we compared MCP (a way to let an AI use tools) with an API (a way for a program to call the AI directly). We chose the API. We start with Google Gemini. Later we want to switch to another AI, such as Anthropic Claude Haiku, so we keep the code that calls the AI separate from other code.

Summaries are also saved in the database, in the same way as articles.

### Login (not built this time)

Future idea: a logged-in user can choose which sites are shown first. This saves the user from choosing every time. Reason for not building it: in `2system-design.md`, we decided "we do not do login".

### Screen

The screen is simple. The goal of this app is to reduce the effort of reading long text, so we do not want users to get lost in the operations.

#### Screens we build now

| Screen | What the user can do | Login |
|---|---|---|
| Article list | See the title, the fetch time, and the first line of the Japanese summary, newest first | Not needed |
| Summary | Move from a title in the list and read the full Japanese summary. Reason: so that the user can look over many articles in the list, and open only the ones they want to read | Not needed |
| Original source | Move from the summary and read the fetched English body. Reason: so that the user can compare the summary with the original text | Not needed |

#### Ideas for the future

| Screen | What the user can do | Login |
|---|---|---|
| Login | Log in or sign up | Not needed |
| Settings | Choose which sites are shown first | Needed |

We do not build login now (see `2system-design.md` for the reason). So we do not build the login and settings screens either.

#### Policy

- One purpose per screen. Reason: to keep it simple.
- The list shows the summary first. Reason: to remove the effort of reading long articles.
- Anyone can view the list. Reason: the answer to "who can view" is "anyone".
- Anyone can also view the summary and the original source. Reason: the same as the list, the answer is "anyone".
- The list shows only one line of the summary, and the summary screen shows the full text. Reason: so that the user can look over many articles in the list.
- The original source is a separate screen that the user moves to from the summary. Reason: we show the summary first, so we do not mix the long English body into the same screen.
- The original source screen shows the full fetched English body (checked; no problem).
- The detailed screen design is in `6screen-design.md`.

## Non-functional requirements

### When we fetch and summarize

The design fetches the registered sites once a day, at 8:00 in the morning. We limit it to once a day to keep the cost low (AI fees and load on the sites). We fetch each article only once. We summarize it once, right after fetching.

The real run time is not written in the program. It is set by `SCHEDULE_CRON` in the settings file (`.env`). This way, we do not need to change the program when we change the time.

### Who can view

Anyone can view. We do not build a login feature.

### Screen

- Accessibility: we follow WCAG AA (Web Content Accessibility Guidelines, level AA. For normal text, the contrast with the background is 4.5:1 or more). Reason: this is a screen for reading, so we do not use colors or operations that people cannot read. See chapter 5 of `6screen-design.md`.
- Supported screens: PC and smartphone (width 375px or more). No horizontal scrolling. Reason: people also read on smartphones. See chapters 4 and 10 of `6screen-design.md`.

### View limit

We plan to set a limit on views per day. When the limit is reached, the app stops for that day. We will add this when we publish the app. It is not built now.

## Current status

Fetching, saving, summarizing, and showing the list are done. The view limit is not built. We do not build login. We have not decided yet whether to add Arabic and Chinese sites.
