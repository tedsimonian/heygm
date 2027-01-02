// Its own module, free of the Claude client's SDK: the control profile reads
// the band, and loading the SDK sets a process environment variable.

// An earlier task F1: the person chose a higher, host-owned GM tool-result cap.
// An explicit positive value takes precedence over the client's remote configuration.
export const CLAUDE_GM_MCP_OUTPUT_TOKENS = 100_000;

/**
 * The GM's tool-result band in characters: the client takes a result
 * whose estimate (a quarter token per character) is at most half the cap
 * without counting it (docs/claude-client.md). Each of the seat's
 * tools declares it, or the client saves a result past 50,000 characters to a
 * file and serves a preview the seat has no tool to open.
 */
export const CLAUDE_GM_TOOL_RESULT_CHARACTERS = (CLAUDE_GM_MCP_OUTPUT_TOKENS / 2) * 4;
