# Languages & Frameworks
## frontend
React
Reason: large amount of information available.
Next.js
Reason: we want it to handle routing.

The frontend is not started yet.
## backend
Python
Reason: rich libraries and fast development, many job openings.
FastAPI
Reason: no admin screen needed (compared with Django); type hints, we want it to handle the API, many built-in features (compared with Flask).
## DB
PostgreSQL

# External APIs and Libraries
## External scheduler (async)
Test: supercronic (cron for containers)
Production: cron


## scraping
Decided: Scrapy
Reason: duplicate removal, retries, etc. are built in.

The following are the options
1. HTML parsing
2. Internal JSON
3. Browser: slowness is fine, but cloud cost rises, so rejected.
4. Scrapy (one site)
5+1. Differential fetch

## AI integration
Use the Gemini API.
Use the official google-genai library.
