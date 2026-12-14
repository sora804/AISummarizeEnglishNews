# Current Problems
- Japanese news covers overseas topics with little accuracy and little volume.
- Hopping between many news sites is tedious.
- News articles are long.
- Asking an AI in chat is a hassle.
- Reading overseas news sites requires English skills, and there is no time to build them.

# Requirements
Read Japanese summaries of multiple overseas economic and political news sources.
Target users: intellectually curious people, people who must make decisions at work, people who need to anticipate what comes next.

# Functional Requirements
## Scrape overseas news sites
Which overseas sites?
US/UK: BBC, CNN, Reuters, Financial Times, Bloomberg, Al Jazeera English
Arabic region? China region? Decide later.
Which part of each site? The freely available range.

## Save scraped data to the DB
Avoid duplicates.
?? Details to be decided later.

## Summarize scraped data in Japanese with AI (MCP?)
The AI only summarizes.
Also generate opposing views?
MCP or API?? Decided: API.
Which AI?? Start with Gemini, and make it switchable to Claude Haiku.

## Login
Users can choose which sites are shown on the screen by default, which saves effort.

## Save summaries to the DB
Same as scraping.

## Screen
Keep it simple.

# Non-Functional Requirements
## Scraping timing
### When to scrape
Scrape the registered sites every day at 8:00. This keeps cost low.

The same article is fetched only once.
## Summarization timing
Only once, right after the step above.

## Who can view
Anyone.
A login feature is provided, but viewing is open to everyone.

## View limit
When X views per day is reached, stop for that day.
Add later, at deployment time.
