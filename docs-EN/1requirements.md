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

This time we fetch only The Guardian. Reason: we first run the whole flow, from fetching to summarizing, on one site to check it. We add other sites after it works with The Guardian.

The page we fetch is `https://www.theguardian.com/uk/business` (UK business). From the articles on this page, we take only those published within the last 24 hours.

We dropped BBC. Reason: the `robots.txt` of BBC forbids Scrapy on the whole site, so we could not get even one article (checked on 2026-12-27).

### Save articles

Fetched articles are saved in a database. We do not save the same article twice. How we check for duplicates is explained in `2system-design.md`.

### Summarize with AI

An AI summarizes each saved article in Japanese. The AI only summarizes. Whether it should also show opposing views is a question for the future.

To use the AI, we compared MCP (a way to let an AI use tools) with an API (a way for a program to call the AI directly). We chose the API. We start with Google Gemini. Later we want to switch to another AI, such as Anthropic Claude Haiku, so we keep the code that calls the AI separate from other code.

Summaries are also saved in the database, in the same way as articles.

### Login

We have an idea that a logged-in user can choose which sites are shown first. This saves the user from choosing every time. But we do not build it in this project (see `2system-design.md` for the reason).

### Screen

The screen is simple. The goal of this app is to reduce the effort of reading long text, so we do not want users to get lost in the operations.

#### Screens we build now

| Screen | What the user can do | Login |
|---|---|---|
| Article list | Read the Japanese summaries, newest first | Not needed |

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

## Non-functional requirements

### When we fetch and summarize

The design fetches the registered sites once a day, at 8:00 in the morning. We limit it to once a day to keep the cost low (AI fees and load on the sites). We fetch each article only once. We summarize it once, right after fetching.

The real run time is not written in the program. It is set by `SCHEDULE_CRON` in the settings file (`.env`). This way, we do not need to change the program when we change the time.

### Who can view

Anyone can view. Even if we build a login feature, people can read articles without logging in.

### View limit

We plan to set a limit on views per day. When the limit is reached, the app stops for that day. We will add this when we publish the app. It is not built now.

## Current status

Fetching, saving, summarizing, and showing the list are done. Login and the view limit are not built. We have not decided yet whether to add Arabic and Chinese sites.
