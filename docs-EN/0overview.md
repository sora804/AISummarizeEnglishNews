# Overview (read this file first)

What this file covers: the purpose, the scope, the technologies, and the order for reading the design documents. It uses only facts from `docs-JA` and `CLAUDE.md`, and it has no new decisions. Items that are not written there are marked "Not written".

## Purpose

To let people read overseas economic and political news as Japanese summaries (`1requirements.md`). Reason: Japanese news has little overseas information, and people must visit many sites and need English skills.

Whether we plan real production use: not written. But the view limit is planned "when we deploy", so we expect to publish the app.

## Scope

In scope (`1requirements.md`):
- Fetching the free part of overseas news sites (US and UK: BBC, CNN, Reuters, Financial Times, Bloomberg, Al Jazeera English). In this version, we actually fetch only The Guardian UK business (BBC was dropped because its `robots.txt` forbids Scrapy)
- Saving the fetched articles and the Japanese summaries made by AI (Gemini at first) in the DB
- A list screen of summaries (kept simple)
- An original-source screen (a screen that shows the fetched English body. The user moves to it from the list)

Out of scope or later:
- Login, authentication and authorization: not doing it (`2system-design.md`)
- View limit: added later, when we deploy (`1requirements.md`)
- Arabic and Chinese sites: to be decided later (`1requirements.md`)

## Structure

From `3techstack.md`.
- frontend: React, Next.js
- backend: Python, FastAPI
- DB: PostgreSQL
- Fetching: Scrapy
- AI: Gemini API (the official library google-genai)
- Scheduling: supercronic in tests; in production, Cloud Scheduler starts Cloud Run Jobs
- Hosting: Cloud Run on Google Cloud, and Cloud SQL for the DB (`3techstack.md`)
- Containers: one Docker container each for Python, Next.js, and PostgreSQL

## Reading order

| File | Role |
| --- | --- |
| `1requirements.md` | Current problems, requirements, functional and non-functional requirements |
| `2system-design.md` | Domain, tables, the flow from fetching to summarizing, Docker, CI, API (the article list API and the single article API) |
| `3techstack.md` | Languages and libraries we use, and why we chose them |
| `4detail-design.md` | For the backend and the frontend: diagrams, directory structure, dependency rules, the list of functions and types, the TDD order |
| `5how-to-code.md` | How we do TDD (Red, Green, Refactor) |
| `6screen-design.md` | The screen design of the frontend: the structure, layout, colors, display for each state, and transitions of the two screens (article list and original source) |
| `CIandCD.md` | The design of CI (automatic tests) and CD (automatic deploy) |
| `仕様漏れ.md` | The list of gaps and mismatches in the specification, and their priority |

## Progress

It changes often, so we do not write it here. `5how-to-code.md` has no progress section, so it is not written.
