#!/usr/bin/env node
/**
 * Checks a game's language files, whatever engine reads them. Needs Node 20 or newer and nothing else.
 *
 *   node check-languages.mjs --main en <folder or files>      find missing and broken messages
 *   node check-languages.mjs --pseudo <out folder> <files>    write a made-up test language, en-XA
 *   node check-languages.mjs --chars ja <files>               print every letter a language uses
 *
 * Reads one JSON or PO file per language, or a CSV or TSV with one column per language. A JSON or PO
 * file's language is its name (ja.json), a tag in its name (ui.ja.json) or its folder (ja/ui.json).
 * Exits 0 when nothing is broken, 1 when something is, and 2 when it cannot read what it was given.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join } from "node:path";
import { parseArgs } from "node:util";

const FILE_TYPES = [".json", ".po", ".csv", ".tsv"];
const PLURAL_KEY = /^(.+)[._](zero|one|two|few|many|other)$/;
/** The blanks engines fill in: {{name}}, ${name}, %{name}, {name}, {0}, %1$s, %(name)s, %s, %-5.2f. */
const BLANK =
  /\{\{\s*[^{}]+?\s*\}\}|[$%]?\{[^{}]*\}|%\([^)]+\)[a-z]|%(?:\d+\$)?[-+0#]*\d*(?:\.\d+)?[sdifgxXcu@](?![A-Za-z])/g;
/** Style tags: [b], [/color], [img=2], <b>, </size>, <br/>. */
const STYLE_TAG = /\[\/?[a-z][a-z0-9_]*(?:=[^\]]*)?\]|<\/?[a-z][a-z0-9-]*(?:[ =][^<>]*)?\/?>/gi;

class Unreadable extends Error {}

/** The language tag a word is, in the usual spelling, or undefined. Godot writes pt_BR for pt-BR. */
function languageTag(word) {
  const tag = word.trim().replaceAll("_", "-");
  if (!/^[a-z]{2,3}(-[a-z0-9]{2,8})*$/i.test(tag)) return undefined;
  try {
    const [canonical] = Intl.getCanonicalLocales(tag);
    const name = new Intl.DisplayNames(["en"], { type: "language", fallback: "none" });
    return name.of(new Intl.Locale(canonical).language) ? canonical : undefined;
  } catch {
    return undefined;
  }
}

function fileLanguage(file) {
  const stem = basename(file, extname(file));
  const pieces = [stem, stem.split(".").at(-1), stem.split(/[-_]/).at(-1), basename(dirname(file))];
  for (const piece of pieces) {
    const tag = languageTag(piece);
    if (tag) return tag;
  }
  throw new Unreadable(`${file}: name the file by its language, such as ja.json.`);
}

/** The part of a file's name that is not its language, so ui.en.json and ui.ja.json hold the same messages. */
function fileArea(file, tag) {
  const stem = basename(file, extname(file));
  if (languageTag(stem) === tag) return "";
  const cut = Math.max(stem.lastIndexOf("."), stem.lastIndexOf("-"), stem.lastIndexOf("_"));
  return cut > 0 && languageTag(stem.slice(cut + 1)) === tag ? stem.slice(0, cut) : stem;
}

function flatten(value, path, into) {
  if (value !== null && typeof value === "object") {
    for (const [name, child] of Object.entries(value))
      flatten(child, path ? `${path}.${name}` : name, into);
  } else into.set(path, value === null ? "" : String(value));
  return into;
}

function tableRows(text, separator) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const letter = text[i];
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = false;
    } else if (letter === '"' && cell === "") quoted = true;
    else if (letter === separator) {
      row.push(cell);
      cell = "";
    } else if (letter === "\n" || letter === "\r") {
      if (letter === "\r" && text[i + 1] === "\n") i++;
      rows.push([...row, cell]);
      row = [];
      cell = "";
    } else cell += letter;
  }
  if (quoted) throw new Unreadable("a quoted cell never ends.");
  if (cell !== "" || row.length > 0) rows.push([...row, cell]);
  return rows.filter((cells) => cells.some((one) => one !== ""));
}

/** The first column holds the names. When it is itself headed by a language, its words are that language's. */
function readTable(file, text) {
  const separators = extname(file) === ".tsv" ? ["\t"] : [",", ";", "\t"];
  const firstLine = text.split(/\r?\n/, 1)[0];
  const separator = separators.reduce((best, one) =>
    firstLine.split(one).length > firstLine.split(best).length ? one : best,
  );
  const [header = [], ...rows] = tableRows(text, separator);
  const columns = header
    .map((title, index) => ({ tag: languageTag(title), index }))
    .filter((column) => column.tag);
  if (columns.length === 0)
    throw new Unreadable(`${file}: no column is headed by a language, such as en or ja.`);
  const context = header.indexOf("?context");
  const languages = new Map(columns.map((column) => [column.tag, new Map()]));
  let last = "";
  let form = 0;
  for (const cells of rows) {
    if ((cells[0] ?? "").startsWith("?")) continue;
    // A row with no name holds the next plural form of the row above, as Godot writes them.
    const isForm = cells[0] === "";
    form = isForm ? form + 1 : 0;
    if (!isForm) last = context > 0 && cells[context] ? `${cells[0]} (${cells[context]})` : cells[0];
    for (const { tag, index } of columns) {
      const words = cells[index] ?? "";
      if (isForm && words === "") continue;
      languages.get(tag).set(isForm ? `${last} #${form}` : last, words);
    }
  }
  return languages;
}

function readPo(text) {
  const messages = new Map();
  const unquote = (line) => {
    const inside = line.slice(line.indexOf('"') + 1, line.lastIndexOf('"'));
    return inside.replace(/\\(.)/g, (_, letter) => ({ n: "\n", t: "\t" })[letter] ?? letter);
  };
  for (const block of text.replaceAll("\r\n", "\n").split(/\n\s*\n/)) {
    const parts = {};
    let part;
    for (const line of block.split("\n")) {
      if (line.startsWith("#")) continue;
      const start = /^(msgctxt|msgid_plural|msgid|msgstr(?:\[\d+\])?)\s+"/.exec(line);
      if (start) {
        part = start[1];
        parts[part] = unquote(line);
      } else if (part && line.trim().startsWith('"')) parts[part] += unquote(line);
    }
    if (!parts.msgid) continue;
    const name = parts.msgctxt ? `${parts.msgid} (${parts.msgctxt})` : parts.msgid;
    const forms = Object.keys(parts).filter((key) => key.startsWith("msgstr"));
    messages.set(name, {
      source: parts.msgid,
      plural: parts.msgid_plural,
      forms: forms.map((key) => parts[key]),
      unsure: /^#,.*\bfuzzy\b/m.test(block),
    });
  }
  return messages;
}

function filesUnder(path) {
  if (!existsSync(path)) throw new Unreadable(`${path}: not found.`);
  if (!statSync(path).isDirectory()) return [path];
  return readdirSync(path)
    .sort()
    .flatMap((name) => {
      const child = join(path, name);
      if (statSync(child).isDirectory()) return filesUnder(child);
      return FILE_TYPES.includes(extname(name)) ? [child] : [];
    });
}

/** Every language's messages by name, and the PO entries, which carry their original beside them. */
function readLanguages(paths) {
  const languages = new Map();
  const po = new Map();
  const add = (tag, name, words) => {
    if (!languages.has(tag)) languages.set(tag, new Map());
    languages.get(tag).set(name, words);
  };
  const files = paths.flatMap(filesUnder);
  if (files.length === 0) throw new Unreadable("No JSON, PO, CSV or TSV file there.");
  for (const file of files) {
    const text = readFileSync(file, "utf8").replace(/^\uFEFF/, "");
    const type = extname(file);
    if (type === ".csv" || type === ".tsv") {
      for (const [tag, messages] of readTable(file, text))
        for (const [name, words] of messages) add(tag, name, words);
      continue;
    }
    if (type === ".po") {
      const tag = fileLanguage(file);
      po.set(tag, new Map([...(po.get(tag) ?? []), ...readPo(text)]));
      continue;
    }
    let data;
    try {
      data = JSON.parse(text);
    } catch (error) {
      throw new Unreadable(`${file}: ${error.message}`);
    }
    // Construct 3 wraps its messages: {"locale": "en-US", "strings": {...}}.
    const wrapped = typeof data?.locale === "string" && typeof data.strings === "object";
    const tag = (wrapped && languageTag(data.locale)) || fileLanguage(file);
    const area = wrapped ? "" : fileArea(file, tag);
    for (const [name, words] of flatten(wrapped ? data.strings : data, "", new Map()))
      add(tag, area ? `${area}:${name}` : name, words);
  }
  return { languages, po };
}

const found = (words, pattern) => (words.match(pattern) ?? []).map((one) => one.replace(/\s/g, ""));

function difference(original, translated) {
  const left = [...translated];
  const lost = original.filter((one) => {
    const at = left.indexOf(one);
    if (at < 0) return true;
    left.splice(at, 1);
    return false;
  });
  return { lost, added: left };
}

/** What is wrong with one translated line. A plural form may leave its number out: "one apple". */
function lineProblems(original, words, isPlural) {
  const problems = [];
  const blanks = difference(found(original, BLANK), found(words, BLANK));
  if (blanks.lost.length > 0 && !isPlural) problems.push(`lost the blank ${blanks.lost.join(" ")}`);
  if (blanks.added.length > 0) problems.push(`has an unknown blank ${blanks.added.join(" ")}`);
  const tags = difference(found(original, STYLE_TAG), found(words, STYLE_TAG));
  if (tags.lost.length > 0) problems.push(`lost the style tag ${tags.lost.join(" ")}`);
  if (tags.added.length > 0) problems.push(`has an extra style tag ${tags.added.join(" ")}`);
  return problems;
}

function lineLooks(original, words) {
  const size = (text) => [...text.replace(BLANK, "").replace(STYLE_TAG, "")].length;
  const looks = [];
  if (words === original && /\p{L}{3}/u.test(original.replace(BLANK, "").replace(STYLE_TAG, "")))
    looks.push("is the same as the original");
  if (size(words) > Math.max(size(original) * 2, 12))
    looks.push(`is ${size(words)} letters, from ${size(original)}`);
  return looks;
}

/** The plural forms a language needs for counting things, and those only fractions or millions use. */
function pluralForms(tag) {
  const rules = new Intl.PluralRules(tag);
  const needed = new Set(Array.from({ length: 201 }, (_, count) => rules.select(count)));
  const rare = rules.resolvedOptions().pluralCategories.filter((form) => !needed.has(form));
  return { needed: [...needed], rare };
}

function pluralGroups(messages) {
  const groups = new Map();
  for (const name of messages.keys()) {
    const [, base, form] = PLURAL_KEY.exec(name) ?? [];
    if (base) groups.set(base, [...(groups.get(base) ?? []), { name, form }]);
  }
  for (const [base, forms] of groups)
    if (!forms.some(({ form }) => form === "other") || forms.length < 2) groups.delete(base);
  return groups;
}

function checkLanguage(main, tag, messages) {
  const problems = [];
  const looks = [];
  const plurals = pluralGroups(main);
  const pluralNames = new Set([...plurals.values()].flat().map(({ name }) => name));
  let done = 0;
  let total = 0;
  const line = (name, original, words, isPlural) => {
    total++;
    if (words === undefined || words.trim() === "") {
      if (original.trim() === "") done++;
      else problems.push(`${name}: missing`);
      return;
    }
    done++;
    for (const problem of lineProblems(original, words, isPlural)) problems.push(`${name}: ${problem}`);
    for (const look of lineLooks(original, words)) looks.push(`${name}: ${look}`);
  };
  for (const [name, original] of main) {
    if (pluralNames.has(name)) continue;
    // Later rows of a Godot plural: how many there are depends on the language.
    if (/ #\d+$/.test(name)) continue;
    line(name, original, messages.get(name), false);
  }
  const { needed, rare } = pluralForms(tag);
  for (const [base, forms] of plurals) {
    const separator = forms[0].name[base.length];
    const other = main.get(forms.find(({ form }) => form === "other").name);
    for (const form of needed)
      line(`${base}${separator}${form}`, other, messages.get(`${base}${separator}${form}`), true);
    for (const form of rare)
      if (!messages.has(`${base}${separator}${form}`))
        looks.push(`${base}: no "${form}" form, used for fractions or millions`);
  }
  for (const name of messages.keys()) {
    const [, base] = PLURAL_KEY.exec(name) ?? [];
    if (!main.has(name) && !plurals.has(base) && !/ #\d+$/.test(name))
      looks.push(`${name}: not in the main language`);
  }
  return { problems, looks, done, total };
}

function checkPo(messages) {
  const problems = [];
  const looks = [];
  let done = 0;
  for (const [name, { source, plural, forms, unsure }] of messages) {
    if (forms.length === 0 || forms.some((words) => words.trim() === "")) {
      problems.push(`${name}: missing`);
      continue;
    }
    done++;
    if (unsure) looks.push(`${name}: marked fuzzy, so a person should confirm it`);
    // A PO file may name its messages by a steady key, which holds no blanks to compare with.
    if (!/\s/.test(source) && !BLANK_ONCE.test(source)) continue;
    for (const words of forms) {
      for (const problem of lineProblems(plural ?? source, words, plural !== undefined))
        problems.push(`${name}: ${problem}`);
      for (const look of lineLooks(source, words)) looks.push(`${name}: ${look}`);
    }
  }
  return { problems, looks, done, total: messages.size };
}
const BLANK_ONCE = new RegExp(BLANK.source);

function report(tag, { problems, looks, done, total }) {
  const percent = total === 0 ? 100 : Math.floor((done / total) * 100);
  console.log(`\n${tag}: ${done} of ${total} messages (${percent}%), ${problems.length} broken`);
  for (const problem of problems) console.log(`  BROKEN  ${problem}`);
  for (const look of looks) console.log(`  look    ${look}`);
}

const ACCENTS = Object.fromEntries(
  [..."abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"].map((letter, index) => [
    letter,
    [..."åƀçðéƒĝĥîĵķļɱñöþǫŕšţûṽŵẋýžÅƁÇÐÉƑĜĤÎĴĶĻṀÑÖÞǪŔŠŢÛṼŴẊÝŽ"][index],
  ]),
);

/** The line with every letter accented and a third more length, its blanks and style tags left alone. */
function madeUp(words) {
  const keep = new RegExp(`${BLANK.source}|${STYLE_TAG.source}`, "gi");
  let out = "";
  let at = 0;
  const accent = (text) => text.replace(/[a-z]/gi, (letter) => ACCENTS[letter]);
  for (const match of words.matchAll(keep)) {
    out += accent(words.slice(at, match.index)) + match[0];
    at = match.index + match[0].length;
  }
  return `[${out}${accent(words.slice(at))} ${"~".repeat(Math.max(1, Math.ceil(words.length / 3)))}]`;
}

function writeMadeUp(out, main, messages) {
  mkdirSync(out, { recursive: true });
  const words = [...messages].map(([name, text]) => [name, madeUp(text)]);
  const json = join(out, "en-XA.json");
  const csv = join(out, "en-XA.csv");
  const cell = (text) => `"${text.replaceAll('"', '""')}"`;
  const nested = {};
  for (const [name, text] of words) {
    const path = name.split(".");
    const last = path.pop();
    let at = nested;
    for (const step of path) {
      if (typeof at[step] !== "object") at[step] = Object.create(null);
      at = at[step];
    }
    at[last] = text;
  }
  writeFileSync(json, `${JSON.stringify(nested, null, 2)}\n`);
  writeFileSync(
    csv,
    `${["keys,en-XA", ...words.map((row) => row.map(cell).join(","))].join("\n")}\n`,
  );
  console.log(`Wrote ${words.length} made-up messages from ${main} to ${json} and ${csv}.`);
}

function run() {
  const { values, positionals } = parseArgs({
    allowPositionals: true,
    options: {
      main: { type: "string", default: "en" },
      pseudo: { type: "string" },
      chars: { type: "string" },
    },
  });
  if (positionals.length === 0) throw new Unreadable("Name the folder or files to check.");
  const { languages, po } = readLanguages(positionals);
  const pick = (word) => {
    const tag = languageTag(word);
    return languages.has(tag) || po.has(tag) ? tag : undefined;
  };
  const known = [...new Set([...languages.keys(), ...po.keys()])].join(", ");

  if (values.chars !== undefined) {
    const tag = pick(values.chars);
    if (!tag) throw new Unreadable(`No ${values.chars} file. Found: ${known}.`);
    const words = [
      ...(languages.get(tag)?.values() ?? []),
      ...[...(po.get(tag)?.values() ?? [])].flatMap(({ forms }) => forms),
    ];
    // The digits fill the blanks later, so a font needs them whether or not a message holds one.
    const shown = words.join("").replace(BLANK, "").replace(STYLE_TAG, "");
    console.log([...new Set(`0123456789${shown}`)].filter((one) => one >= " ").sort().join(""));
    return 0;
  }

  const main = pick(values.main);
  if (languages.size > 0 && !languages.has(main))
    throw new Unreadable(`No ${values.main} messages. Name the main language: --main <${known}>.`);

  if (values.pseudo !== undefined) {
    if (!languages.has(main)) throw new Unreadable("--pseudo reads JSON, CSV and TSV files only.");
    writeMadeUp(values.pseudo, main, languages.get(main));
    return 0;
  }

  let broken = 0;
  let checked = 0;
  const say = (tag, result) => {
    report(tag, result);
    broken += result.problems.length;
    checked++;
  };
  for (const [tag, messages] of languages)
    if (tag !== main) say(tag, checkLanguage(languages.get(main), tag, messages));
  for (const [tag, messages] of po) if (tag !== main) say(tag, checkPo(messages));
  if (checked === 0) {
    console.log(`Only the main language (${known}) is here, so there is nothing to compare.`);
    return 0;
  }
  console.log(
    broken === 0
      ? "\nNothing is broken. This does not say the translations are good: a person who reads the language must play it."
      : `\n${broken} broken. Fix these before the build.`,
  );
  return broken === 0 ? 0 : 1;
}

try {
  process.exitCode = run();
} catch (error) {
  if (!(error instanceof Unreadable) && !String(error.code).startsWith("ERR_PARSE_ARGS")) throw error;
  console.error(error.message);
  process.exitCode = 2;
}
