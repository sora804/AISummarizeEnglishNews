
Function input, output
Types, dictionaries and arrays,
Which function classes to prepare. Dependency rules
Write them down

Two diagrams, the "system context diagram" and the "dependency diagram (container diagram)", in Mermaid

# Proposal (from 2system-design.md and 3techstack.md)

Conclusion: write the tests first (TDD). "The handler calls fetching and summarizing in order." Make the AI and the fetching replaceable.
Reason: to follow "the handler manages everything" and "AI calls must not be written inside other functions (for changeability)" in 2system-design.md, and "write tests" in CLAUDE.md.

## 1. System context diagram
Draw only the people and external services outside the system. Reason: to confirm first what it connects to.

```mermaid
flowchart LR
    reader[Reader] --> system[AISummarizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[Overseas news sites]
    system --> gemini[Gemini API]
```

## 2. Dependency diagram (container diagram)
There are 3 containers (3techstack.md, the Docker section of 2system-design.md). Reason: to unify startup.

```mermaid
flowchart LR
    reader[Reader] --> web[nextjs]
    web --> api[python: FastAPI]
    cron[python: handler + cron] --> db[(postgreSQL)]
    api --> db
    cron --> sites[News sites]
    cron --> gemini[Gemini API]
```

## 3. Classes and dependency rules
A function has only one purpose and at most 3 arguments (CLAUDE.md). Group many arguments into a type (dataclass).

| Class | Purpose (only one) | May depend on |
| --- | --- | --- |
| `DailyNewsHandler` | Call fetching then summarizing in order; on failure, move on to the next | `ArticleFetcher`, `ArticleSummarizer` |
| `ArticleFetcher` | Fetch the articles of one site with Scrapy | Scrapy only |
| `ArticleRepository` | Read and write the Article table | DB only |
| `ArticleSummarizer` | Summarize unsummarized articles one by one and save them | `SummaryGenerator` (interface), `ArticleRepository` |
| `SummaryGenerator` (interface) | Create a summary from a body | None |
| `GeminiSummaryGenerator` | Create a summary with the Gemini API | google-genai only |
| `LatestArticleReader` | Get the newest 20 for GET and check for empty fields | `ArticleRepository` |
| `Settings` | Holds constants (20 items, retry count, etc.) and values read from `.env` (`GEMINI_API_KEY`, DB connection target, run time) | None |

Dependency rules:
1. Arrows go one way only, from top to bottom. No cycles. Reason: to keep the impact of a change small.
2. `GeminiSummaryGenerator` implements `SummaryGenerator`. `ArticleSummarizer` knows only the interface. Reason: when we want to change the AI (concerns), nothing else needs to change.
3. Only `ArticleRepository` touches the DB. Reason: to make it easy to swap in a fake in tests.
4. Numbers go in constants in `Settings` (20 items, retry count, fetch interval). Reason: a CLAUDE.md rule.
5. The API key, the DB password, and the run time (8:00) are not written in code, only in `.env`. `Settings` only reads `.env`. `.env` is excluded by `.gitignore` and not put in Git. Reason: hard-coding secrets is forbidden (CLAUDE.md, "Things forbidden to hard-code" in 2system-design.md).

## 4. Function input / output (types)

| Function | input | output | On failure |
| --- | --- | --- | --- |
| `ArticleFetcher.fetch_articles(site_url: str)` | Site URL | `list[FetchedArticle]` | Raise an exception (the handler logs it and moves to the next URL) |
| `ArticleRepository.exists(article_id: str)` | Article id | `bool` | Raise a DB exception |
| `ArticleRepository.save_fetched(article: FetchedArticle)` | Fetched article | `None` | Raise a DB exception |
| `ArticleRepository.list_unsummarized()` | None | `list[Article]` | None (empty list) |
| `ArticleRepository.save_summary(article_id: str, summary: str)` | id, summary | `None` | Raise a DB exception |
| `ArticleRepository.list_latest(limit: int)` | Count | `list[ArticleView]` | None (empty list) |
| `SummaryGenerator.generate(body: str)` | Body | `str` | Raise an exception (skip that article and move on) |
| `LatestArticleReader.read()` | None | `list[ArticleView]` | If a field is empty, raise an exception (the API returns 500; also write to the log) |
| `DailyNewsHandler.run()` | None | `RunResult` (success count, skipped count) | Does not stop on a single failure |

Types (dataclass):
- `FetchedArticle`: `id: str`, `title: str`, `fetched_body: str`, `published_at: datetime`
- `Article`: the fields of `FetchedArticle` + `summarized_body: str | None`
- `ArticleView`: `id: str`, `title: str`, `summarized_body: str`
- `RunResult`: `saved_count: int`, `skipped_count: int`

Undecided (proposal): use an immutable value such as the article URL for `id`. Reason: title and body can change later (2system-design.md).

## 5. Scrapy part
- The Spider receives the URL as an argument. Do not hard-code the URL in the Spider. Reason: so it works as the number of sites grows.
- Settings are constants in `Settings` (`RETRY_TIMES`, `DOWNLOAD_DELAY`, `ROBOTSTXT_OBEY = True`). Reason: to reduce load on the target sites and keep numbers in constants.
- When calling from FastAPI, run it in a separate process. Reason: Scrapy uses the Twisted reactor, which cannot be restarted in the same process. If it is started from cron, this problem does not occur.

## 6. Order of work with TDD
Build each function in the order "write a test (it fails) → pass it with the smallest implementation → tidy up". Reason: if input and output are decided first, the types in this design doc become the tests as they are.

| Order | Target | How to write the test |
| --- | --- | --- |
| 1 | `Settings` | Constants and `.env` values can be read. Fails when `GEMINI_API_KEY` etc. are missing |
| 2 | Types (dataclass) | Can be created with correct values. Fails when a required field is missing |
| 3 | `ArticleRepository` | With a real PostgreSQL (`news_test`), check saving, duplicate detection, and the newest-first 20 |
| 4 | `LatestArticleReader` | With a fake `ArticleRepository`, check success and failure on an empty field |
| 5 | `ArticleSummarizer` | With a fake `SummaryGenerator`, check success, skipping already summarized ones, and moving on when generation fails |
| 6 | `ArticleFetcher` | With a saved HTML sample, articles can be fetched. Fails on broken HTML |
| 7 | `DailyNewsHandler` | With fake parts, check that the next site is processed after one site fails |
| 8 | GET API | With FastAPI's `TestClient`, check 200 and, on failure, 500 |
| 9 | `GeminiSummaryGenerator` | Check with a fake response. Do not call the real API |

Test rules:
- Write both success and failure cases (CLAUDE.md).
- Do not call the real Gemini API or external sites in tests. Reason: it costs money and the results change every time.
- Use `news_test` for the DB. Reason: to avoid breaking production data.
- Check the externally visible behavior (input and output). Do not check the internal call order. Reason: so tests do not break easily when the implementation changes.

## 7. Directory proposal
```
backend/
  app/
    settings.py
    models.py
    repository.py
    fetcher.py
    summarizer.py
    gemini_generator.py
    reader.py
    handler.py
    api.py
  tests/
    (test_*.py with the same names as in app/)
```
