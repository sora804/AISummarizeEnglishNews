# Design gaps and what we did about them

This document lists the "missing parts" and "undecided things" that we found during design. We keep it as a record of what was unclear before implementation and how we decided.

We found that the design documents (`2system-design.md` and `4detail-design.md`) alone were not enough to start implementing. So we asked an AI to read them and list the gaps. The missing parts were things that other chapters took for granted, but that were not in the list of functions.

## Missing parts

Six parts were missing. All of them have been added in the implementation.

| Missing | Content | What we did |
| --- | --- | --- |
| The real fetching code | Code that gets the article of a URL with Scrapy | Added in `infra/scraper.py` |
| A wiring function | A function that collects the real database, AI, and fetching code and gives them to the handler | Added in `wiring.py` |
| The app entry point | The place that creates the FastAPI app and registers the routes | Added in `main.py` |
| The scheduled run | Runs fetching and summarizing at the time from the settings | Added in `scheduler/scheduler.py` and `run_scheduler.py`. But the part that runs it automatically is not in the Docker setup yet |
| Loading settings | Reads the API key, the database URL, and the run time from `.env` | Added in `infra/settings.py` |
| Who holds the AI connection | Who keeps the client after connecting | `connectGminiAPI` now returns the connected client |

## Gaps in the design, and later decisions

Some input and output types were blank. Now the shapes of the data are defined in `domain/models.py`, and `api/api.py` and others are written to match them.

Some table definitions were unclear. In the implementation, the article table has the fetch time and the summary time. It does not have a publish time, because we cannot always get it from a site.

The article id is a value calculated from the article URL (a SHA-256 hash). It is the key to find duplicates.

When one of the three fields of the list is empty, it is treated as an error (an exception), and the API returns HTTP 500.

The summarize function `summarizeByGemini` has "Gemini" in its name. This does not match the requirement "we can switch to Claude Haiku". The model name is kept in one constant, `GEMINI_MODEL` in `infra/connectAI.py`, so there is only one place to change when we change the model. We have not decided yet whether to rename the function to a general name such as `summarize`.

## Still undecided

We have not decided whether to split the summarizing work when there are many articles. Now the program checks all articles one by one.

## The order we fixed the design

At that time, we decided the types first. Next, we added the fetching code and the wiring function to the function list. Last, we decided how to handle errors. When these three were decided, we could go to the test-writing step (Red in `5how-to-code.md`).
