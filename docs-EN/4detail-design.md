# Detailed design

What this file covers: how the program is built inside. For the backend and the frontend, it covers how the directories are divided, the dependency rules, the list of functions with their inputs and outputs, and the test policy. The readers are people who read or change the code of this app.

## Design ideas

The center of the design is to separate "business decisions" from "talking to the outside". A business decision is, for example, "may we save this article?" or "should we summarize this article?". Talking to the outside means using the database, the Gemini API, Scrapy, and FastAPI.

The reason: we may want to replace outside parts later. For example, when we change the AI from Gemini to another one, we do not want to change the business decisions. This idea comes from a design method called Domain-Driven Design (DDD).

Conclusion: we write tests first (TDD). The handler (the function that manages the order of processing) calls fetching and summarizing in order. The AI and the fetching can be replaced. Reason: this follows "the handler manages everything" and "do not write the AI call in other functions (changeability)" in `2system-design.md`, and "write tests" in `CLAUDE.md`. How we work is in `5how-to-code.md`.

# Backend

## 1. System context diagram

A diagram with only the people and external services outside the system. We drew it to check first what the system connects to. Readers use the system, the scheduler (cron) runs the system, and the system connects to overseas news sites and the Gemini API.

```mermaid
flowchart LR
    reader[読者] --> system[AISummarizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[海外ニュースサイト]
    system --> gemini[Gemini API]
```

## 2. Dependency diagram (container diagram)

There are three containers (`3techstack.md`, and the Docker section of `2system-design.md`). Reason: to unify startup. A reader opens the Next.js screen, the screen calls the FastAPI API, and the API reads articles from the database. The other Python process (the handler and cron) calls the news sites and the Gemini API, and writes the results to the database.

```mermaid
flowchart LR
    reader[読者] --> web[nextjs]
    web --> api[python: FastAPI]
    cron[python: ハンドラー + cron] --> db[(postgreSQL)]
    api --> db
    cron --> sites[ニュースサイト]
    cron --> gemini[Gemini API]
```

## 3. Directory structure

A backend test file with test functions is put in `backend/test/`, with the same structure as the product code. The file name is `original_file_name_test.py`. For example, the test of `services/services.py` is `test/services/services_test.py`. Reason: to keep the product code and the tests apart, so that images and deploy files do not contain tests, and to make tests easy to find.

```
backend/
  main.py          Start of FastAPI. Prepares the tables and registers the routers
  wiring.py        Collects the real infra (the place for assembling. Rule 2 of chapter 4)
  run_scheduler.py Entry of cron. Reads the settings, prepares the tables, and runs scheduler
api/
  api.py        HTTP requests, the data to send, and so on
scheduler/
  scheduler.py cron
------------
services/
  services.py Handlers, the order of processing, and so on
  dependencies.py A group of the outside parts the handlers use (HandlerDependencies)

------------
domain/
  models.py   The shapes of data such as articles, and the contracts of outside parts (ArticleRepository, Summarizer, Scraper, RssReader)
  HTTPreq.py What to decide in the GET part
  fetch.py    What do we fetch? Business decisions. The list of URLs to fetch (FETCH_SITE_URLS) is also here
  summarize.py   (Not written)
  retention.py  Which articles are old and must be deleted. Business decision
    
------------
infra/
  db.py Only database operations
  connectAI.py Only the connection to the Gemini API
  scraper.py  Only the part that fetches articles with Scrapy
  rssReader.py  Only the part that fetches articles with RSS (used when we add BBC and Bloomberg. `1requirements.md`)
  settings.py Only the part that reads settings from .env and environment variables
------------
test/
  conftest.py Shared parts used by all tests (a fake DB, and so on)
  api/ domain/ infra/ scheduler/ services/  The same structure as the directories above. Test files go here
  main_test.py wiring_test.py run_scheduler_test.py  Tests of the start-up part
```

## 4. Dependency rules

"A depends on B" means that A's code reads and uses B's code. Conclusion: the arrows point `api`, `scheduler` → `services` → `domain` ← `infra`. `domain` does not depend on any other directory.

Reason: to protect the business decisions (`domain`) from changes in the DB, Gemini, Scrapy, and FastAPI. When we want to change the AI (a concern), we do not need to change `domain`.

```mermaid
flowchart TD
    api[api] --> services[services]
    scheduler[scheduler] --> services
    services --> domain[domain]
    infra[infra] --> domain
```

| Directory | Role | May depend on | Must not depend on |
| --- | --- | --- | --- |
| `api` | Receives HTTP, and decides the shape of the returned data | `services` | `domain`, `infra` |
| `scheduler` | Starts at 8:00 (cron) | `services` | `domain`, `infra` |
| `services` | Handlers. Decide the order of processing | `domain` | `api`, `scheduler`, `infra` |
| `domain` | Business decisions | None | All others |
| `infra` | Only the connections to the outside: DB, Gemini API, Scrapy, and so on | `domain` | `api`, `scheduler`, `services` |
| Start-up part (`main.py`, `wiring.py`, `run_scheduler.py`) | Assembles the parts and starts. No decisions are written here | `api`, `scheduler`, `services`, `infra` | None (no other directory calls it) |

Rules:
1. `domain` does not import FastAPI, Scrapy, google-genai, or a DB driver. Reason: so that the tests of business decisions do not break when we replace an outside part.
2. Only the start-up part (`wiring.py`, called from `main.py` and `run_scheduler.py`) gives the real `infra` objects to `services` (assembling). Reason: to keep the assembling in one place and keep the direction of dependency.
3. `api` and `scheduler` do not contain business decisions. They only call `services`. Reason: so that the same processing can be used from both HTTP and cron.
4. `infra` modules do not call each other (`db.py` does not call `connectAI.py`). Reason: to keep the connections to the outside independent.
5. We find violations with tests. For example, we write a test that checks the imports of `domain` (`test/domain/dependency_rule_test.py`). Reason: not to depend only on people's attention.

## 5. Classes and functions we prepare

Tests are put in `backend/test/`, with the same structure as the product code, as `original_file_name_test.py` (chapter 3). The name of a test function is `name_of_the_tested_function_test`. But if one test function for both the success and error cases would be over 100 lines, or is not suitable for another reason, we use `name_of_the_tested_function_success_test` or `name_of_the_tested_function_error_test`. If this rule cannot be followed, or if it would break `CLAUDE.md`, we do not need to follow it.

```
backend/api/api.py
  getRouter                 Makes a router that has GET /articles and GET /articles/{id}

backend/main.py
  createApp                 Makes the FastAPI app and registers the router
  createRealApp             Creates the tables if they do not exist, and calls createApp with the real infra. `app = createRealApp()` is what uvicorn starts
  createTablesOnStartup     Creates the tables if they do not exist when the API starts (createRealApp registers it as the lifespan)

backend/wiring.py
  createRealDependencies    Collects the real infra (wiring is done only in the start-up part)

backend/run_scheduler.py
  runScheduler              Entry started by cron. Reads the settings, prepares the tables, registers the URLs to fetch, and runs scheduler

backend/scheduler/scheduler.py
  scheduler                 Reads the URLs to fetch and runs fetchHandler (the time is a setting on the cron side)
  buildCrontabLine          Makes one line of crontab. The time comes from the settings
---------------------------------------
backend/services/dependencies.py
  HandlerDependencies       A group of outside parts (repository, scraper, summarizer)

backend/services/services.py
  getHandler                Takes the newest 20, checks the four fields, and returns them (only summarized articles)
  getDetailHandler          Takes one article by id (the five fields for the summary page and the original-source page), checks it, and returns it (only summarized articles)
  registerFetchSites        Updates the fetchSite table to match the list of URLs to fetch (FETCH_SITE_URLS)
  fetchHandler              Fetches and saves URLs one by one, then runs summarizeHandler and deleteExpiredArticles in this order
  fetchUrl                  Fetches articles from one URL and passes them to saveArticleIfNew
  fetchArticles             Gets articles in the way that fits the URL. For an RSS URL it uses rssReader; otherwise it uses scraper
  saveArticleIfNew          Saves an article if it is new
  summarizeHandler          Summarizes and saves the articles that have no summary, one by one
  summarizeArticle          Summarizes and saves one article
  deleteExpiredArticles     Deletes articles that were summarized 48 hours ago or more
---------------------------------------
backend/domain/models.py
  Article                   An article (id, title, fetchedBody, summarizedBody)
  SummarizedItem            The four fields returned by GET /articles (id, title, summarizedBody, fetchedAt)
  ArticleDetail             The five fields returned by GET /articles/{id} (id, title, summarizedBody, fetchedBody, fetchedAt). Its old name was ArticleSource. It now returns the summary too, so we gave it a name that means one article
  ArticleRepository         The contract of DB operations (infra/db.py satisfies it)
  Summarizer                The contract of summarizing (infra/connectAI.py satisfies it)
  Scraper                   The contract of fetching (infra/scraper.py satisfies it)
  RssReader                 The contract of fetching with RSS (infra/rssReader.py satisfies it)

backend/domain/HTTPreq.py
  getRule                   Checks that all four fields returned by GET /articles are not empty
  getDetailRule             Checks that all five fields returned by GET /articles/{id} are not empty

backend/domain/fetch.py
  fetchRule                 Decides whether a fetched article may be saved
  isWithinFetchWindow       Decides whether the publication time is within 24 hours of the run time
  isArticlePageUrl          Decides whether a URL is an article page (a video page is not an article)
  isRssFeedUrl              Decides whether a URL is an RSS feed (whether it is in RSS_FEED_URLS)
  createArticleId           Makes the id of an Article (16 hex characters of SHA-256, 64 characters) from the article URL. Used by both scraper.py and rssReader.py
  FETCH_SITE_URLS           The list of URLs to fetch (a constant). This time The Guardian and three sites fetched by RSS
  RSS_FEED_URLS             The URLs in FETCH_SITE_URLS that are fetched by RSS (a constant). This time BBC business and Bloomberg markets / economics (three URLs)
  FETCH_WINDOW_HOURS        The range of articles to take (hours). 24

backend/domain/summarize.py
  summarizeRule             Decides whether an article should be summarized

backend/domain/retention.py
  getRetentionCutoff        From the run time, gets the boundary time for deletion (48 hours before)
  SUMMARY_RETENTION_HOURS   How long we keep an article after summarizing. 48
---------------------------------------
backend/infra/db.py
  connectDatabase           Connects to the DB
  CreateTable               Creates the tables if they do not exist
  getFetchURL               Returns the list of URLs to fetch
  replaceFetchURL           Adds and deletes rows of fetchSite to match the given list
  saveArticle               Saves an article
  getArticle                Gets one article by id
  getArticleIds             Returns the ids of all articles
  saveSummarizedItem        Saves the summary and the translated title
  deleteSummarizedBefore    Deletes rows whose summarized time is at or before the boundary time
  getSummarizedItem         Gets the four fields, newest first (only summarized articles)
  getArticleDetail          Gets one article by id, as the five fields (only summarized articles)

backend/infra/connectAI.py
  connectGminiAPI           Only connects to the Gemini API
  summarizeText             Asks for a summary. Calls connectGminiAPI first
  parseSummaryResponse      Takes the translated title and the summary out of the Gemini response

backend/infra/scraper.py
  parseArticle              Makes one article from a fetched page
  parseArticleLinks         Collects the article URLs from a list page
  parsePublishedAt          Takes the publication time from an article page
  ArticleSpider             The Scrapy class for fetching. parse follows the article links on a list page, and article pages give the articles
  runSpider                 Fetches one list page with Scrapy
  scrapeArticles            Runs Scrapy in a separate process and gets the articles on a list page that were published within 24 hours

backend/infra/rssReader.py
  parsePublishedAt          Turns the publication time of RSS (RFC 822 format) into a time with a time zone
  parseRssEntries           Collects article candidates (title, body, URL, publication time) from an RSS string
  fetchRssArticles          Gets an RSS URL and returns the articles published within 24 hours

backend/infra/settings.py
  Settings                  The settings (geminiApiKey, databaseUrl, scheduleCron)
  loadSettings              Reads the settings from .env and environment variables
```

## 6. Input and output (types) of the functions

Types of the classes:
```
Article              (backend/domain/models.py)  { id: str, title: str, fetchedBody: str, summarizedBody: str | None = None }
SummarizedItem       (backend/domain/models.py)  { id: str, title: str, summarizedBody: str, fetchedAt: datetime } (when returned by the API, it becomes an ISO 8601 string with a time zone)
ArticleDetail        (backend/domain/models.py)  { id: str, title: str, summarizedBody: str, fetchedBody: str, fetchedAt: datetime } (when returned by the API, fetchedAt becomes an ISO 8601 string with a time zone)
ArticleRepository    (backend/domain/models.py)  Same shape as the functions of db.py (getFetchURL, replaceFetchURL, getArticle, getArticleIds, saveArticle, saveSummarizedItem, deleteSummarizedBefore, getSummarizedItem, getArticleDetail)
Summarizer           (backend/domain/models.py)  Same shape as summarizeText
Scraper              (backend/domain/models.py)  Same shape as scrapeArticles
RssReader            (backend/domain/models.py)  Same shape as fetchRssArticles
HandlerDependencies  (backend/services/dependencies.py)  { repository: ArticleRepository, scraper: Scraper, rssReader: RssReader, summarizer: Summarizer }
RSS_FEED_URLS        (backend/domain/fetch.py)  list[str]. The list of URLs fetched by RSS (a constant). This time three URLs (`https://feeds.bbci.co.uk/news/business/rss.xml`, `https://feeds.bloomberg.com/markets/news.rss`, `https://feeds.bloomberg.com/economics/news.rss`)
Settings             (backend/infra/settings.py)  { geminiApiKey: str, databaseUrl: str, scheduleCron: str }
FETCH_SITE_URLS      (backend/domain/fetch.py)  list[str]. The list of URLs to fetch (a constant). This time The Guardian (`https://www.theguardian.com/uk/business`. Not an article, but a list page) and the three URLs of RSS_FEED_URLS
FETCH_WINDOW_HOURS   (backend/domain/fetch.py)  int. 24
SUMMARY_RETENTION_HOURS (backend/domain/retention.py)  int. 48
```

For talking to the outside (`ArticleRepository`, `Summarizer`, `Scraper`), we decide only the shape, as a "window". The business code uses the outside through this window. So in tests, we can pass fake parts instead of the real ones.

How to read: after `functionName(argumentName: type, ...) -> return type`, the next line says what happens on failure. The order and range are the same as chapter 5. Reason: so that the number of functions does not differ between the two chapters.
```
backend/api/api.py
  getRouter(dependencies)     (dependencies: HandlerDependencies) -> APIRouter
                              Makes a router that has GET /articles and GET /articles/{id}. The API agreements are "Article list API" and "Single article API" in 2system-design.md
                              Success: 200 and an array of {id, title, summarizedBody, fetchedAt} (newest first, up to 20; only summarized articles)
                              Failure: 500 and {"detail": "internal error"} (no internal details are returned; they go to the log)
                              GET /articles/{id}: success is 200 and {id, title, summarizedBody, fetchedBody, fetchedAt}. If there is no such article, or it is not summarized, 404 and {"detail": "not found"} (the LookupError of getDetailHandler becomes 404). Other failures (ValueError, DB errors) are 500 and {"detail": "internal error"}. The API agreement is "Single article API" in 2system-design.md

backend/main.py
  createApp(dependencies)     (dependencies: HandlerDependencies) -> FastAPI
  createRealApp()             () -> FastAPI
                              Creates the tables if they do not exist (calling it many times does no harm). If it cannot connect to the DB or cannot create the tables, an exception is raised (the start-up stops)
                              The tables are created when uvicorn starts (the FastAPI lifespan, a way to run code at start and at end; the function createTablesOnStartup). Reason: importing main alone does not connect to the DB (so that tests can load main)

backend/wiring.py
  createRealDependencies()    () -> HandlerDependencies

backend/run_scheduler.py
  runScheduler()              () -> None
                              If the settings, the DB preparation, or the registration of the URLs to fetch fail, an exception is raised (so that it stays in the cron log)

backend/scheduler/scheduler.py
  scheduler(dependencies)     (dependencies: HandlerDependencies) -> None
                              Failures are written to the log, and no exception goes outside
  buildCrontabLine(schedule, command)
                              (schedule: str, command: str) -> str
                              ValueError if the cron expression does not have 5 fields, or if command is empty
---------------------------------------
backend/services/services.py
  getHandler(dependencies)    (dependencies: HandlerDependencies) -> list[SummarizedItem]
                              The newest 20. ValueError if any of the four fields is empty. DB errors are passed on as they are
  getDetailHandler(articleId, dependencies)
                              (articleId: str, dependencies: HandlerDependencies) -> ArticleDetail
                              Gets one article with getArticleDetail of the repository. LookupError if it returns None (no such article, or not summarized). ValueError if any of the five fields is empty. DB errors are passed on as they are
  registerFetchSites(dependencies)
                              (dependencies: HandlerDependencies) -> None
                              Calls replaceFetchURL of the repository so that the table matches FETCH_SITE_URLS. A failure is passed on as an exception
  fetchHandler(urls, dependencies)
                              (urls: list[str], dependencies: HandlerDependencies) -> None
                              A failure of one item is recorded and we go to the next. No exception goes outside. Even if fetching or summarizing fails, when done it always calls summarizeHandler and deleteExpiredArticles in this order
  fetchUrl(url, dependencies)
                              (url: str, dependencies: HandlerDependencies) -> None
                              Passes the articles got by fetchArticles to saveArticleIfNew (saving and summarizing are the same whatever the fetch method). A failure is recorded and it ends
  fetchArticles(url, dependencies)
                              (url: str, dependencies: HandlerDependencies) -> list[Article]
                              If isRssFeedUrl(url) is True, it gets articles with fetchRssArticles of rssReader. If False, it uses scrapeArticles of scraper (split with early returns, not nested ifs). A failure is passed on as an exception (Reason: fetchUrl records it. One function has one purpose, so getting and recording are separated)
  saveArticleIfNew(article, dependencies)
                              (article: Article, dependencies: HandlerDependencies) -> None
                              An article that is a duplicate or has an empty field is not saved. A failure is recorded and it ends
  summarizeHandler(dependencies)
                              (dependencies: HandlerDependencies) -> None
                              A failure of one item is recorded and we go to the next. No exception goes outside
  summarizeArticle(articleId, dependencies)
                              (articleId: str, dependencies: HandlerDependencies) -> None
                              Does nothing for an article that should not be summarized. A failure (Gemini communication, blocking, response shape, or saving) is recorded and it ends. The article stays with an empty summary and is a target again in the next morning's run ("When summarizing fails" in `2system-design.md`)
  deleteExpiredArticles(dependencies, now)
                              (dependencies: HandlerDependencies, now: datetime) -> None
                              Deletes the articles summarized at or before getRetentionCutoff(now), using deleteSummarizedBefore of the repository. It writes the number of deleted articles to the log. A failure is recorded and it ends; no exception goes outside ("Deleting old articles" in `2system-design.md`)
---------------------------------------
backend/domain/HTTPreq.py
  getRule(items)              (items: list[SummarizedItem]) -> list[SummarizedItem]
                              Checks that all four fields are not empty. ValueError if even one is empty (getSummarizedItem removes articles without a summary, so an empty field is a problem)
  getDetailRule(detail)       (detail: ArticleDetail) -> ArticleDetail
                              Checks that all five fields are not empty. ValueError if even one is empty (getArticleDetail removes articles without a summary, so an empty field is a problem)

backend/domain/fetch.py
  isWithinFetchWindow(publishedAt, now)
                              (publishedAt: datetime, now: datetime) -> bool
                              True if it was published within FETCH_WINDOW_HOURS. False if it is older than 24 hours or in the future. ValueError if there is no time zone
  isArticlePageUrl(url)       (url: str) -> bool
                              False if a part of the URL (split by `/`) is `video` or `videos`. True if not. False for an empty string (Reason: a video has no text to summarize. The rule for RSS is put in domain, apart from `NON_ARTICLE_PATH_SEGMENTS` of The Guardian. infra parts do not call each other)
  isRssFeedUrl(url)           (url: str) -> bool
                              True if it is in RSS_FEED_URLS. False for an empty string
  createArticleId(url)        (url: str) -> str
                              16 hex characters of SHA-256 of url (64 characters). ValueError if url is empty (Reason: not to make an article with an empty id. infra parts do not call each other, so the shared calculation is in domain)
  fetchRule(scrapedArticle, existingArticle)
                              (scrapedArticle: Article, existingArticle: Article | None) -> bool
                              True if it may be saved. False if the id is a duplicate, or if the title or body is empty

backend/domain/summarize.py
  summarizeRule(article)      (article: Article) -> bool
                              True if it should be summarized. False if it is already summarized, or if the title or body is empty

backend/domain/retention.py
  getRetentionCutoff(now)     (now: datetime) -> datetime
                              The time SUMMARY_RETENTION_HOURS hours before now. ValueError if there is no time zone
---------------------------------------
backend/infra/db.py
  connectDatabase()           () -> psycopg.Connection
                              Error if the environment variable DATABASE_URL is missing
  CreateTable()               () -> None
                              Creates the tables if they do not exist
  getFetchURL()               () -> list[str]
                              The list of URLs to fetch
  replaceFetchURL(urls)       (urls: list[str]) -> None
                              Adds the missing URLs and deletes the extra URLs so that the table matches urls (committed in one step). The result is the same however many times it is called. ValueError if a URL is an empty string. On failure, nothing is changed
  saveArticle(article)        (article: Article) -> None
                              Error if the same id already exists
  getArticle(articleId)       (articleId: str) -> Article | None
                              None if it does not exist
  getArticleIds()             () -> list[str]
  saveSummarizedItem(item)    (item: SummarizedItem) -> None
                              LookupError if there is no row for the id
  deleteSummarizedBefore(cutoff)
                              (cutoff: datetime) -> int
                              Deletes rows whose summarized time is at or before cutoff, and returns the number of deleted rows (confirmed in one step). It does not delete rows that are not summarized. ValueError if there is no time zone. On failure, nothing is changed
  getSummarizedItem(limit)    (limit: int) -> list[SummarizedItem]
                              Newest first. Only rows whose summarized_body is neither NULL nor an empty string (filtered in SQL. Reason: so that rows without a summary do not take places in LIMIT). It does not check for empty fields (the check is getRule in domain)
  getArticleDetail(articleId) (articleId: str) -> ArticleDetail | None
                              None if there is no row for the id, or summarized_body is NULL or an empty string (filtered in SQL. Reason: so that an article without a summary cannot be seen by typing its URL. See "Single article API" in 2system-design.md). It does not check for empty fields (the check is getDetailRule in domain)

backend/infra/connectAI.py
  connectGminiAPI()           () -> genai.Client
                              Error if the API key (environment variable) is missing
  summarizeText(fetchedTitle, fetchedBody)
                              (fetchedTitle: str, fetchedBody: str) -> tuple[str, str]
                              Returns (translatedTitle, summarizedBody). ValueError before calling the API if the input is empty
  parseSummaryResponse(responseText)
                              (responseText: str) -> tuple[str, str]
                              ValueError if it is not JSON, or if a field is missing

backend/infra/scraper.py
  parseArticle(response)      (response: Response) -> Article
                              An empty string if the title or body cannot be found (domain decides whether to save)
  parseArticleLinks(response) (response: Response) -> list[str]
                              The article URLs on the list page (no duplicates). An empty list if none is found
  parsePublishedAt(response)  (response: Response) -> datetime | None
                              The publication time with a time zone. None if it cannot be read
  ArticleSpider(url)          __init__(url: str) / parse(response: Response) -> follows the article links on the list page / parseArticlePage(response: Response) -> yields one article dictionary (an Article and publishedAt)
  runSpider(url)              (url: str) -> list[dict]
                              Can be called only once per process. url is a list page
  scrapeArticles(url)         (url: str) -> list[Article]
                              url is a list page. Returns only the articles published within 24 hours (judged by isWithinFetchWindow. The publication time is not put in Article). An article whose publication time cannot be read is skipped. An exception if fetching the list page fails. If one article fails, only that article is skipped

backend/infra/rssReader.py
  parsePublishedAt(pubDateText)
                              (pubDateText: str) -> datetime | None
                              Turns an RFC 822 time into a time with a time zone. None if it cannot be read. If there is no time zone, it is treated as UTC (Reason: always attach one so the check does not shift)
  parseRssEntries(feedText)   (feedText: str) -> list[dict]
                              Each element is { title: str, body: str, url: str, publishedAt: datetime | None }. url is the article URL with everything from `?` (the query string) removed (Reason: to make one URL for the same article. See `2system-design.md`). ValueError if it cannot be read as RSS. An item without a title or body gets an empty string (domain's fetchRule decides whether to save). None if the publication time cannot be read (the time zone is attached)
  fetchRssArticles(url)       (url: str) -> list[Article]
                              url is an RSS URL. Returns only the articles published within 24 hours (judged by isWithinFetchWindow). An item whose publishedAt is None, and an item for which isArticlePageUrl is False (a video page), are skipped (written to the log). The id is createArticleId(article URL). An exception if getting the RSS fails

backend/infra/settings.py
  loadSettings()              () -> Settings
                              ValueError if a required environment variable is missing
```

## 7. Scrapy part

- The Spider receives the URL as an argument. We do not write the URL inside the Spider. Reason: so that it still works when we add more sites.
- The URL we pass is the list page of articles. The Spider follows the article links on the list page and gets the page of each article (The Guardian UK business. See "Range to fetch" in `2system-design.md`).
- The shape of an article URL is the constant `ARTICLE_PATH_PATTERN`, and the segments of pages we do not take are the constant `NON_ARTICLE_PATH_SEGMENTS` (`infra/scraper.py`).
- The output (JSON) of the separate process is written in ASCII only. Reason: so that reading it does not fail in an environment where the character code differs from the parent process (Windows).
- The settings are constants (`RETRY_TIMES`, `DOWNLOAD_DELAY`, `ROBOTSTXT_OBEY = True`). Reason: to reduce the load on the sites, and to put numbers in constants. `robots.txt` is a file where a site says which parts we may fetch.
- If we call it from FastAPI, we run it in a separate process. Reason: Scrapy uses the Twisted reactor, which cannot be restarted in the same process. If cron starts it, this problem does not happen.

## 7.5 RSS part

- The targets are BBC business and Bloomberg markets / economics (`1requirements.md`). We do not use CNN. They are in the list this time (2027-01-02).
- We do not scrape. We do not get article pages; we make an Article only from the RSS items. Reason: we decided in `1requirements.md` not to scrape BBC and Bloomberg.
- The body (fetchedBody) is the body in the RSS (such as description). It is not the full article, and it can be short. The AI summary uses the same summarizeArticle as The Guardian.
- We get the RSS (HTTP) with a standard HTTP client, not Scrapy. Reason: Scrapy needs a separate process, which is heavy for getting one RSS file. We check the original texts of `robots.txt` and each site's terms before adding a site (`1requirements.md`).
- Undecided (Reason: we cannot decide without looking at the real RSS):
  - Whether the RSS body is too short and lowers the quality of the summary (checked on 2027-01-02: the bodies are 100 to 430 characters). If it is not enough, we review the fetch method.
  - Whether to use a library (such as feedparser) to read the RSS, or write it with standard XML parsing.

## 8. Order of working with TDD

We make each function in this order: "write a test (it fails) → make it pass with minimal code → clean up". For how to proceed, see `5how-to-code.md` (common to the backend and the frontend). Reason: if we decide the input and output first, the types in this document become the tests as they are.

Rules for tests:
- Write both success cases and failure cases (`CLAUDE.md`).
- Tests do not call the real Gemini API or external sites. Reason: it costs money, and the result changes every time.
- The DB is `news_test`. Reason: not to break the production data.
- Check the behavior seen from outside (input and output). Do not check the order of internal calls. Reason: so that tests do not break easily when we change the implementation.

# Frontend

## 1. Directory structure

A test file is put in `frontend/test/`, with the same structure as the product code. The file name is `original_file_name_test.tsx` (or `.ts`), the same rule as the backend. Reason: to have one rule and avoid confusion. It also keeps the product code and the tests apart, so that images do not contain tests.

```
frontend/
app/
  layout.tsx          The frame common to all screens (the HTML skeleton)
  page.tsx            The article list screen. Only places components (only assembles the screen)
  articles/[id]/page.tsx  The summary screen (/articles/[id]). Only places components (only assembles the screen)
  articles/[id]/source/page.tsx  The original-source screen (/articles/[id]/source). Only places components (only assembles the screen)
  articles/[id]/not-found.tsx  The screen for when the summary or the original source is not found (shown when notFound() is called. The HTTP status is 200, and noindex is added). We do not put one in source/ (Reason: Next.js uses the nearest not-found.tsx in an upper level, so one file works for both screens. The Next.js docs `not-found.md`)
------------
components/
  ArticleList.tsx     Gets articles from lib and places the cards. It also shows the display for 0 articles and for errors
  ArticleCard.tsx     Shows one article in the list (the title link, fetchedAt, and one line of summarizedBody). It does not call the API
  ArticleTitleLink.tsx  The link from a title in the list to the summary page (`/articles/{id}`). While the page is moving, it shows "Loading..." after the title. The look is in ArticleTitleLink.module.css. It is a part that runs in the browser ('use client'. Reason: useLinkStatus can be used only in the browser). It does not call the API
  ArticleHeader.tsx   One line of title and fetch time. Used in common by ArticleCard, ArticleSummaryView, and ArticleSourceView. The title can be text or a link (Reason: to keep the look the same and to fix it in one place)
  ArticleSummaryLoader.tsx  Gets one article, and the next article (found in the list), and passes them to ArticleSummaryView. It calls notFound() when the article is not found. It also shows the display for errors
  NextArticle.tsx     The display of "次の記事" (Next article) at the bottom of the summary page (in a card with a border only: a label, and ArticleHeader with ArticleTitleLink inside). Its look is in NextArticle.module.css. It does not call the API
  ArticleSourceLoader.tsx   Gets one article from lib and passes it to ArticleSourceView. It calls notFound() when the article is not found. It also shows the display for errors
  BackToSummaryLink.tsx  The "Back to summary" link. It passes the link target `/articles/{id}` and the text to LinkButton. ArticleSourceView uses it
  BackToTopLink.tsx   The "Back to top page" link. It passes the link target `/` and the text to LinkButton. Used in common by ArticleSummaryView, the display for fetching failure, and not-found.tsx (Reason: the same part is used in several places, and we fix it in one place)
  LinkButton.tsx      A link that looks like a button. It takes the link target (href) and the content (text), and shows the link. The look (outline style, size) is decided in LinkButton.module.css. SourceLink, BackToTopLink, and BackToSummaryLink use it (Reason: to keep the rules of the look of the buttons in one place). It has no 'use client' (Reason: `Link` of next/link can be used also from a part that runs on the server). It does not call the API
  LinkButton.module.css  The look of the link that looks like a button. Only LinkButton uses it
  SiteHeading.tsx     The heading (h1). It shows the logo image (`public/images/logo.png`) as a link to `/`. The look (size, border) is decided in SiteHeading.module.css. Used in common by page.tsx, articles/[id]/page.tsx, articles/[id]/source/page.tsx, and not-found.tsx (Reason: to use the same thing in four places and fix it in one place). It does not call the API
  StatusMessage.tsx   The "0 articles" and error messages. Shown with a line on the left (StatusMessage.module.css). Used by ArticleList, ArticleSummaryLoader, and ArticleSourceLoader (Reason: to keep the look of "0 articles" and errors in one place). It does not call the API
  cachedArticles.ts   Keeps the fetched articles on the server side for a set time (`"use cache"` of Next.js). It calls fetchArticles and fetchArticleDetail of lib with the cache. Used by ArticleList, ArticleSummaryLoader, and ArticleSourceLoader (Reason: to keep the caching in one place, and not to bring Next.js into lib). It does not check or format the API data
  siteTitle.ts        The name of the site (the constant SITE_TITLE). Used in common by the heading and the title of the tab (Reason: to fix it in one place)
  SourceLink.tsx      The "View original source" link (`/articles/{id}/source`). ArticleSummaryView uses it. It passes the link target and the text to LinkButton (the text becomes "Loading..." while the page is moving). It is a part that runs in the browser ('use client'. Reason: useLinkStatus can be used only in the browser). It does not call the API
------------
lib/
  articles.ts         Calls the backend API (GET), checks the fields for empty values, checks that fetchedAt can be read as a date and time, and formats the time (fetchedAtText). Only API communication, checking the received values, and formatting for display
------------
test/
  components/ lib/    The same structure as the directories above. Test files go here (example: test/lib/articles_test.ts)
```

How the roles are divided (reason: as with api / domain / infra of the backend, we divide by the reason for change):
- app: which screen shows what. It does not know the inside of the display parts
- components: how to show articles. It leaves the exchange with the API to lib
- lib: how to talk to the API. It also turns the received values into a form the screen can use (a string of Japan time). It does not know how the screen looks

## 2. Dependency rules

Conclusion: the arrows point `app` → `components` → `lib`. `lib` does not depend on any other directory.

Reason: to keep the effect of an API change (URL, fields) only inside `lib`, and not to break the communication code when we change the screen.

```mermaid
flowchart TD
    app[app] --> components[components]
    components --> lib[lib]
```

| Directory | Role | May depend on | Must not depend on |
| --- | --- | --- | --- |
| `app` | Assembles the screen | `components` | `lib` |
| `components` | Display. Only `ArticleList`, `ArticleSummaryLoader`, and `ArticleSourceLoader` call `lib` to get articles, through `cachedArticles`. `cachedArticles` calls the fetch functions of `lib`. The other parts use only the types of `lib` | `lib` | `app` |
| `lib` | API communication, checking the received values, and formatting the time for display | None | `app`, `components`, React, Next.js |

Rules:
1. `lib` does not import React or Next.js. Reason: so that the tests of communication and checking do not break when we change the display parts.
2. Only `lib/articles.ts` calls the backend with `fetch`. Reason: to keep the URL and the checks in one place, so API changes are easy to handle. `"use cache"` and `cacheLife` are written only in `components/cachedArticles.ts`. Reason: to keep the caching in one place, and so that `lib` does not import Next.js (rule 1).
3. The display-only parts (`ArticleCard`, `ArticleHeader`, `ArticleListView`, `ArticleSummaryView`, `ArticleSourceView`, `NextArticleView`) import only the types (`Article`, `ArticleDetail`) from `lib`, and do not call functions. `lib` formats the time (`formatFetchedAt`) when it reads the response, and the parts only show the formatted string (`fetchedAtText`). Reason: so that the display part can be tested only with the data we pass.
4. `app` does not fetch or shape data. Reason: not to mix assembling the screen with handling the data.
5. The API URL is taken only through `getApiBaseUrl`, and is not written in the code (see "Things forbidden to hard-code" in `2system-design.md`). Reason: it changes in each environment.
6. We find violations with tests. For example, we write a test that checks the imports of `lib`. Reason: not to depend only on people's attention.

## 3. Components and functions we prepare

Tests are put in `frontend/test/`, with the same structure as the product code, as `original_file_name_test.tsx` (or `.ts`) (chapter 1). The name of a test function is `name_of_the_tested_function_test` (the same rule as the backend).

```
frontend/app/layout.tsx
  RootLayout            The HTML skeleton common to all screens (not tested. Reason: it is only a frame for the look, and has no decisions)

frontend/app/page.tsx
  Home                  Shows the heading (SiteHeading) and places ArticleList. Shows "Loading" while fetching

frontend/app/articles/[id]/page.tsx
  ArticleSummaryPage    Shows the heading (SiteHeading) and places ArticleSummaryLoader. It does not use Suspense. It has `export const instant = false` (the reason is the same as ArticleSourcePage)
  generateMetadata      Makes the title of the browser tab "article name - 海外news要約byずんだ". It gets the title from getArticleSummaryTitle

frontend/app/articles/[id]/source/page.tsx
  ArticleSourcePage     Shows the heading (SiteHeading) and places ArticleSourceLoader. It does not use Suspense (Reason: while loading, we show it on the button of the list, so the page needs no loading frame. Chapter 3 of 6screen-design.md). It has `export const instant = false` (Reason: a page that waits for fetching without Suspense is stopped by the build check of Cache Components. The Next.js docs `instant.md`)
  generateMetadata      Makes the title of the browser tab "article name(元ソース) - 海外news要約byずんだ" (元ソース means original source) (a function that Next.js calls). It gets the title from getArticleSourceTitle (Reason: app does not call lib. Rule 4 of the dependency rules)

frontend/app/articles/[id]/not-found.tsx
  ArticleNotFound       Shows "記事が見つかりません。記事は、要約から48時間たつと削除されます。" (Article not found. An article is deleted 48 hours after its summary.) and "トップページに戻る" (Back to top page)
---------------------------------------
frontend/components/ArticleList.tsx
  ArticleList           Gets articles with getCachedArticles of cachedArticles and passes them to ArticleListView. It still fetches at request time (`await connection()` stays. Reason: not to call the backend at build time). Shows an error message if fetching fails
  ArticleListView       Makes a list from an array of articles. Shows a guide message for 0 articles. It does not fetch

frontend/components/ArticleCard.tsx
  ArticleCard           Shows one article in the list (ArticleHeader with ArticleTitleLink inside, and one line of summarizedBody)

frontend/components/ArticleTitleLink.tsx
  ArticleTitleLink      Shows a title in the list as a link to the summary page (`/articles/{id}`). While the page is moving, it shows "Loading..." after the title

frontend/components/LinkButton.tsx
  LinkButton            A link that looks like a button. It shows the given link target and content as a link

frontend/components/SourceLink.tsx
  SourceLink            The "View original source" link (`/articles/{id}/source`). While the page is moving, it shows "Loading...". It shows the link with LinkButton

frontend/components/BackToTopLink.tsx
  BackToTopLink         The "Back to top page" link (`/`). It shows the link with LinkButton

frontend/components/BackToSummaryLink.tsx
  BackToSummaryLink     The "Back to summary" link (`/articles/{id}`). It shows the link with LinkButton

frontend/components/SiteHeading.tsx
  SiteHeading           Shows the logo image as a link to `/`, as the heading (h1)

frontend/components/StatusMessage.tsx
  StatusMessage         Shows the "0 articles" and error messages with a look that tells they are states

frontend/components/ArticleHeader.tsx
  ArticleHeader         One line of title and fetch time (the formatted fetchedAtText in a time tag). It does not format

frontend/components/ArticleSummaryLoader.tsx
  ArticleSummaryLoader  Gets one article from lib and passes it to ArticleSummaryView. Calls notFound() if not found, and shows an error message if fetching fails
  ArticleSummaryView    Shows one summary (ArticleHeader, a divider line, summarizedParagraphs as one p per paragraph, and a row of buttons with BackToTopLink on the left and SourceLink on the right). It does not fetch
  getArticleSummaryTitle Gets one article from lib and makes the string for the title of the tab
  loadNextArticle       Gets the list of articles from lib and returns the next article. If fetching fails, it writes to the log and returns null (Reason: the next article is a supplement, so a failure must not break the summary page. See chapter 6 of `6screen-design.md`)

frontend/components/NextArticle.tsx
  NextArticleView       The display of the next article (in a card with a border only: "次の記事", and the title and time, with ArticleTitleLink in ArticleHeader). It does not fetch

frontend/components/ArticleSourceLoader.tsx
  ArticleSourceLoader   Gets one article from lib and passes it to ArticleSourceView. Calls notFound() if not found, and shows an error message if fetching fails
  ArticleSourceView     Shows one original source (ArticleHeader, a divider line, fetchedBody, and BackToSummaryLink). It does not fetch
  getArticleSourceTitle Gets one article from lib and makes the string for the title of the tab
---------------------------------------
frontend/components/cachedArticles.ts
  getCachedArticles       Calls fetchArticles of lib with the cache
  getCachedArticleDetail  Calls fetchArticleDetail of lib with the cache
---------------------------------------
frontend/lib/articles.ts
  getApiBaseUrl         Returns the address. The environment variable API_BASE_URL, or the default value if it is not set
  fetchArticles         Calls GET /articles of the backend. Only communication
  parseArticles         Makes an array of articles from the response (adds the result of formatFetchedAt to each article as fetchedAtText). An exception if even one item is invalid
  isArticle             Checks that one item has all four fields as non-empty strings, and that fetchedAt can be read as a date and time
  formatFetchedAt       Turns fetchedAt into a string of Japan time like "2026年12月28日 17:00"
  findNextArticle       From an array of articles, finds the article one after the given id. It does not communicate
  fetchArticleDetail    Calls GET /articles/{id} of the backend. Only communication
  parseArticleDetail    Makes one article from the response (adds fetchedAtText). An exception if invalid
  isArticleDetail       Checks that the response has all five fields as non-empty strings, and that fetchedAt can be read as a date and time
  isValidDateText       Checks that a string can be read as a date and time. Used by both isArticle and isArticleDetail (Reason: not to write the same check in two places)
  splitParagraphs       Splits the summary string into an array of paragraphs at line breaks
```

The reason for separating `ArticleList` and `ArticleListView`: to separate fetching (communication) from display, so that we can test the display alone with fake articles.

## 4. Input and output (types) of the functions

We write them to match the type in the code (`Article` in `lib/articles.ts`). For the API agreement (URL, success and failure responses), see "Article list API" and "Single article API" in `2system-design.md`. `fetchArticles`, `parseArticles`, `fetchArticleDetail`, and `parseArticleDetail` here follow that agreement. Reason: so that they do not differ from the backend.

```
frontend/app/page.tsx
  Home()                      () -> JSX.Element

frontend/app/articles/[id]/page.tsx
  ArticleSummaryPage(props)   ({ params: Promise<{ id: string }> }) -> Promise<JSX.Element>
                              Takes id from params and passes it to ArticleSummaryLoader. It is not wrapped in Suspense
  generateMetadata(props)     ({ params: Promise<{ id: string }> }) -> Promise<Metadata>
                              Puts the result of getArticleSummaryTitle(id) in title

frontend/app/articles/[id]/source/page.tsx
  ArticleSourcePage(props)    ({ params: Promise<{ id: string }> }) -> Promise<JSX.Element>
                              Takes id from params and passes it to ArticleSourceLoader. It is not wrapped in Suspense
  generateMetadata(props)     ({ params: Promise<{ id: string }> }) -> Promise<Metadata>
                              Puts the result of getArticleSourceTitle(id) in title

frontend/app/articles/[id]/not-found.tsx
  ArticleNotFound()           () -> JSX.Element
                              Returns the element that tells the article is not found (no props)

frontend/components/ArticleList.tsx
  ArticleList()               () -> Promise<JSX.Element>
                              If fetching fails, it does not throw. It returns an element with an error message (details are not shown on the screen; they go to the log)
  ArticleListView(props)      ({ articles: Article[] }) -> JSX.Element
                              If articles is empty, it returns an element with a guide message

frontend/components/ArticleCard.tsx
  ArticleCard(props)          ({ article: Article }) -> JSX.Element
                              The title uses ArticleTitleLink. The summary shows only one line, and the rest becomes "…" (ArticleCard.module.css). It has no button

frontend/components/ArticleTitleLink.tsx
  ArticleTitleLink(props)     ({ id: string, title: string }) -> JSX.Element
                              Shows title as a link to `/articles/{id}`. While the page is moving (useLinkStatus is pending), it adds "Loading..." after title (title does not disappear)

frontend/components/LinkButton.tsx
  LinkButton(props)           ({ href: string, children: ReactNode }) -> JSX.Element
                              Shows a link (a tag) to href, with the look of a button (LinkButton.module.css). It puts children in as they are

frontend/components/SiteHeading.tsx
  SiteHeading()               () -> JSX.Element
                              Puts a link (a tag) to `/` inside h1, and shows the logo image inside it (`/images/logo.png`, 360 wide, about 76 high from the aspect ratio; `alt` is SITE_TITLE) (no props). The size of the image (1276×270) and the display width are constants (LOGO_IMAGE_PATH, LOGO_SOURCE_WIDTH, LOGO_SOURCE_HEIGHT)

frontend/components/StatusMessage.tsx
  StatusMessage(props)        ({ children: ReactNode, role?: "alert" }) -> JSX.Element
                              Shows children in a p with a line on the left (StatusMessage.module.css). role is "alert" only for errors (Reason: "0 articles" is not a problem, so it must not interrupt screen readers)

frontend/components/SourceLink.tsx
  SourceLink(props)           ({ id: string }) -> JSX.Element
                              Shows a link to `/articles/{id}/source` with LinkButton. While the page is moving (useLinkStatus is pending), it changes the text to "Loading..."

frontend/components/BackToSummaryLink.tsx
  BackToSummaryLink(props)    ({ id: string }) -> JSX.Element
                              Shows a link to `/articles/{id}` with LinkButton, with the text "要約に戻る" (Back to summary)

frontend/components/ArticleHeader.tsx
  ArticleHeader(props)        ({ title: ReactNode, fetchedAt: string, fetchedAtText: string }) -> JSX.Element
                              It puts title inside h2 as it is (ArticleTitleLink in the list, and text on the summary and original-source pages. Reason: to make only the list a link, while keeping the look of the title and the order with the date and time in one place). fetchedAt is used for datetime of the time tag, and fetchedAtText is used for display

frontend/components/ArticleSummaryLoader.tsx
  ArticleSummaryLoader(props) ({ id: string }) -> Promise<JSX.Element>
                              The same as ArticleSourceLoader. notFound() for null, and an element with an error message for any other exception
  ArticleSummaryView(props)   ({ detail: ArticleDetail, nextArticle: Article | null }) -> JSX.Element
                              Under ArticleHeader, shows a divider line, each item of summarizedParagraphs in its own p, and a row of buttons with BackToTopLink on the left and SourceLink on the right. lib does the splitting (Reason: like formatFetchedAt, the parts do not format data). If there is a nextArticle, it shows NextArticleView under the row of buttons. If null, it shows nothing
  loadNextArticle(id)         (id: string) -> Promise<Article | null>
                              Passes the result of the list to findNextArticle. It throws no exception. It writes to the log and returns null
                              ArticleSummaryLoader starts fetching the article and loadNextArticle at the same time (Reason: waiting for the two communications one by one makes the display slow)
  getArticleSummaryTitle(id)  (id: string) -> Promise<string>
                              On success, "article name - 海外news要約byずんだ". For null, "記事が見つかりません - 海外news要約byずんだ". For any other exception, "海外news要約byずんだ"

frontend/components/NextArticle.tsx
  NextArticleView(props)      ({ article: Article }) -> JSX.Element
                              Shows a divider line, the label "次の記事", and ArticleHeader (the title is an ArticleTitleLink). The one-line summary is not shown (chapter 3 of `6screen-design.md`)

frontend/components/ArticleSourceLoader.tsx
  ArticleSourceLoader(props)  ({ id: string }) -> Promise<JSX.Element>
                              If getCachedArticleDetail returns null, it calls notFound() (Next.js throws a special exception, and ArticleNotFound is shown. The HTTP status stays 200, and noindex is added). On any other exception, it does not throw. It returns an element with an error message (details are not shown on the screen; they go to the log)
  ArticleSourceView(props)    ({ detail: ArticleDetail }) -> JSX.Element
                              Under ArticleHeader, shows a divider line, fetchedBody, and BackToSummaryLink
  getArticleSourceTitle(id)   (id: string) -> Promise<string>
                              On success, "article name(元ソース) - 海外news要約byずんだ". For null (not found), "記事が見つかりません - 海外news要約byずんだ". For any other exception, "海外news要約byずんだ" (it does not throw, and writes to the log. Reason: so that the title of the tab does not make the whole page an error)
                              It gets the same article as the page itself, but Next.js merges the same fetch in the same request, so the communication with the backend is done once (Memoization in the Next.js docs `glossary.md`. It applies to a GET with the same URL and the same options)
---------------------------------------
frontend/components/cachedArticles.ts
  getCachedArticles(baseUrl)  (baseUrl: string) -> Promise<Article[]>
                              Has `"use cache"` and calls `cacheLife({ stale: 60, revalidate: 600, expire: 86400 })`. It returns the result of fetchArticles(baseUrl) as it is. It does not keep an exception, and throws it as it is. The numbers are constants (CACHE_STALE_SECONDS, CACHE_REVALIDATE_SECONDS, CACHE_EXPIRE_SECONDS). baseUrl is part of the cache key
  getCachedArticleDetail(baseUrl, id)
                              (baseUrl: string, id: string) -> Promise<ArticleDetail | null>
                              The same settings as getCachedArticles. It returns the result of fetchArticleDetail(baseUrl, id) as it is (null is also kept). baseUrl and id are part of the cache key
                              stale (60 seconds) is the time the browser may use the data without asking the server (Reason: with the Next.js default of 5 minutes, the update would show up late)

frontend/lib/articles.ts
  type Article                { id: string, title: string, summarizedBody: string, fetchedAt: string, fetchedAtText: string }
  type ArticleDetail          { id: string, title: string, summarizedBody: string, fetchedBody: string, fetchedAt: string, fetchedAtText: string, summarizedParagraphs: string[] }
                              fetchedAt is the ISO 8601 string the API returned. fetchedAtText is for display in Japan time, added by lib (the API does not return it). summarizedParagraphs is for display, made by lib from summarizedBody with splitParagraphs (the API does not return it)

  getApiBaseUrl()             () -> string
  fetchArticles(baseUrl)      (baseUrl: string) -> Promise<Article[]>
                              An exception if the HTTP status is not 2xx
  parseArticles(data)         (data: unknown) -> Article[]
                              An exception if it is not an array, or if even one item is invalid. Adds fetchedAtText to each item
  isArticle(item)             (item: unknown) -> item is Article
                              true if all four fields are non-empty strings and fetchedAt can be read as a date and time
  formatFetchedAt(fetchedAt)  (fetchedAt: string) -> string
                              Makes "yyyy年M月d日 H:mm" in Japan time (Asia/Tokyo) (month, day, and hour have no leading zero, and the minute has two digits. Example: "2027年1月2日 8:00"). An exception if it cannot be read as a date and time (it is already checked by isArticle and isArticleDetail, so this normally does not happen). Only parseArticles and parseArticleDetail call it (the parts do not)
  findNextArticle(articles, id)
                              (articles: Article[], id: string) -> Article | null
                              Returns the article one after the one whose id matches in articles. null if the matching article is the last. null if no article matches (Reason: for a deleted article, or one older than the 20 items, we cannot decide the next one)
  fetchArticleDetail(baseUrl, id)
                              (baseUrl: string, id: string) -> Promise<ArticleDetail | null>
                              null for 404 (Reason: a deleted article is a normal event, not a problem). An exception for anything other than 404 and 2xx. id is encoded before it goes into the URL (Reason: so that symbols in the id do not make a different URL)
  parseArticleDetail(data)    (data: unknown) -> ArticleDetail
                              An exception if invalid. Adds fetchedAtText and summarizedParagraphs. An exception if there are 0 paragraphs (the summary has only spaces and line breaks) (Reason: if we show an empty summary, no one notices that it is missing. It is shown the same as fetching failed)
  isArticleDetail(item)       (item: unknown) -> item is ArticleDetail
                              true if all five fields are non-empty strings and fetchedAt can be read as a date and time
  isValidDateText(text)       (text: string) -> boolean
                              true if it can be read as a date and time
  splitParagraphs(text)       (text: string) -> string[]
                              Splits at one or more line breaks in a row (\n, \r\n), removes spaces at the start and end of each paragraph, and drops empty paragraphs. An array of one item if there is no line break. An empty array if there are only spaces
```

Why we use `unknown`: we do not know what an API response contains until we run the program. We check it with `isArticle` and `parseArticles` before we treat it as `Article`.

## 5. Order of working with TDD

We make each function in this order: "write a test (it fails) → make it pass with minimal code → clean up". For how to proceed, see `5how-to-code.md` (common to the backend and the frontend). We go in the reverse direction of the dependencies (`lib` → `components` → `app`). Reason: if we build the side that others depend on (`lib`) first, the tests of the parts we build later can use the real types and functions of `lib`.

Rules for tests:
- Write both success cases and failure cases (`CLAUDE.md`).
- Tests do not call the real backend. We replace `fetch` with a fake. Reason: tests can run even when the backend is not running, and the result is the same every time.
- Tests of display parts get fake `Article` and `ArticleDetail` objects. Reason: to check only the display (rule 3 of the dependency rules).

Order:
| # | Target | Tests to write first (success / failure) |
|---|---|---|
| 1 | `lib`: `isValidDateText` | A date and time in ISO 8601 is true / a string that is not a date and time is false |
| 2 | `lib`: `formatFetchedAt`, `findNextArticle` | A UTC date and time becomes "yyyy年M月d日 H:mm" in Japan time (including a case that crosses the date, a case where month, day, and hour have one digit and no leading zero, and a case where the minute has one digit and gets a zero) / an exception if it is not a date and time. findNextArticle: for an article in the middle, the article one after it / null for the last article, for an id that does not match, and for an empty array |
| 3 | `lib`: `isArticle`, `parseArticles` | If the four fields are there, an array with `fetchedAtText` / an exception if a field is empty, a type is wrong, it is not an array, or the date and time cannot be read |
| 4 | `lib`: `fetchArticles`, `getApiBaseUrl` | An array of articles for 200 / an exception for anything other than 2xx. The value of the environment variable if it is set, the default value if not |
| 5 | `lib`: `isArticleDetail`, `parseArticleDetail`, `splitParagraphs` | If the five fields are there, the result has `fetchedAtText` and `summarizedParagraphs`. splitParagraphs splits at line breaks (one, two or more, and `\r\n`), removes spaces at the start and end, and returns one item if there is no line break / an exception if a field is empty, a type is wrong, the date and time cannot be read, or the summary has only spaces and line breaks. splitParagraphs returns an empty array for only spaces |
| 6 | `lib`: `fetchArticleDetail` | One article for 200 / null for 404 / an exception for anything other than 404 and 2xx. The id is encoded before it goes into the URL |
| 7 | `components`: `ArticleHeader`, `LinkButton`, `ArticleTitleLink`, `SourceLink`, `BackToTopLink`, `BackToSummaryLink`, `ArticleCard` | ArticleCard: the link target of the title is `/articles/{id}`, the date and time and the summary are shown, and there is no button / the date and time is shown even for a long title. ArticleHeader shows the title inside h2, for both text and a link. ArticleTitleLink shows both the title and "Loading..." while moving, and only the title otherwise. LinkButton shows a link with the given href and text, and the class of the button look is added / it shows nothing if href is empty (failure side). SourceLink: the link target is `/articles/{id}/source`, and it shows "Loading..." while moving (pending), and "View original source" otherwise. BackToTopLink shows "Back to top page", and the link target is `/`. BackToSummaryLink shows "Back to summary", and the link target is `/articles/{id}`. SiteHeading has the link "海外news要約byずんだ" inside the heading (h1), and the link target is `/`. StatusMessage shows the given text and role / if role is not given, no role is added ("0 articles" is not an alert) |
| 8 | `components`: `cachedArticles` (`getCachedArticles`, `getCachedArticleDetail`), `ArticleListView`, `ArticleList` | cachedArticles is tested with `cacheLife` of `next/cache` replaced by a fake. It returns the result of lib as it is, passes the arguments (baseUrl, id) to lib as they are, and calls `cacheLife` with 60, 600, and 86400 seconds. getCachedArticleDetail returns null as it is / if lib throws, it throws as it is. Whether `"use cache"` really works cannot be checked by a unit test, so we check with a real `next build` and `next start` that the second fetch is faster (Reason: jsdom has no Next.js cache). ArticleList: Articles are listed / a guide message for 0 articles (StatusMessage, no role). If fetching fails, an error message (StatusMessage, `role="alert"`) without details |
| 9 | `components`: `ArticleSummaryView`, `ArticleSummaryLoader`, `getArticleSummaryTitle`, `ArticleSourceView`, `ArticleSourceLoader`, `getArticleSourceTitle` | Summary: the title, the date and time, a divider line, the paragraphs of the summary (one p per paragraph), "Back to top page", "View original source", and the next article ("次の記事", and the title with a link to `/articles/{next id}`, and the time) are shown in this order. If nextArticle is null, "次の記事" is not shown. loadNextArticle returns the next article / returns null without throwing if fetching the list fails. Even if fetching the list fails, the summary is shown. NextArticleView shows the label, the title link, and the time, and does not show the one-line summary. The title of the tab is "article name - 海外news要約byずんだ". Original source: the title, the date and time, a divider line, the English body (`lang="en"`), and "Back to summary" are shown. The title of the tab is "article name(元ソース) - 海外news要約byずんだ" / for both, `notFound()` is called for null, and an error message for an exception. The title of the tab is "記事が見つかりません - 海外news要約byずんだ" for null, and "海外news要約byずんだ" for an exception |
| 10 | `app`: `Home`, `ArticleSummaryPage`, `ArticleSourcePage`, `ArticleNotFound` | The heading and the list (or the summary, or the original source) are placed. The link inside the heading goes to `/` (on all four screens). The id of `params` is passed. `ArticleNotFound` shows the guide message and "Back to top page". The title of `generateMetadata` is the result of getArticleSummaryTitle (getArticleSourceTitle for the original source) / `Home` shows "Loading" while fetching. `ArticleSummaryPage` and `ArticleSourcePage` are not wrapped in Suspense. The guide message of `ArticleNotFound` does not get the look of "0 articles" and errors (StatusMessage) |
| 11 | Dependency rules | `lib` does not import React or Next.js / the display-only parts do not import functions of `lib` |
