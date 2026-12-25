# Design gaps and what we did about them

What this file covers: how the "missing parts" found during design were solved, and what is still "undecided or not built". We keep it as a record of what was unclear before implementation and how we decided.

Conclusion: all the missing functions and classes that we first found have been made. Only the items in "Undecided or not built" below remain. Reason: chapters 5 and 6 of `4backend-detail-design.md` now list the same things as the code.

## Solved

| Missing at that time | Now |
| --- | --- |
| The real fetching code (Scraper) | `scrapeArticles` and `ArticleSpider` in `infra/scraper.py`. It runs in a separate process |
| A wiring function | `createRealDependencies` in `wiring.py` |
| The app entry point | `createApp` in `main.py` and `runScheduler` in `run_scheduler.py` |
| The inside of the scheduler | `scheduler/scheduler.py`. The time is set by the environment variable `SCHEDULE_CRON`. We do not split the function |
| Loading settings | `loadSettings` in `infra/settings.py` |
| Chapter 6 (input and output types) was not finished | We filled in chapter 6 to match the types in `models.py` |
| How to decide the article ID | A hash of the URL (`parseArticle` in `infra/scraper.py`). Reason: sites do not give an article ID |
| The type when one of the three fields is empty in GET | An exception (`ValueError`). The API returns 500 (see "Article list API" in `2system-design.md`) |
| The name of the AI function | We renamed `summarizeByGemini` to `summarizeText`. Reason: the old name did not match the requirement "we can switch to Claude Haiku". `connectGminiAPI` stays as it is, because it is inside `infra` |
| The times in the table | Only `fetched_at` (fetch time) and `summarized_at` (summary time). We do not keep a publish time |

## Undecided or not built

- Automatic run at 8:00 every morning: the backend container has no cron, so we run `run_scheduler.py` by hand. Reason: the requirement "every morning at 8:00" does not work now.
- How to register the URLs to fetch (the `fetch_site` table): there is no way to put them in, so we have to INSERT them by hand.
- Splitting when there are many items (see "How many can we handle?" in `2system-design.md`) is undecided.
- `docs-JA/未決定.md`, which `.github/workflows/cd.yml` refers to, does not exist.

## Priority

1. The automatic run at 8:00 every morning
2. How to register the URLs to fetch

Reason: without 1 and 2, the app cannot collect articles by itself.
