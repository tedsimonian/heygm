#!/usr/bin/env node
/**
 * Checks one version's patch notes before they are pasted into a store. Needs Node 20 or newer and nothing else.
 *
 *   node check-notes.mjs --main en-US --stores steam,google-play <folder>   check them
 *   node check-notes.mjs --play play.txt <folder>                           also write them for Google Play
 *
 * The folder holds one .md or .txt file per language, named by its language: en-US.md, ja-JP.md.
 * Exits 0 when nothing must be fixed, 1 when something must, and 2 when it cannot read what it was given.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { basename, extname, join } from "node:path";
import { parseArgs } from "node:util";

/** The most characters a store takes for one language. Undefined where its public pages name no limit. */
const STORES = {
  steam: undefined,
  itch: undefined,
  epic: undefined,
  "google-play": 500,
  microsoft: 1500,
};
const LEFT_OVER =
  /\b(?:TODO|TBD|FIXME|XXX|lorem ipsum)\b|\{\{?[^{}\n]*\}?\}|<(?:name|version|date|text)>/i;
/** Words a player has no use for. Each may be right in a game about programming, so they are only shown. */
const INSIDE_WORDS = [
  [/(?:^|\s)#\d+\b/, "a ticket number"],
  [/\b(?=[0-9a-f]*[a-f])(?=[0-9a-f]*\d)[0-9a-f]{7,40}\b/, "a Git commit"],
  [/\b[\w/-]+\.(?:cs|gd|cpp|js|ts|lua|py|gml|rs|tscn|prefab|unity|uasset)\b/i, "a file name"],
  [
    /\b(?:null ?(?:reference|pointer)|refactor(?:ed|ing)?|stack trace|race condition|regression|exception)\b/i,
    "a programmer's word",
  ],
  [/\b\w+\(\)/, "a function name"],
];
const SAYS_NOTHING =
  /^(?:various |minor |general )?(?:bug ?fixes|fixes)(?:,? (?:and|&) (?:\w+ )?improvements)?[.!]?$/i;

class Unreadable extends Error {}

function languageOf(file) {
  const word = basename(file, extname(file)).replaceAll("_", "-");
  try {
    if (/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(word)) return Intl.getCanonicalLocales(word)[0];
  } catch {}
  throw new Unreadable(`${basename(file)}: name the file by its language, such as en-US.md.`);
}

function check(text, stores) {
  const problems = [];
  const looks = [];
  const length = [...text].length;
  if (length === 0) problems.push("empty");
  for (const store of stores)
    if (STORES[store] !== undefined && length > STORES[store])
      problems.push(
        `${length - STORES[store]} characters too long for ${store}, which takes ${STORES[store]}`,
      );
  const left = LEFT_OVER.exec(text);
  if (left) problems.push(`left over: ${left[0]}`);
  for (const [found, what] of INSIDE_WORDS) {
    const hit = found.exec(text);
    if (hit) looks.push(`${what}: ${hit[0].trim()}`);
  }
  const lines = text.split("\n").map((line) => line.replace(/^[\s#*-]+|[\s*]+$/g, ""));
  const said = lines.filter((line) => line !== "");
  if (said.length > 0 && said.every((line) => SAYS_NOTHING.test(line)))
    looks.push("it does not say what was fixed");
  if (stores.includes("google-play") && /\*\*|^#+ |\]\(/m.test(text))
    looks.push("marks such as ** or # may show as they are on google-play");
  return { length, problems, looks };
}

function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      main: { type: "string" },
      stores: { type: "string", default: "" },
      languages: { type: "string", default: "" },
      play: { type: "string" },
    },
  });
  if (positionals.length !== 1)
    throw new Unreadable("Name one folder that holds the notes of one version.");
  const words = (list) =>
    list
      .split(",")
      .map((word) => word.trim())
      .filter(Boolean);
  const stores = words(values.stores);
  if (values.play !== undefined && !stores.includes("google-play")) stores.push("google-play");
  const unknown = stores.filter((store) => !Object.hasOwn(STORES, store));
  if (unknown.length > 0)
    throw new Unreadable(
      `Not known: ${unknown.join(", ")}. Known stores: ${Object.keys(STORES).join(", ")}.`,
    );

  let names;
  try {
    names = readdirSync(positionals[0]);
  } catch {
    throw new Unreadable(`${positionals[0]}: not a folder that can be read.`);
  }
  const notes = new Map();
  for (const name of names.filter((one) => /\.(?:md|txt)$/i.test(one)).sort()) {
    const language = languageOf(name);
    if (notes.has(language)) throw new Unreadable(`Two files for ${language}. Keep one.`);
    const text = readFileSync(join(positionals[0], name), "utf8");
    notes.set(
      language,
      text
        .replace(/^\uFEFF/, "")
        .replaceAll("\r\n", "\n")
        .trim(),
    );
  }
  if (notes.size === 0) throw new Unreadable("No .md or .txt notes in this folder.");

  let broken = 0;
  const wanted = [...(values.main ? [values.main] : []), ...words(values.languages)];
  for (const word of new Set(wanted.map((one) => languageOf(`${one}.md`))))
    if (!notes.has(word)) {
      console.log(`${word}: MISSING`);
      broken++;
    }
  for (const [language, text] of notes) {
    const { length, problems, looks } = check(text, stores);
    console.log(
      `${language}: ${length} characters, ${problems.length === 0 ? "fits" : "FIX THIS"}`,
    );
    for (const problem of problems) console.log(`  fix: ${problem}`);
    for (const look of looks) console.log(`  look: ${look}`);
    broken += problems.length;
  }
  for (const store of stores)
    if (STORES[store] === undefined)
      console.log(`${store}: its public pages name no length limit.`);

  if (broken > 0) {
    console.log(
      `\n${broken} to fix.${values.play === undefined ? "" : " Nothing was written for Google Play."}`,
    );
    return 1;
  }
  if (values.play !== undefined) {
    const parts = [...notes].map(([language, text]) => `<${language}>\n${text}\n</${language}>\n`);
    writeFileSync(values.play, parts.join(""));
    console.log(`Wrote ${values.play} for Google Play.`);
  }
  console.log(
    "\nNothing to fix. This does not say the notes are true: read them against what changed.",
  );
  return 0;
}

try {
  process.exitCode = run();
} catch (error) {
  if (!(error instanceof Unreadable) && !String(error.code).startsWith("ERR_PARSE_ARGS"))
    throw error;
  console.error(error.message);
  process.exitCode = 2;
}
