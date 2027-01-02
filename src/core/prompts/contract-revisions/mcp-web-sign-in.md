# The GM hands the person an MCP server's sign-in

From the plan for MCP servers at an address that ask for a sign-in: the sign-in is made in the person's browser, never from the GM's turn.
`integration-add` now takes kind `mcp` with a name and the server's https address, and its card opens the MCP form in Settings → Integrations filled in, where the person's Connect opens the sign-in page.
`integration-add-mcp`'s line says such a server is refused, and that `integration-add` with kind `mcp` offers it instead.
The home of the new words is each line in the action catalog, whose integration lines now live in `src/shared/integrationActions.ts`; no other text changes.
The two lines grow by about 275 characters, about 70 tokens wherever the action catalog is served.
