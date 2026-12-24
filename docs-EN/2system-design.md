# System design

This document explains where the data is stored and in what order it is processed. Requirements are in `1requirements.md`. The technologies are in `3techstack.md`.

## What the system handles

The system handles four areas (domains): collecting articles, summarizing articles, delivering them to readers, and managing users. We do not build user management (login) in this project.

## Database

The database has two tables.

**The fetch site table (fetchSite)** holds the URLs of the sites to fetch. Its columns are an id and a URL.

**The article table (Article)** holds articles and their summaries. The main columns are the article id, the title, the fetched English body, the summarized Japanese body, the fetch time, and the summary time. The id, the title, and the body cannot be empty. A summary is made after fetching, so it is empty when the article is first saved. We write it when the summary is ready.

The article id is a value calculated from the article URL (a hash called SHA-256). There are two reasons. Some sites have no unique number for an article, so making an id from the URL is reliable. Also, a site may change the title or body later, so they cannot tell us whether two articles are the same.

## How articles reach readers

This is the flow when the reader's screen asks for the article list (a GET request).

1. The API takes the newest 20 rows from the article table. It takes three fields: id, title, and summary.
2. It checks that none of the three fields is empty. If one is empty, it writes an error to the log and the API returns an "error".
3. If all is well, the API returns the sets of three fields to the screen (the frontend).

## How articles are collected and summarized

This process does not depend on the reader. It starts by itself at a fixed time.

### 1. Start

At the fixed time, a function starts the fetching. The time is not written in the program. It is read from the settings, so we do not need to change the program when we change the time. For the scheduler, we use supercronic (a cron made for containers) in tests, and normal cron in production.

### 2. Fetch

The program takes the URLs from the fetch site table one by one and fetches the articles with Scrapy (a library for web scraping).

If an error happens on one site, the program writes it to the log and ends the work for that site. Then it goes back to the function that manages the whole flow (the handler) and moves to the next URL. One failed site must not stop everything.

If a fetched article is already in the article table, the program writes it to the log, ends the work for that article, and moves on. It uses the article id to find duplicates.

### 3. Save

From here, the work is done by our own code, not by a library. The program saves the article id, title, and body in the database. Just before saving, it checks again that the id is not a duplicate. If it is a duplicate, the program does not save it and moves on.

### 4. Summarize

After fetching, the summarize function starts. It takes the title and body from the article table and asks the AI for a summary. If an article already has a summary, it skips that article. If one summary fails, it writes the error to the log and moves to the next article.

The code that sends data to the AI (the Gemini API) is not written inside other functions. It is a separate part. When we want to change the AI, there is only one place to fix.

The AI returns a translated Japanese title and a Japanese summary. The program writes them to the article table.

### What we do not handle now

We do not build a way to redo a summary when its quality is poor. We have not decided what to do when the same summary appears more than once (allow it, or merge it). We have not decided the limit of articles to process at one time, or how to split a large number.

## Login and authentication

We do not build it now. We will add it after the app is done, to test whether our design can handle change.

## Docker (containers)

The app runs in three containers: Python (API), Next.js (screen), and PostgreSQL (database). To start all three with one command, we prepare `Dockerfile`, `compose.yaml`, and `.dockerignore`. How to start them is in `README.md` in the project root.

## API

We use only one GET that returns the article list. We do not need update APIs (such as PUT) now. We also do not make an API that asks for a summary, because the summary is made automatically at a fixed time.

## Rules to follow

Do not upload `.env` and API keys to GitHub. Do not write the time or API keys directly in the program. The reasons are to prevent leaks of secrets, and to avoid changing the program just to change a setting.

## Current status

All the flows above are implemented. But the part that runs automatically at a fixed time is not in the current Docker setup. We run fetching and summarizing by hand (see "How to run" in `README.md`).
