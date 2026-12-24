# Detailed design

This document explains how the program is built inside. It describes how the program is divided, which part may use which part (the dependency rules), and which functions exist. The readers are people who read or change the code of this app.

## Design ideas

The main idea is to separate "business decisions" from "talking to the outside". A business decision is, for example, "should we save this article?" or "should we summarize this article?". Talking to the outside means using the database, the Gemini API, Scrapy, or FastAPI.

We separate them because we may want to replace outside parts later. For example, when we change the AI from Gemini to another one, we do not want to change the business decisions too. This idea is based on a design method called Domain-Driven Design (DDD).

The other idea is to write tests first (TDD). If we decide the input and output of each function first, they become the specification for the tests. The steps are in `5how-to-code.md`.

## 1. System context diagram

This diagram shows only the people and the external services outside the system. We drew it to check first what the system connects to. A reader uses the system, the scheduler (cron) starts the system, and the system connects to overseas news sites and the Gemini API.

```mermaid
flowchart LR
    reader[Reader] --> system[AISermerizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[Overseas news sites]
    system --> gemini[Gemini API]
```

## 2. Container diagram

The app runs in three containers (db, backend, frontend). A reader opens the Next.js screen, the screen calls the FastAPI API, and the API reads articles from the database. The other Python process (the handler and cron) calls the news sites and the Gemini API, and writes the results to the database.

```mermaid
flowchart LR
    reader[Reader] --> web[nextjs]
    web --> api[python: FastAPI]
    cron[python: handler + cron] --> db[(postgreSQL)]
    api --> db
    cron --> sites[News sites]
    cron --> gemini[Gemini API]
```

## 3. Directory structure

The backend code is divided into five directories under `backend/`.

| Directory | Role |
| --- | --- |
| `api` | Receives HTTP requests and decides the shape of the returned data |
| `scheduler` | Starts the work at a fixed time |
| `services` | Decides the order of processing (the handler) |
| `domain` | Makes business decisions |
| `infra` | Only talks to the outside: the database, the Gemini API, Scrapy, and loading settings |

A test is placed in the same directory as the file it tests, and is named `original_file_name_test.py`. For example, the test for `services/services.py` is `services/services_test.py`.

## 4. Dependency rules

"A depends on B" means that A's code imports and uses B's code. In this app, we decide the allowed directions as follows.

```mermaid
flowchart TD
    api[api] --> services[services]
    scheduler[scheduler] --> services
    services --> domain[domain]
    infra[infra] --> domain
```

`api` and `scheduler` use `services`. `services` uses `domain`. `infra` also uses `domain`. `domain` does not depend on any other directory.

The reason is to protect the business decisions (`domain`) from changes in outside parts. For example, even if we change the AI, `domain` does not change.

To keep these directions, we have five rules.

1. `domain` does not import FastAPI, Scrapy, google-genai, or a database driver. This way, the tests of the business decisions do not break when an outside part is replaced.
2. Only the startup part hands the real outside parts (`infra`) to `services` (we call this wiring). This keeps wiring in one place and protects the direction of dependencies.
3. `api` and `scheduler` have no business decisions. They only call `services`. This way, the same processing can be used from both HTTP and cron.
4. `infra` modules do not call each other. For example, the database part does not call the Gemini part. This keeps each connection to the outside independent.
5. We check the rules with tests. For example, there is a test that checks what `domain` imports (`domain/dependency_rule_test.py`). This way, the rules do not depend only on people's attention.

## 5. Main functions

| File | Function | Role |
| --- | --- | --- |
| `api/api.py` | `getRouter` | Creates the route for the GET that returns the article list |
| `scheduler/scheduler.py` | `scheduler` | Reads the URLs to fetch, and runs fetching and summarizing |
| same | `buildCrontabLine` | Makes one line of the cron setting from the time in the settings |
| `services/services.py` | `getHandler` | Takes the article list and checks that no field is empty |
| same | `fetchHandler` | Fetches and saves each URL one by one, then starts summarizing |
| same | `summarizeHandler` | Summarizes each article that has no summary, and saves it |
| `domain/HTTPreq.py` | `getRule` | Decides whether the three fields of the list are not empty |
| `domain/fetch.py` | `fetchRule` | Decides whether a fetched article may be saved |
| `domain/summarize.py` | `summarizeRule` | Decides whether an article should be summarized |
| `infra/db.py` | `CreateTable`, `getFetchURL`, `saveArticle`, `getArticle`, `getArticleIds`, `saveSummarizedItem`, `getSummarizedItem` | Only database operations |
| `infra/connectAI.py` | `connectGminiAPI` | Only the connection to the Gemini API |
| same | `summarizeByGemini` | Asks for a translated title and a summary |
| `infra/scraper.py` | `scrapeArticles` | Fetches the article of a URL with Scrapy |
| `infra/settings.py` | `loadSettings` | Reads settings such as the API key from `.env` |
| `wiring.py` | `createRealDependencies` | Collects the real outside parts (the "wiring" in rule 2) |
| `main.py` | `createApp` | Creates the FastAPI app |

For tests, we name each test function `name_of_function_under_test_test`. If putting success and failure in one function makes it too long, we split it into `_success_test` and `_error_test`.

## 6. Function input and output

The main data shapes are defined in `domain/models.py`.

- **Article**: id, title, fetched body, and summary (empty if not summarized yet)
- **SummarizedItem**: id, title, and summary. This is the set of three fields that the API gives to the screen.

The contact points with the outside are defined only as shapes. They are `ArticleRepository` (database operations), `Summarizer` (summarizing), and `Scraper` (fetching articles). The business code uses the outside through these. So in tests, we can pass fake parts instead of real ones.

The summarize function `summarizeByGemini` receives an English title and body (both strings), and returns a Japanese title and a summary (both strings).

## 7. The Scrapy part

The URL to fetch is not written in the program. It is given as an argument. This way, the same part works even when the number of sites grows.

The settings that reduce the load on the sites (the number of retries, the delay between requests, and following `robots.txt`) are decided as constants. `robots.txt` is a file where a site says which parts may be fetched.

Scrapy runs in a separate process. The mechanism that Scrapy uses (the Twisted reactor) cannot be started a second time in the same process.

## 8. Test policy

For each function, we write tests for both the success case and the failure case.

Tests do not call the real Gemini API or real external sites. It costs money, and the results change every time. For the database, tests use a separate test database (`news_test`), so that production data is not broken.

Tests check only what can be seen from outside (input and output). They do not check the order of internal calls. This way, tests do not break easily when we change the implementation.
