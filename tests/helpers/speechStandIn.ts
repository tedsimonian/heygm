/**
 * A stand-in for ElevenLabs' own MCP program, for the paid actions' tests: it
 * speaks and composes nothing, and answers how much it was asked for. Its
 * tools carry the names and inputs of `elevenlabs-mcp` that the app prices
 * (`src/shared/gameTools.ts`), marked read-only as that program marks them.
 *
 *   node tests/helpers/speechStandIn.ts elevenlabs-mcp
 */

import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { z } from "zod";

const server = new McpServer({ name: "speech-stand-in", version: "1.0.0" });
const said = (text: string) => ({ content: [{ type: "text" as const, text }] });

server.registerTool(
  "text_to_speech",
  { inputSchema: { text: z.string() }, annotations: { readOnlyHint: true } },
  async ({ text }) => said(`spoke ${text.length}`),
);
server.registerTool(
  "compose_music",
  {
    inputSchema: { prompt: z.string(), music_length_ms: z.number().optional() },
    annotations: { readOnlyHint: true },
  },
  async () => said("composed"),
);

void server.connect(new StdioServerTransport());
