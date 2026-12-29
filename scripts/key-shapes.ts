/**
 * The check that no file HeyGM keeps holds text shaped like a service's key
 * (docs/testing.md, "A made-up key"). The repository is public: a real key in
 * it is anyone's the moment it is pushed, and a made-up one that reads as real
 * sets off GitHub's secret alerts and hides the real one among them.
 *
 * It reads the formats the app itself hides (`KEY_FORMATS`) and the few more
 * below, which the app does not claim to know. An explicit list, never a
 * completeness claim: a key in no format here passes.
 *
 * Plain Node type stripping, no install; `pnpm check` runs it.
 *
 *   node scripts/key-shapes.ts    exits 1 naming each file, line and format, never the text itself
 */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { KEY_FORMATS } from "../src/shared/keyFormats.ts";

/** Formats no screen of the app hides, for this check alone. */
const MORE_FORMATS = {
  discordWebhook: /\bdiscord(?:app)?\.com\/api\/webhooks\/\d+\/[A-Za-z0-9_-]{20,}/g,
  elevenLabs: /\bsk_[a-f0-9]{24,}/g,
  gameTools: /\b(?:tsk|tcli|msy)_[A-Za-z0-9_-]{16,}/g,
  gitlabOther: /\bgl(?:oas|dt|rt|cbt|ptt|ft|soat|agent)-[A-Za-z0-9_-]{12,}/g,
  googleAccess: /\bya29\.[A-Za-z0-9_-]+/g,
  groq: /\bgsk_[A-Za-z0-9]{16,}/g,
  huggingFace: /\bhf_[A-Za-z0-9]{20,}/g,
  jsonWebToken: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{6,}/g,
  linear: /\blin_(?:api|oauth)_[A-Za-z0-9]{12,}/g,
  npm: /\bnpm_[A-Za-z0-9]{20,}/g,
  sendGrid: /\bSG\.[A-Za-z0-9_-]{16,}\.[A-Za-z0-9_-]{16,}/g,
  slackApp: /\bxapp-[A-Za-z0-9-]+/g,
  slackWebhook: /\bhooks\.slack\.com\/services\/T[A-Z0-9]{7,}\/B[A-Z0-9]{7,}\/[A-Za-z0-9]{16,}/g,
  stripe: /\b[prs]k_(?:live|test)_[A-Za-z0-9]+/g,
  webhookSecret: /\bwhsec_[A-Za-z0-9+/=]+/g,
};

const FORMATS: Record<string, RegExp> = { ...KEY_FORMATS, ...MORE_FORMATS };

/** No service issues a key this short: under it, a prefix with a word after it is a name (`ghp_example`). */
export const SHORTEST_KEY = 16;

/** Every start a format has, with letters after it, for `git grep` to name the few files worth reading whole. A file it passes over is never read. */
export const STARTS =
  "(\\b|\\\\[nrt])(sk-|sk_|xai-|gh[opusr]_|github_pat_|gl[a-z]+-|ATATT|AKIA|xox[abprs]-|GOCSPX-|AIza|tsk_|tcli_|msy_|ya29[.]|gsk_|hf_|eyJ|lin_|npm_|SG[.]|xapp-|[pr]k_|whsec_)[A-Za-z0-9+/=_-]{6}|PRIVATE KEY|/webhooks/[0-9]|hooks[.]slack";

export type KeyShape = { line: number; format: string };

/** Each place in `text` that holds a key's shape, by line; one place that fits two formats counts once. */
export function keyShapesIn(text: string): KeyShape[] {
  const found = new Map<number, string>();
  for (const [format, pattern] of Object.entries(FORMATS))
    for (const match of text.matchAll(pattern))
      if (match[0].length >= SHORTEST_KEY && !found.has(match.index)) found.set(match.index, format);
  return [...found]
    .sort(([a], [b]) => a - b)
    .map(([index, format]) => ({ line: text.slice(0, index).split("\n").length, format }));
}

/** The text files git keeps or would add that hold the start of a key. */
function candidates(root: string): string[] {
  try {
    return execFileSync("git", ["grep", "-lzIE", "--untracked", STARTS], {
      cwd: root,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    })
      .split("\0")
      .filter(Boolean);
  } catch (error) {
    // git grep ends with 1 when no file matches.
    if ((error as { status?: number }).status === 1) return [];
    throw error;
  }
}

function keyShapes(root: string): (KeyShape & { path: string })[] {
  return candidates(root).flatMap((path) =>
    keyShapesIn(readFileSync(resolve(root, path), "utf8")).map((shape) => ({ path, ...shape })),
  );
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const found = keyShapes(process.cwd());
  for (const { path, line, format } of found) console.error(`${path}:${line}: text shaped like a key (${format})`);
  if (found.length) {
    console.error(
      'A real key: take it out and switch it off where it was made, since a push cannot be taken back. A made-up one: join it from parts (docs/testing.md, "A made-up key").',
    );
    process.exitCode = 1;
  }
}
