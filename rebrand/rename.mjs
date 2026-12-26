#!/usr/bin/env node
/**
 * Renames the app from the brand in one JSON file to the brand in another.
 *
 *   node rebrand/rename.mjs --from rebrand/upstream.json --to rebrand/brand.json [--dry-run]
 *
 * It changes file contents and file names in every file git tracks, except the
 * ones KEEP and KEEP_WORDS list. Those carry the license, the credits and the published
 * history of the original project, which must keep the original names.
 */
import { execFileSync } from "node:child_process";
import { existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, renameSync, rmdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const arg = (name) => {
  const at = process.argv.indexOf(name);
  return at < 0 ? undefined : process.argv[at + 1];
};
const dryRun = process.argv.includes("--dry-run");
if (!arg("--from") || !arg("--to")) {
  console.error("Usage: node rebrand/rename.mjs --from <brand.json> --to <brand.json> [--dry-run]");
  process.exit(2);
}
const from = JSON.parse(readFileSync(arg("--from"), "utf8"));
const to = JSON.parse(readFileSync(arg("--to"), "utf8"));

/** Neither rewritten nor moved: the license, the credits, and what the original project published. */
const KEEP = [
  /^LICENSE$/,
  /^NOTICE$/,
  /^CHANGELOG\.md$/,
  /^release-notes\//,
  /^rebrand\//,
  /^FORK\.md$/,
];
/** Other makers' license texts: their folder may be renamed, their words never. */
const KEEP_WORDS = /(^|\/)(Font-licenses|THIRD_PARTY_LICENSES|[\w-]*-(LICENSE|NOTICE|LICENSES))\.txt$/;

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** A host name as it is written, and as a regular expression in the source writes it (`\.`). */
const hostPattern = (host) => new RegExp(host.split(".").map(escape).join("(\\\\*)\\."), "g");
const hostAs = (host) => {
  const dot = host.lastIndexOf(".");
  return (_, slashes) => `${host.slice(0, dot)}${slashes}.${host.slice(dot + 1)}`;
};

// Order matters: the longest and most specific names go first.
const rules = [
  [hostPattern(from.domain), hostAs(to.domain)],
  [new RegExp(`${escape(from.githubOwner)}(\\\\*/)${escape(from.githubRepo)}(?![\\w-])`, "g"), (_, slash) => `${to.githubOwner}${slash}${to.githubRepo}`],
  [new RegExp(escape(from.githubOwner), "g"), to.githubOwner],
  [new RegExp(escape(from.maker), "g"), to.maker],
  ...(from.makerShort ? [[new RegExp(escape(from.makerShort), "g"), to.maker]] : []),
  [new RegExp(from.appleTeamId, "g"), to.appleTeamId],
  [new RegExp(from.appleTeamIdOlder, "g"), to.appleTeamIdOlder],
  [new RegExp(from.appStoreId, "g"), to.appStoreId],
  ...(from.handle ? [[new RegExp(from.handle, "g"), to.slug]] : []),
  [new RegExp(from.name, "g"), to.name],
  [new RegExp(from.constant, "g"), to.constant],
  [new RegExp(from.slug, "g"), to.slug],
];
const rename = (text) => rules.reduce((now, [find, put]) => now.replace(find, put), text);
/** Paths take only the plain names, so a rule for a link never changes a folder. */
const renamePath = (path) =>
  [...(from.handle ? [[from.handle, to.slug]] : []), [from.name, to.name], [from.constant, to.constant], [from.slug, to.slug]].reduce(
    (now, [find, put]) => now.replaceAll(find, put),
    path,
  );

const files = execFileSync("git", ["ls-files", "-z"], { cwd: root, maxBuffer: 1 << 28 })
  .toString("utf8")
  .split("\0")
  .filter((path) => path && !KEEP.some((keep) => keep.test(path)));

let changed = 0;
let moved = 0;
const emptied = new Set();
for (const path of files) {
  const full = join(root, path);
  if (!lstatSync(full).isFile()) continue;
  const bytes = readFileSync(full);
  if (!KEEP_WORDS.test(path) && !bytes.subarray(0, 8000).includes(0)) {
    const text = bytes.toString("utf8");
    const next = rename(text);
    // Bytes that are not UTF-8 would not come back whole, so such a file is left alone.
    if (next !== text && Buffer.from(text, "utf8").equals(bytes)) {
      changed += 1;
      if (!dryRun) writeFileSync(full, next);
    }
  }
  const target = renamePath(path);
  if (target !== path) {
    moved += 1;
    if (!dryRun) {
      mkdirSync(dirname(join(root, target)), { recursive: true });
      renameSync(full, join(root, target));
      emptied.add(dirname(path));
    }
  }
}
for (let folder of [...emptied].sort((a, b) => b.length - a.length)) {
  while (folder !== "." && existsSync(join(root, folder)) && readdirSync(join(root, folder)).length === 0) {
    rmdirSync(join(root, folder));
    folder = dirname(folder);
  }
}
console.log(`${dryRun ? "Would change" : "Changed"} ${changed} files and ${dryRun ? "would move" : "moved"} ${moved}.`);
