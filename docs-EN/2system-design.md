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
- url (the type is undecided. The constraints do not allow duplicates or empty strings)

### Registering the URLs to fetch
The content of the fetchSite table is made the same as the list written in the code (the constant `FETCH_SITE_URLS`). This time the list has only BBC (`1requirements.md`).

Every time `run_scheduler.py` runs, right after the tables are created, the table is made the same as the list. We do not need to INSERT by hand.
- A URL that is in the list but not in the table is added.
- A URL that is in the table but not in the list is deleted. Reason: to apply the end of fetching a site just by removing it from the list, and to avoid fetching it forever because someone forgot to delete it by hand.
- The result is the same however many times it runs. Reason: it is called at every run, so it must not insert duplicates or cause errors.
- Only the rows of fetchSite are deleted. Articles already saved are not deleted. Reason: to keep the saved articles and summaries in the list.
- On failure, it stops with the exception as it is. The additions and deletions are committed together in one step. Reason: to avoid a state where only part of the change is done.

This time the list (`FETCH_SITE_URLS`) has only one URL: `https://www.bbc.com/technology`. This is not an article. It is a page that lists articles.

Reason: if we INSERT URLs by hand, every environment needs manual work, and production (Cloud SQL) needs it every time. If it is in the code, Git keeps the history, and every environment gets the same result.

### Range to fetch (BBC technology)
- What we take: from the articles on the list page, those published within the last 24 hours (the constant `FETCH_WINDOW_HOURS = 24`).
- How we count 24 hours: from the time of the run, back to 24 hours before. We compare the publication time and the run time with time zones attached. Reason: so that the difference between Japan time and UTC does not shift the result.
- Flow: get the list page → collect the article URLs → get the page of each article → read the publication time and drop articles older than 24 hours → pass the rest to the existing flow (save, summarize).
- The publication time is used only for the 24-hour check. It is not saved in the DB. Reason: we decided not to keep the publication time, and a list sorted by fetch time, newest first, is enough.
- An article whose publication time cannot be read is skipped, not saved. It is written to the log. Reason: not to mix in articles that we cannot judge as within 24 hours.
- The range is only the pages that are free to read. We follow `robots.txt` (`4detail-design.md`, chapter 7).
- Reason for dropping articles older than 24 hours: we run once every morning at 8:00 and take the previous day. This avoids fetching old articles again each time, and keeps the load on the sites and the AI cost low.
- Note: if one day's run is missed, that day's articles cannot be fetched later (they are dropped after 24 hours). We accept the loss. We do not build a way to fetch them again.
- Unchecked: how BBC pages are built (the shape of the article links, and where the publication time is written). We will check this on the real pages when we implement it. If BBC changes its page structure, fetching will fail.
- Duplicates are still judged by id (the hash of the URL). Even if we take 24 hours of articles every day, the same article is saved only once.

**Article table** (articles and summaries)
- id (unique, not null)
- title (not null)
- fetchedBody (the fetched body, not null)
- summarizedBody (the summary, may be empty)
- fetched at
- summarized at

We do not keep a published time. Reason: the list only needs the newest-first order by fetched time. id, title, and fetchedBody also cannot be an empty string.

## Get
The flow for delivering articles to readers.
1. When a GET arrives at the API, fetch id, title, and summarizedBody from the Article table. Take the newest 20.
2. Check that the three fields are not empty. If one is empty, write the error to the log and tell the API side that it is an error.
3. The set of three fields is passed to the API.
4. On success, the API passes the three items to the frontend.

### Creating the tables when the API starts
When the API (uvicorn) starts, it creates the tables if they do not exist (`CreateTable`). `run_scheduler.py` also creates them when it runs, as before. Calling it many times does no harm.

Reason: if the API starts first while the DB is still new, the tables do not exist and `GET /articles` always returns 500 (this happened at the first start in Docker). This way, readers do not need to know that they must run `run_scheduler.py` by hand first.

If the API cannot connect to the DB at start-up, or cannot create the tables, it stops with the exception as it is. Reason: not to start accepting requests in a broken state, and to leave the cause in the log.

### Role of the frontend
- It only shows the summaries to readers. Reason: fetching and summarizing are the job of the backend, and if we keep them apart, a change on one side does not affect the other.
- It receives only three items from the API: id, title, and summarizedBody.
- If the API returns an error, the screen shows that there is an error. Reason: with an empty screen, readers cannot tell the cause.

## Async processing
The flow that fetches and summarizes automatically at a fixed time (8:00).

1. **Start**
   - A function starts at 8:00. The time 8:00 must not be hard-coded (see also "Things forbidden to hard-code" at the end).
   - For the scheduler, we use supercronic (a cron for containers) in tests. In production, Cloud Scheduler starts Cloud Run Jobs, and the Jobs run `run_scheduler.py` (`3techstack.md`).
   - We do not use separate functions. The time is set on the cron side (the environment variable `SCHEDULE_CRON`), and cron calls `run_scheduler.py`. Reason: the difference in time can be expressed by a setting.
   - Current status: the backend container starts only the API (uvicorn), and cron is not installed. Fetching and summarizing run only when someone runs `run_scheduler.py` by hand.
   - Registering URLs in the fetchSite table is done by `run_scheduler.py` from the list in the code, as described in "Registering the URLs to fetch" above.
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
- What we prepare: Dockerfile, docker-compose.yml, .dockerignore
- We prepare separate containers for Python, Next.js, and PostgreSQL.
- Reason: we want to unify startup, so we prepare all three.

## CI and CD
CI (automatic tests) and CD (automatic deploy) have moved to `CIandCD.md`. Reason: to separate the topic of operation from the overall design.

# API design
- A GET method is needed.
- PUT and similar methods are probably not needed.
- We do not create summarize and similar APIs.
- The frontend calls only GET. Reason: this is a read-only app, and only the scheduled job of the backend updates the data.

### Article list API (the agreement between backend and frontend. When you change one side, change this too)
| Item | Content |
|---|---|
| Request | `GET /articles` (no arguments) |
| Success (200) | `[{ "id": string, "title": string, "summarizedBody": string }, ...]` Newest first, up to 20 items. An empty array when there are 0 items |
| Failure (500) | When one of the three fields is empty. `{ "detail": "internal error" }`. We do not return internal details. Reason: not to show internal matters to readers. The details go to the backend log |
| Address | The environment variable `API_BASE_URL`. If it is not set, `http://localhost:8000` for local development. In Docker, `http://backend:8000` |

How the frontend receives it:
- Anything other than 200 is treated as an error, and the screen shows a fixed error message.
- If even one article does not have all three fields, the whole response is treated as an error. Reason: if we show only a part, we cannot notice that something is missing.

# Things forbidden to upload to GitHub
- .env
- API keys

# Things forbidden to hard-code
- Time
- API keys
- The URL of the backend API, used by the frontend. Reason: it changes in each environment.
