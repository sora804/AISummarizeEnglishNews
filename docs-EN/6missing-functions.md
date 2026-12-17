# Missing functions found by AI
Conclusion: the current design doc alone is not enough to implement. The functions, classes and decisions below are missing. Reason: parts that other chapters (2system-design, chapter 7) take for granted are not listed in chapters 5 and 6.

## Missing functions and classes
| Missing | Proposed location | Content | Reason |
| --- | --- | --- | --- |
| The real Scraper | `scrapeArticles(url) -> list[Article]` and the Spider in `infra/scraper.py` | Satisfies `Scraper` in `domain/models.py`. Also add a thin wrapper that runs it in a separate process | Chapter 7 has only the policy; the file and functions are not in chapter 5 |
| Wiring function | Startup part of `api` / `scheduler` | Returns the real db, connectAI and scraper as `HandlerDependencies` | Rule 2 says the startup part hands them over, but that function does not exist |
| Startup entry | `api` side (e.g. `main.py`) | Creates the FastAPI `app` and registers `getRouter` | There is no place to start from |
| Body of scheduler | `scheduler/scheduler.py` | Read the time from settings. Split functions for test (supercronic) and production (cron). Connect `fetchHandler` to `summarizeHandler` | "Do not hard-code 8:00" has not been turned into functions |
| Loading settings | e.g. `loadSettings` in `infra/settings.py` | Read the API key, DB URL and run time from `.env` | No place for secrets and for "no hard-coding" |
| Holding the AI connection | `infra/connectAI.py` | `connectGminiAPI` returns `None`, so it is unclear who owns the connected client. Return the client, or make it a class | The connection cannot be reused |

## Holes in the design doc
- Chapter 6 (input / output types) is unfinished: `getRouter() -> mm`, and the types after `getHandler` are blank. Reflect the types in `domain/models.py`. Reason: 5how-to-code says to write tests only from the arguments and return values in the design doc.
- The table definitions are vague: the meaning of Article's "only one column is filled in" constraint, `published at` / `fetched at` / `summarized at` (not in the code's `Article`), and the type of fetchSite's `url()`.
- How to decide the article ID is undecided (hash of the URL, or the site's own ID). Reason: it is the key for duplicate checks.
- The type used when the 3 fields are empty in GET is undecided. `getRule` is `list -> list` and cannot express an error. Decide between an exception and a result type.
- Splitting when there are many items ("Split?" in 2system-design) is undecided.
- `summarizeByGemini` contains a model name. It conflicts with the requirement "switchable to Claude Haiku", so use a generic name such as `summarize`.

## Priority
1. Fill in the chapter 6 types to match `models.py`
2. Add the real Scraper and the wiring function to chapter 5
3. Decide the type for errors

Reason: once these 3 are decided, we can move on to Red (writing tests) in 5how-to-code.
