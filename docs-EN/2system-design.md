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
Constrain so that only one column is filled in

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
    
A function starts at 8:00 (8:00 must not be hard-coded)
Take the rows of the fetchSite table out one by one,
  Test: supercronic (cron for containers)
  Production: cron
  Use separate functions for test and production
↓
Fetch the sites in the fetchSite table one by one
With Scrapy

On error, log it and finish. Return to the handler and take the next URL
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
Here too, first check the DB for duplicates by id. If duplicated, finish. Return to the handler.
↓
    |-------------------|
      Summarization
    |-------------------|
↓
The "summarize" function starts
↓
Fetch title and body from the Article table
How many can we handle? Split if many??
If summarize is not empty
Skip that item, error; process the next item in summarization.
todos: normalization etc. after reading the DB design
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
Save to the Article table in the DB

### Concerns
Not this time: when a summary is poor and we want to redo it
OK?: when scraping fails
OK: when we want to change the AI

## Login, authentication and authorization flow
Not doing it
Change it later to expose the weak points of my own design

## Docker and containers
Dockerfile
compose.yaml
.dockerignore
Prepare separate containers for python, nextjs, and postgreSQL
Prepare all three to unify startup

## CI
Keep as is
## Test design, strategy??
No idea

# API design
The GET method is needed
PUT etc. are probably not needed
Do not create summarize etc.



# Things forbidden to upload to GitHub
.env
API keys
# Things forbidden to hard-code
Time, API keys
