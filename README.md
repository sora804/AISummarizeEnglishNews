# AISermerizeEnglishNews

This app collects overseas economic and political news, summarizes it in Japanese with AI (Gemini), and shows it as a list.
Reason: Japanese news has few overseas topics, and reading many English sites takes a lot of effort.

- Users: curious people, people who must make decisions at work, people who want to see what comes next
- Sources: BBC, CNN, Reuters, Financial Times, Bloomberg, Al Jazeera English (only the free part)
- Schedule: The app fetches articles at a fixed time every day, and summarizes them once right after. You set the time with `SCHEDULE_CRON` in `.env`. Reason: this keeps the cost low, and the time is not written in the code.
- Each article is fetched only once. Reason: the app checks the article ID to avoid duplicates, and this keeps the cost low.

## Structure and technology

| Layer | Technology | Reason |
| --- | --- | --- |
| frontend | Next.js (React) | Much information is available, and it handles routing for us |
| backend | Python, FastAPI | Many libraries and fast development. Type hints and API features are built in |
| DB | PostgreSQL | Stores articles and summaries |
| Fetching | Scrapy | Duplicate removal and retries are built in |
| Summary | Gemini API (google-genai) | We start with Gemini, and we can switch to Claude Haiku later |
| Scheduler | Test: supercronic, Production: cron | We use cron made for containers |

# docs

Please see the docs for the requirements and the design.

| File | Content |
| --- | --- |
| `1requirements.md` | Current problems, functional and non-functional requirements (timing of fetching and summarizing, etc.) |
| `2system-design.md` | Domain, tables, flow from fetching to summarizing, API, Docker |
| `3techstack.md` | Languages and libraries we use, and why |
| `4detail-design.md` | Detailed design for the backend and the frontend (function input and output, dependency rules, diagrams) |
| `5how-to-code.md` | How to write code (TDD, for both the backend and the frontend) |
| `6screen-design.md` | Frontend screen design (list page, source page, layout, colors, states, transitions) |
| `CIandCD.md` | CI (automatic tests) and CD (automatic deploy) |
| `仕様漏れ.md` | Gaps and mismatches in the specification, and their priority |

# How it was developed

We used Domain-Driven Design (DDD) and TDD. We designed the dependencies and the functions first, and then we built the app with an AI agent (Claude Code). Reason: a person writes the specification and the tests, and they check the code that the AI writes.

See the docs for details.

## Where the design is

All of it is in the backend part of `docs-EN/4detail-design.md`. The frontend design is in the frontend part of the same file and in `docs-EN/6screen-design.md`.

| Chapter | What we designed |
| --- | --- |
| 1. System context diagram | What the system connects to (reader, cron, news sites, Gemini API) |
| 2. Dependency diagram | The 3 containers and how they connect |
| 3. Directory structure | `api`, `scheduler`, `services`, `domain`, `infra` |
| 4. Dependency rules (DDD) | `api` / `scheduler` → `services` → `domain` ← `infra`. `domain` depends on nothing, so changing the DB, the AI, or Scrapy does not change the business rules. Violations are caught by tests |
| 5. Classes and functions | The list of functions in each file |
| 6. Function input and output | The types of arguments and return values. These become the tests |
| 8. Order of work with TDD | Test first, then the smallest code, then tidy up |

- Gaps and mismatches in the specification: `docs-EN/仕様漏れ.md`
- How we do TDD: `docs-EN/5how-to-code.md`
- Coding rules: `CLAUDE.md`

# How to run

Short answer: create `.env` in the project root, run `docker compose up --build -d`, and open http://localhost:3000. Reason: one command starts all three containers (db, backend, frontend).

## 1. Setup (first time only)

1. Start Docker Desktop.
2. Create `.env` in the same folder as `docker-compose.yml`. If any item is missing, compose stops. Reason: this prevents starting with a missing setting.

```
POSTGRES_USER=postgres
POSTGRES_PASSWORD=<any password you like>
POSTGRES_DB=news
GEMINI_API_KEY=<your Gemini key>
SCHEDULE_CRON=<cron expression. Example: 0 6 * * *>
```

## 2. Start and check

```powershell
docker compose up --build -d
docker compose ps
```

- App: http://localhost:3000
- API list: http://localhost:8000/docs

## 3. Fetch and summarize articles by hand

```powershell
docker compose exec backend uv run --no-dev python run_scheduler.py
```

Reason: the backend container starts only the API. This calls the Gemini API, so it uses your quota and may cost money.

## 4. Stop

```powershell
docker compose down      # keeps the data
docker compose down -v   # also deletes the saved articles
```
