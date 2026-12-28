# Tech stack

This document explains the languages, libraries, and external services we use, and why we chose them.

## Languages and frameworks

### frontend (the screen)

We use **React** and **Next.js**. We chose React because many people use it and much information is available when we have trouble. We chose Next.js because we want it to handle routing (switching between screens).

The language is **TypeScript**. For tests, we use **Vitest** and **Testing Library**. The linter (a tool that checks the code) is **ESLint**. For styles, we use **CSS Modules** (a `*.module.css` file for each component) and `app/globals.css`, which is shared by the whole app. The frontend is already built (the screen design is in `6screen-design.md`).

### backend (the server side)

We use **Python** and **FastAPI**. Python has many libraries, development is fast, and there are many jobs that use it.

For the web framework, we compared Django and Flask and chose FastAPI. Django comes with an admin screen, but this app does not need it. Compared with Flask, FastAPI uses type hints well and has many API features built in. We want the framework to handle the API part.

### Database

We use **PostgreSQL**.

## External services and libraries

### Scheduling

We run the program at a fixed time. In tests, we use supercronic, a cron that is easy to use inside containers. In production, Cloud Scheduler starts Cloud Run Jobs. Reason: Cloud Run has no always-running process, so a cron inside the server cannot be used. Today, we use neither of them. We run `run_scheduler.py` by hand.

### Scraping (getting articles from web pages)

We chose **Scrapy**. It has built-in features to avoid fetching the same thing twice and to retry when something fails.

We compared these five ways.

1. Parse the HTML
2. Use the JSON that the site uses inside
3. Run a browser to fetch. Slowness is fine, but the cloud cost goes up, so we do not use it.
4. Use Scrapy (fetch one site at a time)
5. Fetch only the difference from last time (an idea to combine with Scrapy)

### AI

We use the **Gemini API** (Google's AI), called from the official library `google-genai`. So that we can change the AI later, the code that calls the AI is kept separate from other code (`4detail-design.md`).

### Hosting (where the app runs)

We chose **Cloud Run on Google Cloud**. Reason: we pay only for what we use, so it fits a budget of zero.

- The backend API: a Cloud Run service
- The fetching and summarizing at 8:00 every morning: Cloud Run Jobs (they run `run_scheduler.py`), started by Cloud Scheduler
- The DB (PostgreSQL): we chose Cloud SQL. Reason: it is inside the same Google Cloud, and Cloud Run can connect to it safely. Note: it has no free quota and always costs money (this does not fit the budget of zero). We will use the smallest setup and review it after we see the cost.
- The frontend (Next.js): a Cloud Run service, separate from the API. Reason: to separate changes and scaling.
- The `db` container for local development is used as it is (Cloud SQL is only for production).
- Region: we chose Belgium (`europe-west1`). All services (Cloud Run, Cloud SQL, Artifact Registry, Cloud Scheduler) use the same region. Note: it is far from Japan, so communication is a little slower (this is allowed, because the app is read-only).
- Details are in the CD part of `CIandCD.md`.

## Current status

We use Python, FastAPI, PostgreSQL, Scrapy, the Gemini API, and Next.js. The frontend already has a screen that shows the list of articles. Automatic runs with supercronic and cron are not in the Docker setup yet.
