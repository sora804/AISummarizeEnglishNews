# Scraping (AI proposal)
Spider (fetch for one site)
Receives fetchSite.url and extracts each article's title, fetchedBody, and publication date.
The URL is passed as a Spider argument so it works as the number of sites grows. Do not hard-code the URL in the Spider.
Item (type of fetched data)
Holds id, title, fetchedBody, and publication date.
Per the design doc, title and body can change later, so articles are identified by id. The id is expected to be an immutable value such as the article URL.
Pipeline (processing before saving)
First check the Article table for a duplicate id. If duplicated, log it and do not save.
Otherwise save id, title, and fetchedBody to the DB.
This is where the design doc's "stop on duplicate" is implemented.
Settings
RETRY_TIMES sets the retry count and DOWNLOAD_DELAY sets the fetch interval.
Put numbers in constants or a settings file, following CLAUDE.md's "numbers go in constants".
Set ROBOTSTXT_OBEY = True to reduce load on the target sites.
8:00 trigger side
When calling from FastAPI, run CrawlerProcess in a separate process, not in the same process.
Reason: Scrapy uses the Twisted reactor internally, which cannot be restarted.
