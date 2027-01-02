/**
 * A stand-in model that is a mailbox, so an outside AI can sit in each seat of
 * the real core (README.md beside this file). Each request the core makes is
 * written to `req/<n>-<who>.json`. The GM's answers are read from
 * `ans/<n>.json` (`seat.ts gm`). A helper's turn hands its own shell to the
 * outside AI (`seat.ts studio`) and waits for it to finish.
 */

import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";

export type RelayAnswer = {
  text?: string;
  calls?: { name: string; args: Record<string, unknown> }[];
};
type Who = "gm" | "studio" | "side";

/** Only what the task's commands need: a shell's environment can hold sign-ins. */
const KEPT_ENV =
  "^(HEYGM_AXI_|HEYGM_LOAD|HEYGM_GIT_KEY|HEYGM_SHELL_ID|GIT_AUTHOR_|GIT_COMMITTER_|PATH=)";

const USAGE = { prompt_tokens: 0, completion_tokens: 0, total_tokens: 0 };

function whoAsks(body: string, stream: boolean): Who {
  if (!stream) return "side";
  // A small job's helper is served the plain text (`plainJobPrompt`).
  if (/You are a helper|You are helping a person with their project/.test(body)) return "studio";
  return body.includes("You are the GM aboard") ? "gm" : "side";
}

/** A helper's first request in a turn gets the waiting shell call; the next ends the turn. */
function helperAnswer(dir: string, body: string): RelayAnswer {
  const messages = (JSON.parse(body) as { messages: { role: string }[] }).messages;
  if (messages.at(-1)?.role === "tool") {
    const closing = join(dir, "studio.final");
    return { text: existsSync(closing) ? readFileSync(closing, "utf8") : "The work is done." };
  }
  const wait = `env | grep -E '${KEPT_ENV}' > ${dir}/studio.env; pwd > ${dir}/studio.cwd; while [ ! -f ${dir}/done ]; do sleep 1; done; rm -f ${dir}/done; echo finished`;
  return { calls: [{ name: "bash", args: { command: wait } }] };
}

export async function startRelay(
  dir: string,
): Promise<{ port: number; close: () => Promise<void> }> {
  mkdirSync(join(dir, "req"), { recursive: true });
  mkdirSync(join(dir, "ans"), { recursive: true });
  let count = 0;
  const server = createServer((req, res) => {
    const chunks: Buffer[] = [];
    req.on("data", (chunk: Buffer) => chunks.push(chunk));
    req.on("end", async () => {
      const body = Buffer.concat(chunks).toString("utf8");
      count += 1;
      const id = String(count).padStart(3, "0");
      const stream = /"stream":\s*true/.test(body);
      const who = whoAsks(body, stream);
      writeFileSync(join(dir, "req", `${id}-${who}.json`), body);
      let answer: RelayAnswer | undefined;
      if (who === "side") answer = { text: "ordinary" };
      if (who === "studio") answer = helperAnswer(dir, body);
      const saved = join(dir, "ans", `${id}.json`);
      while (!answer) {
        if (existsSync(saved)) answer = JSON.parse(readFileSync(saved, "utf8")) as RelayAnswer;
        else await new Promise((done) => setTimeout(done, 200));
      }
      const calls = answer.calls?.map((call, index) => ({
        index,
        id: `call_${id}_${index}`,
        type: "function",
        function: { name: call.name, arguments: JSON.stringify(call.args) },
      }));
      const said = {
        role: "assistant",
        ...(answer.text ? { content: answer.text } : {}),
        ...(calls ? { tool_calls: calls } : {}),
      };
      const finish_reason = calls ? "tool_calls" : "stop";
      if (!stream) {
        res.writeHead(200, { "content-type": "application/json" });
        res.end(
          JSON.stringify({ id, choices: [{ index: 0, message: said, finish_reason }], usage: USAGE }),
        );
        return;
      }
      const piece = (delta: object, finish: string | null) =>
        res.write(
          `data: ${JSON.stringify({ id, object: "chat.completion.chunk", model: "mock-1", choices: [{ index: 0, delta, finish_reason: finish }], ...(finish ? { usage: USAGE } : {}) })}\n\n`,
        );
      res.writeHead(200, { "content-type": "text/event-stream" });
      piece(said, null);
      piece({}, finish_reason);
      res.end("data: [DONE]\n\n");
    });
  });
  await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
  return {
    port: (server.address() as AddressInfo).port,
    close: async () => {
      server.closeAllConnections();
      server.close();
    },
  };
}
