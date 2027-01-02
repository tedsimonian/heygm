/**
 * Runs the registry's reviewer with Claude Code (docs/public-ci.md, "The registry"). It has no
 * shell, web or write tool, and its answer is refused before it is stored when it holds anything
 * token-shaped, so a steered reviewer cannot carry the plan's sign-in out through its answer.
 */

import { spawn } from "node:child_process";
import { readdirSync } from "node:fs";
import { join, parse, sep } from "node:path";
import { tokenShapes } from "./token-shape.mjs";

/** Tools that run commands, reach the network, write or start other agents. */
export const FORBIDDEN_TOOLS = ["Bash", "BashOutput", "KillShell", "WebFetch", "WebSearch", "Write", "Edit", "MultiEdit", "NotebookEdit", "Task", "Agent", "Skill", "SlashCommand"];

/** A run longer than this has gone wrong; the job's own time cap is the outer bound. */
export const AGENT_TIMEOUT_MS = 20 * 60_000;

/**
 * Read rules that leave the agent only `cwd`: every sibling of every folder on the way down from
 * the root is denied, so the runner's temporary folder, its logs, /proc and the home folder are out
 * of reach whatever the permission mode does by default.
 */
export function readFence(cwd) {
  const deny = [];
  const root = parse(cwd).root;
  const parts = cwd.slice(root.length).split(sep).filter(Boolean);
  let here = root;
  for (const part of parts) {
    let names = [];
    try {
      names = readdirSync(here);
    } catch {
      names = [];
    }
    for (const name of names) if (name !== part) deny.push(`Read(/${join(here, name)}/**)`, `Read(/${join(here, name)})`);
    here = join(here, part);
  }
  deny.push("Read(./.git/**)");
  return deny;
}

/** The settings each run loads, and only these: no project or user settings file is read. */
export function settingsFor({ tools }, cwd) {
  return {
    permissions: {
      defaultMode: "dontAsk",
      allow: tools.map((tool) => (tool === "Read" ? "Read(./**)" : tool)),
      deny: [...FORBIDDEN_TOOLS, ...readFence(cwd)],
    },
    // A flagged request ends its turn instead of going on with another model.
    switchModelsOnFlag: false,
    disableAllHooks: true,
  };
}

/**
 * Claude Code's arguments for one run. With `stream` it reads and prints one JSON message a
 * line, the form that carries pictures, and its result is the last line of type "result".
 */
export function claudeArgs({ model, tools }, { settingsFile, promptFile, stream = false }) {
  return [
    "-p",
    "--model",
    model,
    "--tools",
    tools.join(","),
    "--disallowed-tools",
    FORBIDDEN_TOOLS.join(","),
    "--permission-mode",
    "dontAsk",
    "--setting-sources",
    "user",
    "--settings",
    settingsFile,
    "--strict-mcp-config",
    "--system-prompt-file",
    promptFile,
    ...(stream ? ["--input-format", "stream-json", "--output-format", "stream-json", "--verbose"] : ["--output-format", "json"]),
    "--no-session-persistence",
  ];
}

/**
 * The environment Claude Code runs with, built from nothing: the plan's token and a scratch home,
 * never the job's own variables, so no GitHub token or runner secret reaches it.
 */
export function claudeEnv({ token, home, path = process.env.PATH }) {
  if (!token) throw new Error("CLAUDE_CODE_OAUTH_TOKEN is not set");
  return {
    PATH: path,
    HOME: home,
    CLAUDE_CONFIG_DIR: join(home, ".claude"),
    CLAUDE_CODE_OAUTH_TOKEN: token,
    CLAUDE_CODE_DISABLE_CLAUDE_MDS: "1",
    CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: "1",
    CLAUDE_CODE_SUBPROCESS_ENV_SCRUB: "1",
    DISABLE_AUTOUPDATER: "1",
    LANG: "C.UTF-8",
  };
}

const LIMITED = /usage limit|hit your (?:\w+ )?limit|rate.?limit|\b429\b/i;

/**
 * Why Claude Code printed no result, as one of a few fixed sentences: its stderr can echo what the
 * run read, so none of its own words are passed on.
 */
export function noResultReason(stderr) {
  if (/bubblewrap is required/i.test(stderr)) return "Claude Code could not start: bubblewrap is not installed";
  if (/could not start/i.test(stderr)) return "Claude Code could not start";
  return "Claude Code printed no JSON result";
}

/**
 * Reads Claude Code's JSON result. Returns the answer object it printed, its usage, and
 * whether a plan limit stopped it or the model's safeguards did; the raw text is refused first when it holds a token shape.
 * With `key`, the answer is the last object that has it, whatever words came first.
 */
export function readResult(stdout, stderr = "", key = null) {
  const shapes = tokenShapes(stdout);
  if (shapes.length) return { refused: shapes };
  let result;
  try {
    result = JSON.parse(stdout);
  } catch {
    return { error: noResultReason(stderr) };
  }
  const usage = result.usage ?? {};
  const tokens = {
    input: usage.input_tokens ?? 0,
    output: usage.output_tokens ?? 0,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    cacheWrite: usage.cache_creation_input_tokens ?? 0,
  };
  // Only the count and tool names of refused calls are kept: their inputs can name what a steered
  // agent tried to read.
  const refusedCalls = Array.isArray(result.permission_denials) ? result.permission_denials : [];
  const denials = { count: refusedCalls.length, tools: [...new Set(refusedCalls.map((d) => String(d?.tool_name ?? "")))].sort() };
  const facts = { tokens, turns: result.num_turns ?? null, costUsd: result.total_cost_usd ?? null, denials };
  if (result.is_error) {
    const said = String(result.result ?? result.subtype ?? "");
    return { ...facts, flagged: result.stop_reason === "refusal", limited: LIMITED.test(said), error: LIMITED.test(said) ? "a plan limit stopped the run" : "Claude Code ended with an error" };
  }
  const text = String(result.result ?? "");
  const end = text.lastIndexOf("}") + 1;
  // The words before an answer can hold brackets and fenced code of their own. The key tells the
  // answer from an object inside it, which is all a cut-off one would leave whole.
  for (const { index } of key ? text.slice(0, end).matchAll(/\{/g) : [])
    try {
      const answer = JSON.parse(text.slice(index, end));
      if (key in answer) return { ...facts, answer };
    } catch {}
  const fenced = text.match(/```(?:json)?\s*\n([\s\S]*?)\n```/);
  const body = fenced ? fenced[1] : text.slice(text.indexOf("{"), end);
  try {
    return { ...facts, answer: JSON.parse(body) };
  } catch {
    return { ...facts, error: "the answer is not one JSON object" };
  }
}

/** Runs Claude Code once; resolves with its stdout and stderr, neither of which a caller may print or store. */
export function runClaude({ claude, args, env, cwd, input }) {
  return new Promise((done, fail) => {
    const child = spawn(claude, args, { cwd, env, stdio: ["pipe", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    const timer = setTimeout(() => child.kill("SIGKILL"), AGENT_TIMEOUT_MS);
    child.stdout.on("data", (chunk) => (stdout += chunk));
    child.stderr.on("data", (chunk) => (stderr += chunk));
    child.on("error", fail);
    child.on("close", (code) => {
      clearTimeout(timer);
      done({ stdout, code, stderr });
    });
    // A Claude Code that exits before it reads the whole prompt breaks the pipe; unhandled, that
    // write error would end this process before the reason and the usage record are written.
    child.stdin.on("error", () => {});
    child.stdin.end(input);
  });
}
