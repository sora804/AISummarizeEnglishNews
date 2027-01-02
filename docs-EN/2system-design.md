# System design

What this file covers: the domain, the database tables, how articles reach readers, how articles are collected and summarized, Docker, pointers to CI and CD, the API, and the things that are forbidden. Requirements are in `1requirements.md`. The technologies are in `3techstack.md`.

# What is the domain
The system handles three areas.
- Collect articles
- Summarize articles
- Deliver to readers

# Overall structure and data flow
## Tables
**fetchSite table** (the sites to fetch)
- id (unique, not null)
- url (the type is undecided. The constraints do not allow duplicates or empty strings)

### Registering the URLs to fetch
The content of the fetchSite table is made the same as the list written in the code (the constant `FETCH_SITE_URLS`). This time the list has The Guardian and three sites fetched by RSS (BBC business, and Bloomberg markets / economics) (`1requirements.md`).

Every time `run_scheduler.py` runs, right after the tables are created, the table is made the same as the list. We do not need to INSERT by hand.
- A URL that is in the list but not in the table is added.
- A URL that is in the table but not in the list is deleted. Reason: to apply the end of fetching a site just by removing it from the list, and to avoid fetching it forever because someone forgot to delete it by hand.
- The result is the same however many times it runs. Reason: it is called at every run, so it must not insert duplicates or cause errors.
- Only the rows of fetchSite are deleted. Articles already saved are not deleted. Reason: to keep the saved articles and summaries in the list.
- On failure, it stops with the exception as it is. The additions and deletions are committed together in one step. Reason: to avoid a state where only part of the change is done.

This time the list (`FETCH_SITE_URLS`) has these four URLs:
- `https://www.theguardian.com/uk/business` (not an article, but a page that lists articles. Fetched by scraping)
- `https://feeds.bbci.co.uk/news/business/rss.xml` (RSS)
- `https://feeds.bloomberg.com/markets/news.rss` (RSS)
- `https://feeds.bloomberg.com/economics/news.rss` (RSS)

Reason: if we INSERT URLs by hand, every environment needs manual work, and production (Cloud SQL) needs it every time. If it is in the code, Git keeps the history, and every environment gets the same result.

### Range to fetch (The Guardian UK business)
- What we take: from the articles on the list page, those published within the last 24 hours (the constant `FETCH_WINDOW_HOURS = 24`).
- How we count 24 hours: from the time of the run, back to 24 hours before. We compare the publication time and the run time with time zones attached. Reason: so that the difference between Japan time and UTC does not shift the result.
- Flow: get the list page → collect the article URLs → get the page of each article → read the publication time and drop articles older than 24 hours → pass the rest to the existing flow (save, summarize).
- The publication time is used only for the 24-hour check. It is not saved in the DB. Reason: we decided not to keep the publication time, and a list sorted by fetch time, newest first, is enough.
- An article whose publication time cannot be read is skipped, not saved. It is written to the log. Reason: not to mix in articles that we cannot judge as within 24 hours.
- The range is only the pages that are free to read. We follow `robots.txt` (the file where a site says which pages may be fetched) (`4detail-design.md`, chapter 7). The robots.txt of The Guardian allows fetching the list page and the article pages (checked on 2026-12-27).
- Shape of an article URL: `/<field>/<year>/<month>/<day>/<headline>` (example: `/business/2026/dec/26/...`). We collect only links of this shape as articles.
- Pages we do not take: video (`video`), photo gallery (`gallery`), audio (`audio`), live updates (`live`), and picture (`picture`). If the URL has one of these segments, we skip it. Reason: they have no text to summarize, or their content keeps changing.
- How to read the publication time: first `datePublished` in JSON-LD (article data embedded in the page); if it is missing, `article:published_time` in meta; last, `datetime` of the time tag. Reason: the time tag can show the update time. The JSON-LD of The Guardian is an array, so we also read inside the array.
- Reason for dropping articles older than 24 hours: we run once every morning at 8:00 and take the previous day. This avoids fetching old articles again each time, and keeps the load on the sites and the AI cost low.
- Note: if one day's run is missed, that day's articles cannot be fetched later (they are dropped after 24 hours). We accept the loss. We do not build a way to fetch them again.
- Note: if The Guardian changes its page structure, fetching will fail.
- Note: the list page also has links to articles outside business (for example, most-read articles). We take them too (because they are "on the page"). In the check on 2026-12-27, 13 of the 50 article links were business.
- Duplicates are still judged by id (the hash of the URL). Even if we take 24 hours of articles every day, the same article is saved only once.

### Range to fetch (sites fetched by RSS)
How to fetch BBC business and Bloomberg markets / economics (`1requirements.md`). They are in the list (`FETCH_SITE_URLS`) this time (2027-01-02).
- Method: we do not follow a list page. We get the RSS URL once, and read the title, body, article URL, and publication time from each item. Reason: we decided not to scrape.
- Flow: get the RSS → read the publication time of each item and drop items older than 24 hours → pass the rest to the existing flow (save, summarize). How we count 24 hours, and that the publication time is not saved, are the same as in "Range to fetch (The Guardian UK business)" above.
- The body (fetchedBody) is the body in the RSS. It is not the full article, and it can be short. Reason: we do not get the article page.
- An item whose publication time cannot be read is skipped, not saved. It is written to the log. Reason: same as The Guardian.
- The id is the hash of the article URL, calculated in the same way as for The Guardian. Reason: so that the duplicate check is the same whatever the fetch method. But for an article URL from RSS, we remove everything from `?` (the query string) before using it. Reason: the URLs of BBC have `?at_medium=RSS&at_campaign=rss`, so the URL of the same article would change depending on how we get it (checked on 2027-01-02).
- Saving, summarizing, and deleting old articles are the same whatever the fetch method. Reason: so that the summary process is not split by site.
- Which URLs are fetched by RSS is decided by the constant `RSS_FEED_URLS` in the code. Only the URLs in `FETCH_SITE_URLS` that are also in this constant are fetched as RSS. Reason: we keep one list of sources, without adding to the fetchSite table.
- Note: the RSS body is short (checked on 2027-01-02: about 100 characters for BBC, and about 170 to 430 for Bloomberg; one or two sentences). The quality of the summary may go down. We watch how it goes (Undecided in `4detail-design.md`, chapter 7.5).
- We do not take video pages (decided on 2027-01-02). If a part of the article URL (split by `/`) is `video` or `videos`, we skip that item and write it to the log. Reason: Bloomberg markets has video items mixed in, with `/news/videos/` in the URL. A video has no text to summarize, and The Guardian's videos are not taken either.
- Note: fetching can stop working (the RSS stops updating, the URL changes, or the terms change). We do not fetch CNN because its RSS has stopped updating.
- For the functions, see `4detail-design.md` (`infra/rssReader.py`).

**Article table** (articles and summaries)
- id (unique, not null)
- title (not null)
- fetchedBody (the fetched body, not null)
- summarizedBody (the summary, may be empty)
- fetched at
- summarized at

We do not keep a published time. Reason: the list only needs the newest-first order by fetched time. id, title, and fetchedBody also cannot be an empty string.

The column names in the DB are `id`, `title`, `fetched_body`, `summarized_body`, `fetched_at` (fetched at), and `summarized_at` (summarized at). In the code and the API, we write them in camel case, like `fetchedBody`, `summarizedBody`, and `fetchedAt` (the only difference is how the words are separated, as in `fetched_at` ↔ `fetchedAt`).

`id` is the SHA-256 hash of the article URL (`response.url`), written as a hexadecimal string (64 characters) (`infra/scraper.py`). It has only characters that can go into a URL (0 to 9, a to f), so it can be used as it is in the path of `GET /articles/{id}`.

`title` is in English when it is fetched. When the summary succeeds, it is replaced, together with the summary, by the title translated into Japanese (`saveSummarizedItem`). The original English title is not kept. An article whose summary failed keeps the English title.

## Get
The flow for delivering articles to readers.
1. When a GET arrives at the API, fetch id, title, summarizedBody, and fetchedAt from the Article table (fetchedAt was added to show the fetch time on the screen). Only summarized articles are used (summarizedBody is neither NULL nor an empty string). Reason: an article without a summary has nothing to show to readers. Because the DB search filters them, articles without a summary do not take places in the 20. Take the newest 20.
2. Check that the four fields are not empty. If one is empty, write the error to the log and tell the API side that it is an error. Reason: articles without a summary are already removed by the DB search, so an empty field here means the DB is broken.
3. The set of four fields is passed to the API.
4. On success, the API passes the four items to the frontend.

### Single article Get (for the summary page and the original-source page)
1. When `GET /articles/{id}` arrives, fetch id, title, summarizedBody, fetchedBody, and fetchedAt from the Article table. Only summarized articles are used. Reason: so that an article not in the list cannot be seen by giving its URL. We use the same condition as the list.
2. If there is no article, or it is not summarized, tell the API side 404. Reason: a deleted article is not a problem; it happens normally. An article is deleted 48 hours after its summary.
3. Check that the five fields are not empty. If one is empty, write the error to the log and tell the API side that it is an error. Reason: articles without a summary are already removed by the DB search, so an empty field here means the DB is broken.
4. On success, the API passes the five items to the frontend.

### Creating the tables when the API starts
When the API (uvicorn) starts, it creates the tables if they do not exist (`CreateTable`). `run_scheduler.py` also creates them when it runs, as before. Calling it many times does no harm.

Reason: if the API starts first while the DB is still new, the tables do not exist and `GET /articles` always returns 500 (this happened at the first start in Docker). This way, readers do not need to know that they must run `run_scheduler.py` by hand first.

If the API cannot connect to the DB at start-up, or cannot create the tables, it stops with the exception as it is. Reason: not to start accepting requests in a broken state, and to leave the cause in the log.

### Role of the frontend
- It only shows articles to readers. It shows three things: the list of summaries, one summary, and the original source (the fetched English body). Reason: fetching and summarizing are the job of the backend, and if we keep them apart, a change on one side does not affect the other.
- From the article list API, it receives only four items: id, title, summarizedBody, and fetchedAt.
- From the single article API, it receives only five items: id, title, summarizedBody, fetchedBody, and fetchedAt.
- If the API returns an error, the screen shows that there is an error. Reason: with an empty screen, readers cannot tell the cause.

#### Cache of the frontend (a specification change on 2027-01-02, because the display is slow)
The frontend keeps the backend's responses on the server side for a set time (`"use cache"` of Next.js), so it does not repeat the same fetch. It applies to two APIs: the article list API and the single article API.
- Time: it fetches again after 10 minutes (`revalidate` = 600 seconds), and throws the entry away after 1 day (`expire` = 86400 seconds). Reason: articles change only once a day at 8:00, and a 10-minute delay does little harm to readers. The numbers can be changed later.
- After the 10 minutes, the first access gets the old content, and the data is fetched again in the background (a Next.js behavior). Reason: not to make the reader wait. So the first reader just after the 8:00 update may see the list of the previous day.
- A fetch that failed (an exception) is not kept. Reason: not to keep showing a temporary error for 10 minutes (Next.js does not keep exceptions). A 404 (`null`) of the single article API is kept. Reason: so repeated access to a deleted article does not call the backend.
- The cache is in the memory of each Cloud Run instance. It starts empty when an instance is added or starts from zero. Reason: an external cache would add to the structure and the cost. So this does not solve the slowness right after a start (cold start).
- The list is still fetched at request time, and not at build time. Reason: at build time there is no backend, and the fetch would fail.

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
   - If an id that is already in the Article table overlaps, write it to the log and finish. Return to the handler and take the next URL.
   - Why we use id: title and fetchedBody may change, so they cannot identify an article.
3. **Save (our own code starts here)**
   - Save id, title, and fetchedBody to the DB.
   - Before saving, check the DB for duplicates by id again. If duplicated, finish and return to the handler.
4. **Summarize**
   - The summarize function starts.
   - Take title and body from the Article table.
   - If an item already has a summary, skip it as an error and process the next item. (For what happens when summarizing fails, see "When summarizing fails" below.)
5. **Gemini API part**
   - Put the data into the Gemini API. This processing must not be written inside other functions. Reason: for changeability.
   - Save the result to the Article table in the DB.

### Deleting old articles
We delete from the Article table the articles that were summarized 48 hours ago or more (the constant `SUMMARY_RETENTION_HOURS = 48`). This runs after summarizing in every run (at the end of `fetchHandler`).
- Target: rows whose `summarized time` is at or before "48 hours before the run time". The boundary time is included.
- Not a target: rows not yet summarized (the `summarized time` is empty). Reason: to keep articles that wait for a summary, or whose summary failed, so that they are tried again (see "When summarizing fails").
- The basis is the `summarized time`, not the `fetched time`. Reason: the request says "summarized 48 hours ago or more".
- We delete only rows of Article. We do not delete fetchSite.
- Why they are not fetched again: we take only articles published within 24 hours (`FETCH_WINDOW_HOURS`), and an article that is 48 hours old is out of this range. A deleted article cannot slip through the duplicate check and be saved again.
- Reason: to keep the DB small and to keep old articles out of the list.
- Even if fetching or summarizing fails, the run goes on to the deletion. Reason: so that old articles do not pile up while fetching or summarizing keeps failing. Fetching and summarizing record one failure and go on to the next, so `fetchHandler` runs to the end.
- If the deletion fails, we write it to the log and finish. We do not raise the exception. We try again in the next run. Reason: not to waste the results of fetching and summarizing because of a deletion failure.
- Note: a deletion cannot be undone. The list (GET) is the newest 20, so normally it shows articles within 48 hours.

### When summarizing fails (backend)
Conclusion: an article that failed keeps an empty (null) summary. We record the failure in the log one article at a time, and go on to the next article. We do not stop the whole run. The next run (8:00 next morning) tries again automatically.
Reason: so that one failure does not stop the summaries of other articles.

Causes of failure (all are caught in `summarizeArticle`):
| Cause | Where it happens | Example |
|---|---|---|
| Communication error with the Gemini API | `summarizeText` (`infra/connectAI.py`) | Connection lost, limit exceeded, wrong API key |
| The response has no text | same as above | Blocked by the safety check |
| The response has a wrong shape | `parseSummaryResponse` | Not JSON, or the title or summary field is missing |
| The input is empty | `summarizeText` | The title or body is empty. We raise ValueError before calling the API (reason: not to waste money) |
| Failure to save to the DB | `saveSummarizedItem` | Connection error, no row for the id |

Flow when it fails:
1. `summarizeArticle` catches the exception, whatever the cause, and records it with `logging.exception` (with the article id).
2. We save nothing for that article. `summarized_body` stays null, and `title` stays in English.
3. `summarizeHandler` goes on to summarize the next article. It does not raise an exception.
4. In the run at 8:00 next morning, `summarizeHandler` checks all article ids, and `summarizeRule` makes the articles that are "not summarized" targets again. We need no new mechanism for the retry.

How readers see it:
- Articles with an empty summary are not included in `GET /articles`. The list has only summarized articles. When the summary succeeds, the article appears in the list from the next request.
- Reason (not included): if even one article without a summary is mixed in, the check "the four fields are not empty" turns the whole list into an error (500). This happened in production on 2026-12-27.
- We return an error (500) only when one of the four fields is empty (a DB problem). Articles without a summary are removed at the DB search.

Undecided (reason: we need to see how it runs before we decide):
- There is no retry limit. An article whose summary fails every time (for example, blocked by the safety check) calls Gemini every morning. We will decide whether to add a column that counts failures and set a limit.
- There is no notice of failures. We cannot notice a failure unless we read the log.
- Articles that keep an empty summary do not appear in the list. They stay in the DB, so we will decide how to treat them (a retry limit, deletion).

### Concerns
- Not this time: when a summary is poor and we want to redo it
- OK: when we want to change the AI

## Login, authentication and authorization flow
Not doing it. We do not build a login feature, and anyone can view (`1requirements.md`). Reason: we will change it later, to expose the weak points of our own design.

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
| Success (200) | `[{ "id": string, "title": string, "summarizedBody": string, "fetchedAt": string }, ...]` Newest first, up to 20 items. Only summarized articles. An empty array when there are 0 items |
| Shape of fetchedAt | An ISO 8601 string with a time zone (example: `2026-12-28T08:00:12+00:00`). The DB value `fetched_at` is returned as it is. Reason: with the time zone attached, the display does not shift by the gap between Japan time and UTC. The frontend, which builds the screen, converts it to Japan time |
| Failure (500) | When one of the four fields is empty (a DB problem). `{ "detail": "internal error" }`. We do not return internal details. Reason: not to show internal matters to readers. The details go to the backend log |
| Address | The environment variable `API_BASE_URL`. If it is not set, `http://localhost:8000` for local development. In Docker, `http://backend:8000` |

How the frontend receives it:
- Anything other than 200 is treated as an error, and the screen shows a fixed error message.
- If even one article does not have all four fields, or its fetchedAt cannot be read as a date and time, the whole response is treated as an error. Reason: if we show only a part, we cannot notice that something is missing.

### Single article API (for the summary page and the original-source page. The agreement between backend and frontend. When you change one side, change this too)
| Item | Content |
|---|---|
| Request | `GET /articles/{id}` (`{id}` is the `id` of the article list API) |
| Success (200) | `{ "id": string, "title": string, "summarizedBody": string, "fetchedBody": string, "fetchedAt": string }` Only summarized articles |
| Difference from the list API | It returns `fetchedBody` (the English body we fetched) in addition to the four fields of the list. The summary page uses `summarizedBody`, and the original-source page uses `fetchedBody`. Reason: the two pages use the same API, so we do not add an API. It is only one article, so returning both is not heavy. `fetchedBody` is long, so we do not add it to the list API. Reason: returning it for up to 20 articles every time would be heavy |
| Shape of fetchedAt | Same as the list API |
| Not found (404) | `{ "detail": "not found" }`. When no article has that `id`, or the article is not summarized. Reason: so that an article not in the list cannot be seen by typing its URL. An article is deleted 48 hours after its summary, so a bookmarked URL will become 404 some day |
| Failure (500) | When one of the five fields is empty (a DB problem). `{ "detail": "internal error" }`. We do not return internal details (same reason as the list API) |
| Address | Same as the list API |

How the frontend receives it:
- For 404, it shows "Article not found". Reason: a deleted article is a normal event, not a problem, so we separate it from the error message. The HTTP status of the screen stays 200, and Next.js adds `noindex` (a mark that keeps the page out of search results). Reason: with Cache Components, the frame of the page is sent first, and the status is fixed at 200 (the Next.js docs `loading.md`, "Status codes". Checked by running it on 2026-12-28).
- Anything other than 404 and 200 is treated as an error, and the screen shows a fixed error message.
- If one of the five fields is missing, or fetchedAt cannot be read as a date and time, it is treated as an error.

### Comparison of the fields returned by the two APIs
| Item | Article list API `GET /articles` | Single article API `GET /articles/{id}` |
|---|---|---|
| `id` | Yes | Yes |
| `title` (the translated Japanese title) | Yes | Yes |
| `fetchedAt` | Yes | Yes |
| `summarizedBody` (the Japanese summary) | Yes | Yes |
| `fetchedBody` (the fetched English body) | No | Yes |
| Shape | An array. Newest first, up to 20 items | One object |
| No article, or not summarized | An empty array (not a failure) | 404 |
| One of the fields is empty | 500 | 500 |

- Reason for not putting `fetchedBody` in the list: returning long bodies for up to 20 articles every time would be heavy.
- Reason for putting `summarizedBody` in the single article API: to show the full text on the summary page (a spec change on 2027-01-02. Before that, only the original-source page used this API, so it was not included).
- The API does not return the date and time for display (`fetchedAtText`). The `lib` of the frontend makes it from `fetchedAt`. Reason: converting to Japan time is a need of the screen. See the frontend part of `4detail-design.md`.

# Things forbidden to upload to GitHub
- .env
- API keys

# Things forbidden to hard-code
- Time
- API keys
- The URL of the backend API, used by the frontend. Reason: it changes in each environment.
