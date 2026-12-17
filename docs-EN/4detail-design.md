
Function input, output
Types, dictionaries and arrays,
Which function classes to prepare. Dependency rules
Write them down

Two diagrams, the "system context diagram" and the "dependency diagram (container diagram)", in Mermaid

# Proposal (from 2system-design.md and 3techstack.md)

Conclusion: write the tests first (TDD). "The handler calls fetching and summarizing in order." Make the AI and the fetching replaceable.
Reason: to follow "the handler manages everything" and "AI calls must not be written inside other functions (for changeability)" in 2system-design.md, and "write tests" in CLAUDE.md.

# 1. System context diagram
Draw only the people and external services outside the system. Reason: to confirm first what it connects to.

```mermaid
flowchart LR
    reader[Reader] --> system[AISummarizeEnglishNews]
    scheduler[cron / supercronic] --> system
    system --> sites[Overseas news sites]
    system --> gemini[Gemini API]
```

# 2. Dependency diagram (container diagram)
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

# 3. Directory structure
Test files containing the test functions are placed in the same directory
Name them in the form original_file_test.py

```
backend/
api/
  api.py        httpReq, the data to send, etc.
scheduler/
  scheduler.py cron
------------
services/
  services.py handler, order of processing, etc.

------------
domain/
  HTTPreq.py what to decide in the GET part
  fetch.py    what do we fetch? business decisions
  summarize.py   
    
------------
infra/
  db.py handles DB operations only
  connectAI.py handles only the connection to the Gemini API
  
  
```

# 4. Dependency rules
Conclusion: the arrows point `api`, `scheduler` → `services` → `domain` ← `infra`. `domain` depends on no other directory.
Reason: to protect the business decisions (`domain`) from changes in the DB, Gemini, Scrapy, and FastAPI. When we want to change the AI (concerns), `domain` does not need to change.

```mermaid
flowchart TD
    api[api] --> services[services]
    scheduler[scheduler] --> services
    services --> domain[domain]
    infra[infra] --> domain
```

| Directory | Role | May depend on | Must not depend on |
| --- | --- | --- | --- |
| `api` | Receive HTTP and shape the returned data | `services` | `domain`, `infra` |
| `scheduler` | Start at 8:00 (cron) | `services` | `domain`, `infra` |
| `services` | Handler. Decides the order of processing | `domain` | `api`, `scheduler`, `infra` |
| `domain` | Business decisions | None | Everything else |
| `infra` | Only the connections to the outside: DB, Gemini API, Scrapy, etc. | `domain` | `api`, `scheduler`, `services` |

Rules:
1. `domain` does not import FastAPI, Scrapy, google-genai, or a DB driver. Reason: so that business-decision tests do not break even if an external part is replaced.
2. Only the startup parts of `api` and `scheduler` hand the real `infra` objects to `services` (wire them up). Reason: to keep wiring in one place and preserve the direction of dependencies.
3. `api` and `scheduler` do not contain business decisions. They only call `services`. Reason: so the same processing can be used from both HTTP and cron.
4. `infra` modules do not call each other (`db.py` does not call `connectAI.py`). Reason: to keep the connections to the outside independent of each other.
5. Violations are detected by tests. For example, write a test that checks the imports of `domain`. Reason: so the rule does not depend only on people's attention.

# 5. Classes and functions to prepare
Test files are placed in the same directory as each file, named `original_file_name_test.py` (chapter 3).
Test function names are `name_of_function_under_test_test`.
However, if putting the success and error cases in one test function would exceed 100 lines, or the same function is inconvenient, use `name_of_function_under_test_success_test` or `name_of_function_under_test_error_test`. If this principle cannot be implemented, or CLAUDE.md cannot be followed, the principle above need not be followed.

todo:main.py
```
backend/api/api.py
  getRouter
  
backend/scheduler/scheduler.py
  scheduler
---------------------------------------
backend/services/services.py
  getHandler

  fetchHandler    run the one below when the processing finishes
  summarizeHandler
---------------------------------------
backend/domain/HTTPreq.py
  getRule

backend/domain/fetch.py
  fetchRule

backend/domain/summarize.py
  summarizeRule
---------------------------------------
backend/infra/db.py
  CreateTable
  getFetchURL
  saveArticle
  getArticle
  saveSummarizedItem
  getSummarizedItem

backend/infra/connectAI.py
  connectGminiAPI     handles only the connection part to the Gemini API
  summarizeByGemini   request a summary; call the one above first
```

# 6. Function input / output (types)

```
backend/api/api.py
  getRouter() -> mm
  
backend/scheduler/scheduler.py
  scheduler
---------------------------------------
backend/services/services.py
  getHandler

  fetchHandler    
  summarizeHandler
---------------------------------------
backend/domain/HTTPreq.py
  getRule

backend/domain/fetch.py
  fetchRule

backend/domain/summarize.py
  summarizeRule
---------------------------------------
backend/infra/db.py
  CreateTable
  getFetchURL
  saveArticle
  getArticle
  saveSummarizedItem
  getSummarizedItem

backend/infra/connectAI.py
  connectGminiAPI    () -> none
  summarizeByGemini  (fetchedTitle:str,fetchedBody:str) ->(translatedTitle:str,summarizedBody:str)
  ```

# 7. Scrapy part
- The Spider receives the URL as an argument. Do not hard-code the URL in the Spider. Reason: so it works as the number of sites grows.
- Settings are constants (`RETRY_TIMES`, `DOWNLOAD_DELAY`, `ROBOTSTXT_OBEY = True`). Reason: to reduce load on the target sites and keep numbers in constants.
- When calling from FastAPI, run it in a separate process. Reason: Scrapy uses the Twisted reactor, which cannot be restarted in the same process. If it is started from cron, this problem does not occur.

# 8. Order of work with TDD
Build each function in the order "write a test (it fails) → pass it with the smallest implementation → tidy up". Reason: if input and output are decided first, the types in this design doc become the tests as they are.

Test rules:
- Write both success and failure cases (CLAUDE.md).
- Do not call the real Gemini API or external sites in tests. Reason: it costs money and the results change every time.
- Use `news_test` for the DB. Reason: to avoid breaking production data.
- Check the externally visible behavior (input and output). Do not check the internal call order. Reason: so tests do not break easily when the implementation changes.
