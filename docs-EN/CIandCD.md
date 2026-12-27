# CIandCD

What this file covers: the design of CI (automatic tests) and CD (automatic deploy). CI is the tests and checks on GitHub Actions. CD is the deploy to Google Cloud (Cloud Run). CI is defined in `.github/workflows/ci.yml`, and CD in `.github/workflows/cd.yml`. The hosting decision is in `3techstack.md`.

# CI

CI is a system that runs tests and checks automatically every time we change the code.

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

## Design of the automatic tests
They run on GitHub Actions. The stack in `3techstack.md` is assumed (backend: Python + PostgreSQL, frontend: Next.js). The definition is in `.github/workflows/ci.yml`.

Reason: the repository is on GitHub, no extra service is needed, and it fits a budget of zero.

### When they run
- On a push to `develop` and `main`, and on pull requests to them
- Twice a month (the 1st and the 15th) on a schedule. Only the audit job runs then.
- Reason (push and PR): we do not push directly to `main` (CLAUDE.md), so we find problems in the PR before merging.
- Reason (schedule): a new vulnerability can be published for a dependency even if we do not change the code. This is a personal project before release and not urgent, so twice a month is enough. When production use starts, we will consider weekly runs.

### How the jobs are split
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

### How each kind of test is handled
| Kind | Run in CI | Note |
|---|---|---|
| Static analysis | Yes | Lint of the backend and frontend |
| Unit test | Yes | External services (the Gemini API and external sites) are replaced with fakes, so no network is needed |
| Integration test | Yes | The backend connects to a real PostgreSQL (the test database `news_test`) |
| E2E | No | To keep the scope small |

### Settings for safety
- External actions (`uses:`) are pinned to a commit SHA, not a tag. Reason: an author can move a tag, and if the author is taken over, malicious code would run in CI. We update the versions with PRs from `.github/dependabot.yml`.
- Permissions are minimal (read only). Only promote, which needs to write, gets `contents: write`.
- Each job has a timeout (10 minutes). Reason: so that a hang or a runaway does not use up the free quota.
- When a new run starts on the same branch, the old run is stopped (`concurrency`). Reason: to save the free running time.
- The test DB in CI is a disposable DB without a password. Reason: it is not exposed to the outside, and we do not need to store a secret. Secrets that CI needs go to GitHub Secrets, and are not written in the workflow.

### Checks based on CLAUDE.md
Conclusion: we consider automating only the rules that tool settings can express. We do not automate good or bad design. We check it in reviews.
Reason: "one purpose per function" and "no God classes" cannot be judged by a machine, and forcing it would increase false alarms.

The Ruff lint is limited to the basic rules (syntax, unused imports, import order), plus the number of arguments (`PLR0913`) and magic numbers (`PLR2004`). Reason: the wide default rules clash with the names in the design documents (such as `HTTPreq`) and with the policy "write logs in place". The settings are in `backend/pyproject.toml`.

| Rule | Automated | Method (candidate; check that it works when introduced) |
|---|---|---|
| No function with 4 or more arguments | Done | Ruff `PLR0913`, `lint.pylint.max-args = 3` |
| Put numbers in constants | Done | Ruff `PLR2004` (magic numbers). Tests use the constants of `fastapi.status` for HTTP statuses |
| A comment (docstring) on functions | To consider | Ruff `D103` and others (only whether it exists, not its format) |
| Dependency rule (`api` → `services` → `domain` ← `infra`) | Done | `test/domain/dependency_rule_test.py` checks the imports |
| No Japanese in function and variable names | No | Review |
| One purpose per function and per class | No | Review |
| No dedicated function for logging and error handling | No | Review |
| New code has tests | Done | Found indirectly by the coverage limit (below) |

### Coverage limit
- backend: 80% (temporary). `pytest --cov` runs in the backend job. The limit is `fail_under` in `pyproject.toml`. Only product code is measured, and test files are not counted.
- Reason: we write tests for all code, so a limit helps us find forgotten tests. We do not use 100%, because some parts, such as startup code, are not worth testing.
- Measured value (without the DB tests): 84%. In CI the DB tests also run, so it will be higher. We will consider raising the limit when it is stable.
- frontend: no limit. We will decide after measuring.

# CD

CD is a system that deploys code that passed the checks to production automatically.

Conclusion: `.github/workflows/cd.yml` runs automatically when CI succeeds (`workflow_run`). A manual run (`workflow_dispatch`) is also kept.
Reason: to deploy code that passed the checks without manual work. The manual run is for re-running after a failure.
Note: until the Google Cloud side is ready (see "Undecided"), the automatic run fails.

## Purpose
To deploy the code that CI has checked to production without manual work.

## Content (implemented in `cd.yml`; no run has succeeded until the Google Cloud side is ready)
1. Log in to Google Cloud (Workload Identity Federation. We do not keep a key in GitHub)
2. Build the backend container image and send it to Artifact Registry (the place where images are stored)
3. Update the Cloud Run service (API), the Cloud Run service (frontend), and Cloud Run Jobs (the 8:00 job) with `gcloud`. The frontend image is also built and sent in the same way
4. Cloud Scheduler starts Cloud Run Jobs at 8:00 every morning (the time is a setting; no hard-coding)

## Policy
- The target is Cloud Run (`3techstack.md`)
- No parallel runs (`concurrency`) (reason: if deploys overlap, the versions conflict)
- Login uses Workload Identity Federation (reason: we hold no long-lived secret key, so a leak does little harm)
- Setting values (project ID, region, and so on) are kept in the variables of the `production` environment (reason: they change in each environment)

## How to run
- Automatic: it runs when you push to `develop` and all CI jobs succeed.
- Manual (for re-run): in the Actions tab of GitHub, choose "CD (Cloud Run)" and press "Run workflow".
Reason: so that we can run it again after a failure without changing the code.

## Settings for safety
- External actions (`uses:`) are pinned to a commit SHA (reason: same as CI. To prevent a take-over by moving a tag)
- Permissions are `contents: read` and `id-token: write` (reason: the latter is needed to get a token with Workload Identity Federation)
- The DB address (Cloud SQL) and the API key are kept in Secret Manager, and Cloud Run reads them (reason: not to put secrets in the image or the repository)

## Trigger (decided)
Conclusion: run it after a push, but only "after CI succeeds and `promote` moves main forward".
Reason: to deploy only code that passed the checks. If it ran right after a push, it would also deploy code for which CI failed.

- How: `on: workflow_run` (the target is CI; `completed` and `conclusion == success`; the branch is `develop`)
- Why not `on: push` (main): `promote` pushes to main with `GITHUB_TOKEN`. This push does not start other workflows (a GitHub rule), so CD would not run
- `cd.yml` is already switched to `workflow_run`. The version to deploy is the commit that CI checked (`workflow_run.head_sha`) (reason: `github.sha` points to the latest main, which can differ from the checked version)
- We deploy only a run that CI passed and that was started by a push to `develop` (reason: not to deploy PRs, scheduled runs, or failed runs)

## Undecided
- Preparation on the Google Cloud side: the project, Artifact Registry, Workload Identity Federation, Cloud Scheduler
- Settings on the GitHub side: the variables of the `production` environment `GCP_PROJECT_ID`, `GCP_WORKLOAD_IDENTITY_PROVIDER`, `GCP_SERVICE_ACCOUNT`, `CLOUDSQL_INSTANCE`, `SCHEDULE_CRON`
- Register `DATABASE_URL` and `GEMINI_API_KEY` in Secret Manager (use the same names as in `cd.yml`)
- Register Cloud Scheduler (8:00 every morning, time zone Asia/Tokyo, target `news-fetch-job`). CD does not create it (reason: once made, it does not change, so we do not need to remake it at every deploy)
- Cloud SQL settings: the size of the instance, the region, and the way to connect (from Cloud Run through the Cloud SQL connector). There is no free quota, so we need a cost estimate
- Make the Dockerfile of the frontend ready for production (for example, the standalone output of Next.js). Set `API_BASE_URL` to the URL of the production backend
