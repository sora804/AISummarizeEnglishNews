# System design

What this file covers: the domain, the database tables, how articles reach readers, how articles are collected and summarized, Docker, CI, the API, and the things that are forbidden. Requirements are in `1requirements.md`. The technologies are in `3techstack.md`.

# What is the domain
The system handles four areas.
- Collect articles
- Summarize articles
- Deliver to readers
- Manage users

# Overall structure and data flow
## Tables
**fetchSite table** (the sites to fetch)
- id (unique, not null)
- url (the type is undecided)

**Article table** (articles and summaries)
- id (unique, not null)
- title (not null)
- fetchedBody (the fetched body, not null)
- summarizedBody (the summary, may be empty)
- published at
- fetched at
- summarized at

There is a memo: "constrain so that only one column is filled in". The meaning is not explained in `docs-JA`, so it is undecided (`6missing-functions.md` also lists it as unclear).

## Get
The flow for delivering articles to readers.
1. When a GET arrives at the API, fetch id, title, and summarizedBody from the Article table. Take the newest 20.
2. Check that the three fields are not empty. If one is empty, write the error to the log and tell the API side that it is an error.
3. The set of three fields is passed to the API.
4. On success, the API passes the three items to the frontend.

## Async processing
The flow that fetches and summarizes automatically at a fixed time (8:00).

1. **Start**
   - A function starts at 8:00. The time 8:00 must not be hard-coded (see also "Things forbidden to hard-code" at the end).
   - For the scheduler, we use supercronic (a cron for containers) in tests, and cron in production. We use separate functions for test and production.
2. **Fetch (Scrapy is used here)**
   - Take the rows of the fetchSite table one by one, and fetch each site with Scrapy.
   - On error, write it to the log and finish. Return to the handler (the function that manages the order of processing) and take the next URL.
   - Whether to have "a mechanism to avoid fetching what already exists", and whether to use the update time, are undecided.
   - If an id that is already in the Article table overlaps, write it to the log and finish. Return to the handler and take the next URL.
   - Why we use id: title and fetchedBody may change, so they cannot identify an article.
3. **Save (our own code starts here)**
   - Save id, title, and fetchedBody to the DB.
   - Before saving, check the DB for duplicates by id again. If duplicated, finish and return to the handler.
4. **Summarize**
   - The summarize function starts.
   - Take title and body from the Article table. How many items we can handle, and whether to split when there are many, are undecided.
   - If an item already has a summary, skip it as an error and process the next item.
   - Normalization and similar points will be decided after reading the DB design (a future task).
5. **Gemini API part**
   - Put the data into the Gemini API. This processing must not be written inside other functions. Reason: for changeability.
   - What to do when a summary is duplicated (allow it and normalize?) is undecided.
   - Save the result to the Article table in the DB.

### Concerns
- Not this time: when a summary is poor and we want to redo it
- Expected to be OK (to be confirmed): when scraping fails
- OK: when we want to change the AI

## Login, authentication and authorization flow
Not doing it. Reason: we will change it later, to expose the weak points of our own design.

## Docker and containers
- What we prepare: Dockerfile, compose.yaml, .dockerignore
- We prepare separate containers for Python, Next.js, and PostgreSQL.
- Reason: we want to unify startup, so we prepare all three.

## CI
What this section covers: the kinds of automatic tests, the tools, and the design on GitHub Actions. The definition is in `.github/workflows/ci.yml`.

Automatic tests
| Kind | What it does | Example |
|---|---|---|
| Static analysis | Looks for writing mistakes without running the code | A variable has a misspelled name |
| Unit test | Checks one part | The function that decides whether to save an article is correct |
| Integration test | Connects parts and checks them | A saved article can be read back from the DB |
| E2E test | Operates from start to end like a user | Open the screen and see the list of summaries |

Kinds of tools for static analysis
| Kind | What it finds | In this project |
|---|---|---|
| Linter | Unused variables, risky ways of writing | In use: Ruff (Python), ESLint (Next.js) |
| Type check | Mistakes such as passing a string where a number is expected | In use: mypy (backend). tsc for the frontend is a future idea |
| Formatter | Messy indentation and line breaks | In use: ruff format |
| Security analysis | Ways of writing that can become vulnerabilities | In use: CodeQL (Python, JavaScript/TypeScript). Vulnerabilities in dependencies are checked by the audit job |

### Design of the automatic tests
They run on GitHub Actions. The stack in `3techstack.md` is assumed (backend: Python + PostgreSQL, frontend: Next.js). The definition is in `.github/workflows/ci.yml`.

Reason: the repository is on GitHub, no extra service is needed, and it fits a budget of zero.

#### When they run
- On a push to `develop` and `main`, and on pull requests to them
- Twice a month (the 1st and the 15th) on a schedule. Only the audit job runs then.
- Reason (push and PR): we do not push directly to `main` (CLAUDE.md), so we find problems in the PR before merging.
- Reason (schedule): a new vulnerability can be published for a dependency even if we do not change the code. This is a personal project before release and not urgent, so twice a month is enough. When production use starts, we will consider weekly runs.

#### How the jobs are split
We split the jobs so that we can see quickly the cause of a failure (which layer, test or vulnerability).

| job | Content | What a failure means |
|---|---|---|
| backend | `ruff check`, `ruff format --check`, `mypy`, `pytest --cov` (uses a PostgreSQL service container; fails if coverage is below the limit) | A writing, type, or behavior mistake, or too few tests |
| frontend | `npm run lint`, `npm test` (Vitest), `npm run build` | A writing, behavior, or build mistake |
| audit | `pip-audit` (backend), `npm audit --audit-level=high` (frontend) | A known vulnerability in a dependency |
| codeql | CodeQL analyzes the backend (Python) and frontend (JavaScript/TypeScript) code | A way of writing that can become a vulnerability |
| promote | When the four jobs above all succeed on develop, move the same commit to main with fast-forward | (runs only on success) |

- backend, frontend, audit, and codeql run in parallel (reason: to shorten the waiting time and to separate the kinds of failure).
- audit fails only for high or above (reason: if it also stops for low and moderate, CI is always red because of problems with no fixed version, and it becomes meaningless).
- promote runs only on a push to develop, and has no `--force` (reason: so that a job with write permission does not run from a PR or a schedule. If main is not an ancestor of develop, it fails without rewriting history, so a person notices).
- We do not allow a merge unless all jobs pass (branch protection). This is a setting on the GitHub side, and it is not written in the workflow.

#### How each kind of test is handled
| Kind | Run in CI | Note |
|---|---|---|
| Static analysis | Yes | Lint of the backend and frontend |
| Unit test | Yes | External services (the Gemini API and external sites) are replaced with fakes, so no network is needed |
| Integration test | Yes | The backend connects to a real PostgreSQL (the test database `news_test`) |
| E2E | No | To keep the scope small |

#### Settings for safety
- External actions (`uses:`) are pinned to a commit SHA, not a tag. Reason: an author can move a tag, and if the author is taken over, malicious code would run in CI. We update the versions with PRs from `.github/dependabot.yml`.
- Permissions are minimal (read only). Only promote, which needs to write, gets `contents: write`.
- Each job has a timeout (10 minutes). Reason: so that a hang or a runaway does not use up the free quota.
- When a new run starts on the same branch, the old run is stopped (`concurrency`). Reason: to save the free running time.
- The test DB in CI is a disposable DB without a password. Reason: it is not exposed to the outside, and we do not need to store a secret. Secrets that CI needs go to GitHub Secrets, and are not written in the workflow.

#### Checks based on CLAUDE.md
Conclusion: we consider automating only the rules that tool settings can express. We do not automate good or bad design. We check it in reviews.
Reason: "one purpose per function" and "no God classes" cannot be judged by a machine, and forcing it would increase false alarms.

The Ruff lint is limited to the basic rules (syntax, unused imports, import order), plus the number of arguments (`PLR0913`) and magic numbers (`PLR2004`). Reason: the wide default rules clash with the names in the design documents (such as `HTTPreq`) and with the policy "write logs in place". The settings are in `backend/pyproject.toml`.

| Rule | Automated | Method (candidate; check that it works when introduced) |
|---|---|---|
| No function with 4 or more arguments | Done | Ruff `PLR0913`, `lint.pylint.max-args = 3` |
| Put numbers in constants | Done | Ruff `PLR2004` (magic numbers). Tests use the constants of `fastapi.status` for HTTP statuses |
| A comment (docstring) on functions | To consider | Ruff `D103` and others (only whether it exists, not its format) |
| Dependency rule (`api` → `services` → `domain` ← `infra`) | Done | `domain/dependency_rule_test.py` checks the imports |
| No Japanese in function and variable names | No | Review |
| One purpose per function and per class | No | Review |
| No dedicated function for logging and error handling | No | Review |
| New code has tests | Done | Found indirectly by the coverage limit (below) |

#### Coverage limit
- backend: 80% (temporary). `pytest --cov` runs in the backend job. The limit is `fail_under` in `pyproject.toml`. Only product code is measured, and test files are not counted.
- Reason: we write tests for all code, so a limit helps us find forgotten tests. We do not use 100%, because some parts, such as startup code, are not worth testing.
- Measured value (without the DB tests): 84%. In CI the DB tests also run, so it will be higher. We will consider raising the limit when it is stable.
- frontend: no limit. We will decide after measuring.

# API design
- A GET method is needed.
- PUT and similar methods are probably not needed.
- We do not create summarize and similar APIs.

# Things forbidden to upload to GitHub
- .env
- API keys

# Things forbidden to hard-code
- Time
- API keys
