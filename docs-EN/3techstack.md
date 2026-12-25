# Tech stack

This document explains the languages, libraries, and external services we use, and why we chose them.

## Languages and frameworks

### frontend (the screen)

We use **React** and **Next.js**. We chose React because many people use it and much information is available when we have trouble. We chose Next.js because we want it to handle routing (switching between screens).

### backend (the server side)

We use **Python** and **FastAPI**. Python has many libraries, development is fast, and there are many jobs that use it.

For the web framework, we compared Django and Flask and chose FastAPI. Django comes with an admin screen, but this app does not need it. Compared with Flask, FastAPI uses type hints well and has many API features built in. We want the framework to handle the API part.

### Database

We use **PostgreSQL**.

## External services and libraries

### Scheduling

To run the program at a fixed time, we use cron. In tests, we use supercronic, a cron that is easy to use inside containers. In production, we use normal cron. Today, we use neither of them. We run `run_scheduler.py` by hand.

### Scraping (getting articles from web pages)

We chose **Scrapy**. It has built-in features to avoid fetching the same thing twice and to retry when something fails.

We compared these five ways.

1. Parse the HTML
2. Use the JSON that the site uses inside
3. Run a browser to fetch. Slowness is fine, but the cloud cost goes up, so we do not use it.
4. Use Scrapy (fetch one site at a time)
5. Fetch only the difference from last time (an idea to combine with Scrapy)

### AI

We use the **Gemini API** (Google's AI), called from the official library `google-genai`. So that we can change the AI later, the code that calls the AI is kept separate from other code (`4backend-detail-design.md`).

## Current status

We use Python, FastAPI, PostgreSQL, Scrapy, the Gemini API, and Next.js. The frontend already has a screen that shows the list of articles. Automatic runs with supercronic and cron are not in the Docker setup yet.
