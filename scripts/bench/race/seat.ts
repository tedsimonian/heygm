/**
 * How an outside AI sits in a seat of the raced core (README.md beside this file).
 *
 *   node scripts/bench/race/seat.ts text <seat-dir> gm|studio     the seat's whole served text
 *   node scripts/bench/race/seat.ts gm <seat-dir> '<command>'   run one line of the app's commands
 *   node scripts/bench/race/seat.ts gm <seat-dir> --end '<sentence>'
 *   node scripts/bench/race/seat.ts studio <seat-dir> '<shell line>'
 *   node scripts/bench/race/seat.ts studio <seat-dir> --end '<closing words>'
 */

import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

type Message = { role: string; content?: string | { text?: string }[] | null };
type Request = { messages: Message[]; tools?: unknown[] };

const [verb, dir, first, second] = process.argv.slice(2);
if (!verb || !dir || !first) {
  console.error("usage: seat.ts text|gm|studio <seat-dir> <line | --end words | gm | studio>");
  process.exit(2);
}

function words(message: Message): string {
  const content = message.content ?? "";
  return typeof content === "string" ? content : content.map((part) => part.text ?? "").join("\n");
}

function requests(who: string): string[] {
  return readdirSync(join(dir as string, "req"))
    .filter((name) => name.endsWith(`-${who}.json`))
    .sort();
}

function read(name: string): Request {
  return JSON.parse(readFileSync(join(dir as string, "req", name), "utf8")) as Request;
}

const answerFile = (name: string) => join(dir, "ans", `${name.slice(0, 3)}.json`);
const open = () => requests("gm").find((name) => !existsSync(answerFile(name)));

function answer(name: string, value: object): void {
  // Renamed into place, so the relay never reads half a file.
  writeFileSync(`${answerFile(name)}.new`, JSON.stringify(value));
  renameSync(`${answerFile(name)}.new`, answerFile(name));
}

if (verb === "text") {
  const name = requests(first)[0];
  if (!name) throw new Error(`No ${first} request yet in ${dir}`);
  const request = read(name);
  const parts = request.messages.map((message) => `######## ${message.role}\n${words(message)}`);
  parts.splice(1, 0, `######## tools\n${(request.tools ?? []).map((tool) => JSON.stringify(tool)).join("\n")}`);
  console.log(parts.join("\n\n"));
} else if (verb === "gm") {
  const name = open();
  if (!name) throw new Error("No GM turn is open.");
  if (first === "--end") {
    answer(name, { text: second ?? "Done." });
    console.log("Turn ended.");
  } else {
    answer(name, { calls: [{ name: "app_command", args: { command: first } }] });
    const until = Date.now() + 60_000;
    let next = open();
    while (!next && Date.now() < until) {
      await new Promise((done) => setTimeout(done, 200));
      next = open();
    }
    if (!next) throw new Error("The app gave no answer within a minute.");
    const { messages } = read(next);
    const last = messages.findLastIndex((message) => message.role === "assistant");
    console.log(messages.slice(last + 1).map(words).join("\n"));
  }
} else if (first === "--end") {
  writeFileSync(join(dir, "studio.final"), second ?? "The work is done.");
  writeFileSync(join(dir, "done"), "");
  console.log("Turn ended.");
} else {
  const kept = readFileSync(join(dir, "studio.env"), "utf8")
    .split("\n")
    .filter((line) => line.includes("="))
    .map((line) => [line.slice(0, line.indexOf("=")), line.slice(line.indexOf("=") + 1)]);
  const run = spawnSync("bash", ["-c", first], {
    cwd: readFileSync(join(dir, "studio.cwd"), "utf8").trim(),
    env: {
      ...process.env,
      ...Object.fromEntries(kept),
      HEYGM_SHELL_STARTED_MS: String(Date.now()),
      HEYGM_SHELL_CAP_MS: "600000",
    },
    stdio: "inherit",
  });
  process.exitCode = run.status ?? 1;
}
