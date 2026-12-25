# Overview (read this file first)

What this file covers: the purpose, the scope, the technologies, and the order for reading the design documents. It uses only facts from `docs-JA` and `CLAUDE.md`, and it has no new decisions. Items that are not written there are marked "Not written".

## Purpose

To let people read overseas economic and political news as Japanese summaries (`1requirements.md`). Reason: Japanese news has little overseas information, and people must visit many sites and need English skills.

Whether we plan real production use: not written. But the view limit is planned "when we deploy", so we expect to publish the app.

## Scope

In scope (`1requirements.md`):
- Fetching the free part of overseas news sites (US and UK: BBC, CNN, Reuters, Financial Times, Bloomberg, Al Jazeera English)
- Saving the fetched articles and the Japanese summaries made by AI (Gemini at first) in the DB
- A list screen of summaries (kept simple)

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
- Scheduling: supercronic in tests, cron in production
- Containers: one Docker container each for Python, Next.js, and PostgreSQL

## Reading order

| File | Role |
| --- | --- |
| `1requirements.md` | Current problems, requirements, functional and non-functional requirements |
| `2system-design.md` | Domain, tables, the flow from fetching to summarizing, Docker, CI, API |
| `3techstack.md` | Languages and libraries we use, and why we chose them |
| `4backend-detail-design.md` | For the backend and the frontend: diagrams, directory structure, dependency rules, the list of functions and types, the TDD order |
| `5how-to-code.md` | How we do TDD (Red, Green, Refactor) |
| `6missing-functions.md` | How the gaps in the design were solved, and what is undecided or not built |

## Progress

It changes often, so we do not write it here. `5how-to-code.md` has no progress section, so it is not written.
