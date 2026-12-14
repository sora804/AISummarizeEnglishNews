# What is the domain
Collect articles
Summarize articles

Deliver to readers
Manage users

# Overall structure and data flow
## Tables
fetchSite table
id (unique, not null), url()

Article table
id (unique, not null), title (not null), fetchedBody (not null), summarizedBody (may be empty), published at, fetched at, summarized at

## Get
When a GET arrives at the API, fetch id, title, summarizedBody from the Article table
The newest 20
↓

Check that the 3 fields are not empty. If empty, write the error to the log and tell the API side it is an error
↓
The set of 3 fields is passed to the API
↓
On success, the API passes the 3 items to the frontend

## Async processing
It is 8:00!
↓
    |-------------------|
      Scrapy here
    |-------------------|

todos: make this part follow Scrapy's specification

A function starts at 8:00 (8:00 must not be hard-coded)
Take the rows of the fetchSite table out one by one,
  Test: supercronic (cron for containers)
  Production: cron
  Use separate functions for test and production
↓
Fetch the sites in the fetchSite table one by one
With Scrapy

On error, log it and finish. Do not call the next function. Return to the handler and take the next URL
A mechanism to avoid fetching what already exists??
Update time?
↓
If an id already registered in the Article table overlaps, log it and finish. Return to the handler and take the next URL
Why id: title and fetchedBody may change, so they cannot identify an article
↓
    |-------------------|
      Our own code from here
    |-------------------|

Save id, title, fetchedBody to the DB
Here too, first check the DB for duplicates by id. If duplicated, finish. Do not call the next function
↓
    |-------------------|
      Summarization
    |-------------------|
↓
The "summarize" function starts
↓
Fetch the data
How many can we handle? Split if many??
If summarize is not empty
Error???
todos: read the DB design first
Duplicate check, ?? HOW
↓
    |-------------------|
      Gemini API part
    |-------------------|
Put the data into the Gemini API
!! This processing must not be written inside other functions (for changeability)
↓
What if a summary is duplicated?
Allow it and normalize?
↓


Do later
Check duplicates by id, title, and the two bodies; if any, keep only the newer one and physically delete the older one


### Concerns
When a summary is poor and we want to redo it
OK?: when scraping fails
OK: when we want to change the AI

## Login, authentication and authorization flow


todos: write architecture and function input/output types in a separate file
       CI, Docker

## Docker and containers
Dockerfile
compose.yaml
.dockerignore
Prepare separate containers for python, nextjs, and postgreSQL
Prepare all three to unify startup

## CI
Keep as is
## Test design, strategy??

# API design

# Things forbidden to upload to GitHub
.env
API keys
# Things forbidden to hard-code
