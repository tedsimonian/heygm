# Codex web search

An outside request reported a helper with no search tool that opened its task's browser to search the web, met a search engine's check for people, and stalled.
The person approved a plan, whose second part this is: a helper on Codex gets a `web_search` tool that searches with the Codex backend's own hosted web search, the way the pi-web-access Pi package does, without loading that package.

A Pi helper session whose routed provider is Codex now has the app's own `web_search` tool (`createWebSearchTool`, `src/core/pi/codexSearch.ts`): a query in, up to ten pages out between reader-data marks: the pages its answer cited, each with a title, an address and the answer's words citing it, then other pages it found, by address.
Each call runs one search-only one-shot session on the helper's own Codex runtime, whose only user words are the query, and puts that session's usage on the tool's result, which the studio books on the task's account.
Codex's catalog entry now names that tool as its helper search (`ProviderCatalogEntry.studioSearch`), so a Codex helper reads the search line for a helper with a search tool instead of the line for one with none, unless it runs on a computer whose app predates the tool (`noAppSearch`, the `codex-web-search` contract change); every other Pi provider is unchanged.

## Served sentence ledger

- Added (tool description, Codex helpers): Search the web with your Codex plan's own search, with no browser: one query in, up to 10 pages out, marked as data from outside: the pages its answer cited, each with its title, address and the answer's words citing it, then other pages it found, by address.
- Added (tool parameter, Codex helpers): the `query` parameter's description.
- Added (tool answers, Codex helpers): `web_search "<query>": N pages. Read one from your shell to use it.`, its failure line, its no-search line and its no-pages line.
- Added (search session instruction, served to the one-shot search session only): Search the web for the user's query and answer in a few sentences, citing each page you used. Use only what the search finds.
- No sentence is altered: a Codex helper now reads the existing with-a-search-tool sentences with `<tool>` as `web_search`, and, when its task has a browser, the existing sentence that it opens the browser only to use a page, in place of the no-search-tool sentences.

This adds about 90 tokens to a Codex helper's tool list and changes no GM fixed context.
