#!/usr/bin/env node
/**
 * Reads a game's systems map, .heygm/systems.json, compares it with the game's code and lists where
 * systems may clash. Works for any engine. Needs Node 20 or newer and nothing else.
 *
 *   node check-systems.mjs                           check the whole map, from the game's folder
 *   node check-systems.mjs --touch shop,loot         what a change to these systems can reach
 *   node check-systems.mjs --changed main            the same, for the files changed since main
 *   node check-systems.mjs --touch shop --picture shop.svg     draw it
 *
 * FIX  the map and the code disagree, or code writes what another system owns. Exits 1.
 * ASK  a design question for the person. Never fails: a clash can be on purpose.
 * NOTE something for the helper.
 * Exits 2 when it cannot read the map.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { extname, join } from "node:path";
import { parseArgs } from "node:util";

const MAP_FILE = ".heygm/systems.json";
const CODE = new Set(
  ".gd .cs .js .mjs .cjs .jsx .ts .tsx .lua .py .rpy .rs .c .cc .cpp .h .hpp .gml .java .kt .script .gui_script .go .swift .hx .rb".split(
    " ",
  ),
);
const HASH_COMMENTS = new Set([".gd", ".py", ".rpy", ".rb"]);
const DASH_COMMENTS = new Set([".lua", ".script", ".gui_script"]);
/** The four ways a system uses a shared thing, and the ones that change it. */
const USES = ["adds", "takes", "sets", "reads"];
const WRITES = ["adds", "takes", "sets"];

class Unreadable extends Error {}

const list = (items) => [...items].join(", ");
const unique = (items) => [...new Set(items)];
const escapeRegExp = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// ---- Reading the map ------------------------------------------------------------------------

const KEYS = {
  map: ["version", "shared", "systems", "decisions", "ignore"],
  shared: ["id", "name", "kind", "owner", "code", "saved"],
  system: ["id", "name", "does", "pace", "when", "files", ...USES, "built", "planned"],
  decision: ["clash", "why", "on"],
};

/** Reads the map, or throws every mistake in it at once, each naming what would pass. */
function readMap(folder) {
  const file = join(folder, MAP_FILE);
  if (!existsSync(file))
    throw new Unreadable(`There is no ${MAP_FILE} here. Run this from the game's folder.`);
  let map;
  try {
    map = JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    throw new Unreadable(`${MAP_FILE} is not JSON: ${error.message}`);
  }
  const wrong = [];
  const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
  const record = (value, where, keys) => {
    if (!isRecord(value)) {
      wrong.push(`${where} must be an object.`);
      return false;
    }
    for (const key of Object.keys(value))
      if (!keys.includes(key)) wrong.push(`${where} has "${key}". It may hold ${list(keys)}.`);
    return true;
  };
  const words = (value, where) => {
    if (typeof value !== "string" || !value.trim()) wrong.push(`${where} must be words.`);
  };
  const strings = (holder, key, where) => {
    const value = holder[key] ?? [];
    const fine = Array.isArray(value) && value.every((item) => typeof item === "string" && item);
    if (!fine) wrong.push(`${where}.${key} must be a list of words.`);
    holder[key] = fine ? unique(value) : [];
  };
  const entries = (key, keys) => {
    const value = map[key] ?? [];
    if (!Array.isArray(value)) {
      wrong.push(`${key} must be a list.`);
      return [];
    }
    return value.filter((item, index) => record(item, `${key}[${index}]`, keys));
  };
  const ids = (items, key) => {
    const seen = new Set();
    for (const { id } of items) {
      if (typeof id !== "string" || !/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id))
        wrong.push(
          `${key}: the id ${JSON.stringify(id)} must be lower-case words joined by hyphens.`,
        );
      else if (seen.has(id)) wrong.push(`${key}: the id ${id} is used twice.`);
      seen.add(id);
    }
    return seen;
  };

  if (!record(map, "The map", KEYS.map)) throw new Unreadable(wrong.join("\n"));
  if (map.version !== 1) wrong.push("version must be 1.");
  strings(map, "ignore", "The map");
  map.shared = entries("shared", KEYS.shared);
  map.systems = entries("systems", KEYS.system);
  map.decisions = entries("decisions", KEYS.decision);
  const systemIds = ids(map.systems, "systems");
  const sharedIds = ids(map.shared, "shared");
  if (map.systems.length === 0) wrong.push("systems must list at least one system.");
  for (const thing of map.shared) {
    if (!["resource", "state"].includes(thing.kind))
      wrong.push(
        `${thing.id}.kind must be "resource" (an amount) or "state" (a fact such as paused).`,
      );
    if (thing.owner !== undefined && !systemIds.has(thing.owner))
      wrong.push(`${thing.id}.owner is "${thing.owner}", and no system has that id.`);
    if (typeof thing.saved !== "boolean")
      wrong.push(`${thing.id}.saved must be true or false: is it in the save file?`);
    strings(thing, "code", thing.id);
  }
  const kinds = new Map(map.shared.map((thing) => [thing.id, thing.kind]));
  for (const system of map.systems) {
    words(system.does, `${system.id}.does`);
    if (system.pace !== undefined && !["calm", "tense"].includes(system.pace))
      wrong.push(`${system.id}.pace must be "calm" or "tense", or left out.`);
    for (const key of ["when", "files", ...USES]) strings(system, key, system.id);
    if (!system.planned && system.files.length === 0)
      wrong.push(
        `${system.id}.files must say where its code is, or the system must be "planned": true.`,
      );
    if (system.built !== undefined && record(system.built, `${system.id}.built`, ["how", "why"])) {
      words(system.built.how, `${system.id}.built.how`);
      words(system.built.why, `${system.id}.built.why`);
    }
    for (const use of USES)
      for (const id of system[use]) {
        if (!sharedIds.has(id))
          wrong.push(`${system.id}.${use} names "${id}", and shared has no such id.`);
        else if (use === "sets" && kinds.get(id) === "resource")
          wrong.push(`${system.id} sets ${id}, which is a resource. Say adds or takes.`);
        else if (["adds", "takes"].includes(use) && kinds.get(id) === "state")
          wrong.push(`${system.id} ${use} ${id}, which is a state. Say sets.`);
      }
  }
  for (const [index, decision] of map.decisions.entries()) {
    words(decision.clash, `decisions[${index}].clash`);
    words(decision.why, `decisions[${index}].why`);
  }
  if (wrong.length > 0) throw new Unreadable(`${MAP_FILE} needs repair:\n- ${wrong.join("\n- ")}`);
  return map;
}

// ---- Reading the game's files ---------------------------------------------------------------

function git(folder, ...args) {
  return execFileSync("git", ["-c", "core.quotePath=false", ...args], {
    cwd: folder,
    encoding: "utf8",
    maxBuffer: 1 << 28,
    stdio: ["ignore", "pipe", "pipe"],
  })
    .split("\n")
    .filter(Boolean);
}

function walk(folder, inside = "") {
  return readdirSync(join(folder, inside), { withFileTypes: true }).flatMap((entry) => {
    if (entry.name.startsWith(".") || entry.name === "node_modules") return [];
    const path = inside ? `${inside}/${entry.name}` : entry.name;
    return entry.isDirectory() ? walk(folder, path) : [path];
  });
}

function gameFiles(folder) {
  try {
    const files = git(folder, "ls-files", "--cached", "--others", "--exclude-standard");
    return unique(files).filter(
      (file) => !file.startsWith(".heygm/") && existsSync(join(folder, file)),
    );
  } catch {
    return walk(folder);
  }
}

/** A pattern such as src/shop/**, src/*.js, or a folder, src/shop/. */
function matcher(pattern) {
  const whole = pattern.endsWith("/") ? `${pattern}**` : pattern;
  const source = whole
    .split(/(\*\*\/|\*\*|\*|\?)/)
    .map(
      (piece) =>
        ({ "**/": "(?:.*/)?", "**": ".*", "*": "[^/]*", "?": "[^/]" })[piece] ??
        escapeRegExp(piece),
    )
    .join("");
  const shape = new RegExp(`^${source}$`);
  return (file) => shape.test(file);
}

const matchesAny = (patterns) => {
  const tests = patterns.map(matcher);
  return (file) => tests.some((test) => test(file));
};

/** A file's code with its comments blanked and its lines kept, so a comment is never read as a use. */
function codeLines(folder, file) {
  const kind = extname(file);
  let text = readFileSync(join(folder, file), "utf8");
  const blank = (found) => found.replace(/[^\n]/g, " ");
  if (HASH_COMMENTS.has(kind)) text = text.replace(/#.*/g, blank);
  else if (DASH_COMMENTS.has(kind)) text = text.replace(/--\[\[[\s\S]*?\]\]|--.*/g, blank);
  else text = text.replace(/\/\*[\s\S]*?\*\/|(?<!:)\/\/.*/g, blank);
  return text.split("\n");
}

function namePatterns(names) {
  const any = `(?<!\\w)(?:${names.map(escapeRegExp).join("|")})(?!\\w)`;
  return {
    used: new RegExp(any),
    written: new RegExp(`(?:\\+\\+|--)\\s*${any}|${any}\\s*(?::?=(?![=>])|[-+*/%]=|\\+\\+|--)`),
  };
}

// ---- Looking for clashes --------------------------------------------------------------------

/** What a system does with a shared thing, such as ["adds", "reads"]. */
const usesOf = (system, id) => USES.filter((use) => system[use].includes(id));
const writes = (system, id) => WRITES.some((use) => system[use].includes(id));

function compareWithCode(map, folder) {
  const found = [];
  const say = (level, clash, systems, text) => found.push({ level, clash, systems, text });
  const files = gameFiles(folder);
  const owned = new Map();
  for (const system of map.systems) {
    const mine = files.filter(matchesAny(system.files));
    owned.set(system.id, mine);
    if (system.planned && mine.length > 0)
      say(
        "NOTE",
        `built:${system.id}`,
        [system.id],
        `${system.id} is marked planned, but it has files now. Remove "planned".`,
      );
    if (!system.planned && mine.length === 0)
      say(
        "FIX",
        `no-files:${system.id}`,
        [system.id],
        `No file matches ${list(system.files)}. Correct files, or remove ${system.id} if it is gone.`,
      );
  }

  const ignored = matchesAny(map.ignore);
  const homes = new Map();
  for (const [id, mine] of owned)
    for (const file of mine) homes.set(file, [...(homes.get(file) ?? []), id]);
  for (const [file, systems] of homes)
    if (systems.length > 1 && CODE.has(extname(file)))
      say(
        "FIX",
        `two-homes:${file}`,
        systems,
        `${file} belongs to ${list(systems)}. Give each file one system.`,
      );
  const homeless = files.filter(
    (file) => CODE.has(extname(file)) && !homes.has(file) && !ignored(file),
  );
  if (homeless.length > 0)
    say(
      "FIX",
      "no-home",
      [],
      `No system claims ${list(homeless.slice(0, 8))}${homeless.length > 8 ? ` and ${homeless.length - 8} more` : ""}. Add each to a system, add the new system, or list tests and tools under ignore.`,
    );

  const named = map.shared
    .filter((thing) => thing.code.length > 0)
    .map((thing) => ({ ...thing, ...namePatterns(thing.code), seenIn: new Set() }));
  const unread = [];
  for (const system of map.systems) {
    const strayUse = new Map();
    for (const file of owned.get(system.id)) {
      if (homes.get(file)[0] !== system.id) continue;
      if (!CODE.has(extname(file))) {
        if ([".uasset", ".umap"].includes(extname(file))) unread.push(file);
        continue;
      }
      for (const [index, line] of codeLines(folder, file).entries())
        for (const thing of named) {
          if (!thing.used.test(line)) continue;
          thing.seenIn.add(system.id);
          const at = `${file}:${index + 1}`;
          const isWrite = thing.written.test(line);
          if (isWrite && thing.owner && thing.owner !== system.id)
            say(
              "FIX",
              `outside-write:${thing.id}:${system.id}`,
              [system.id, thing.owner],
              `${at} changes ${thing.id} itself, but ${thing.owner} owns it. Ask ${thing.owner} to change it, so its rules always run.`,
            );
          const known = usesOf(system, thing.id);
          const missing = isWrite ? !writes(system, thing.id) : known.length === 0;
          if (missing && thing.owner !== system.id) strayUse.set(thing.id, { at, isWrite });
        }
    }
    for (const [id, { at, isWrite }] of strayUse)
      say(
        "FIX",
        `not-on-map:${id}:${system.id}`,
        [system.id],
        `${at} ${isWrite ? "changes" : "uses"} ${id}, and the map does not say so. Add it to ${system.id}.`,
      );
    const absent = system.planned
      ? []
      : named.filter(
          (thing) => usesOf(system, thing.id).length > 0 && !thing.seenIn.has(system.id),
        );
    if (absent.length > 0)
      say(
        "NOTE",
        `not-in-code:${system.id}`,
        [system.id],
        `The map says ${system.id} uses ${list(absent.map((thing) => thing.id))}, but its files never name ${list(absent.flatMap((thing) => thing.code))}. Add the name they use to code, or correct the map.`,
      );
  }
  const nameless = map.shared.filter((thing) => thing.code.length === 0).map((thing) => thing.id);
  if (nameless.length > 0)
    say(
      "NOTE",
      "no-code-name",
      [],
      `Not compared with the code, because the map gives no code name: ${list(nameless)}.`,
    );
  if (unread.length > 0)
    say(
      "NOTE",
      "unread",
      [],
      `${unread.length} Unreal asset files hold logic this script cannot read. Look at those by hand.`,
    );
  // One line for each clash, however many lines of code show it.
  return [...new Map(found.toReversed().map((one) => [one.clash, one])).values()].toReversed();
}

/** The resources that feed themselves: more of one makes more of the next, and round again. */
function growingLoops(map) {
  const resources = map.shared
    .filter((thing) => thing.kind === "resource")
    .map((thing) => thing.id);
  const steps = new Map(resources.map((id) => [id, []]));
  for (const system of map.systems)
    for (const from of [...system.takes, ...system.reads])
      for (const to of system.adds)
        if (from !== to && steps.has(from)) steps.get(from).push({ to, by: system.id });
  const loops = [];
  const done = new Set();
  for (const start of resources) {
    if (done.has(start)) continue;
    // The shortest way back to where it started.
    const line = [{ at: start, path: [] }];
    const seen = new Set();
    for (const { at, path } of line) {
      const home = steps.get(at).find((step) => step.to === start);
      if (home) {
        const loop = [...path, home];
        for (const step of loop) done.add(step.to);
        loops.push({ start, loop });
        break;
      }
      for (const step of steps.get(at))
        if (!seen.has(step.to)) {
          seen.add(step.to);
          line.push({ at: step.to, path: [...path, step] });
        }
    }
  }
  return loops;
}

function designQuestions(map) {
  const found = [];
  const ask = (name, systems, text) => {
    const who = unique(systems).sort();
    found.push({ level: "ASK", clash: `${name}:${who.join("+")}`, systems: who, text });
  };
  const using = (use, id) =>
    map.systems.filter((system) => system[use].includes(id)).map((system) => system.id);
  for (const { id, kind } of map.shared) {
    const adds = using("adds", id);
    const takes = using("takes", id);
    const sets = using("sets", id);
    if (adds.length > 1)
      ask(
        `two-sources:${id}`,
        adds,
        `${list(adds)} give ${id}. Players go where it is easiest. Is each one still worth doing?`,
      );
    if (
      kind === "resource" &&
      adds.length > 0 &&
      takes.length === 0 &&
      using("reads", id).length === 0
    )
      ask(`no-use:${id}`, adds, `Nothing uses ${id}. What does the player want it for?`);
    if (kind === "resource" && takes.length > 0 && adds.length === 0)
      ask(
        `runs-dry:${id}`,
        takes,
        `${list(takes)} takes ${id}, and nothing gives it. Can the player get stuck?`,
      );
    if (sets.length > 1)
      ask(
        `two-hands:${id}`,
        sets,
        `${list(sets)} set ${id}. Which one wins when two do it at once, and who sets it back?`,
      );
  }
  for (const { start, loop } of growingLoops(map))
    ask(
      `feeds-itself:${start}`,
      loop.map((step) => step.by),
      `More ${start} leads to more ${start}: ${start}${loop.map((step) => ` → (${step.by}) ${step.to}`).join("")}. What slows it down, for a player far ahead and one far behind?`,
    );
  for (const moment of unique(map.systems.flatMap((system) => system.when))) {
    const here = map.systems.filter((system) => system.when.includes(moment) && system.pace);
    const calm = here.filter((system) => system.pace === "calm").map((system) => system.id);
    const tense = here.filter((system) => system.pace === "tense").map((system) => system.id);
    if (calm.length > 0 && tense.length > 0)
      ask(
        `two-moods:${moment}`,
        [...calm, ...tense],
        `In "${moment}", ${list(calm)} is calm while ${list(tense)} is tense. Does one spoil the other?`,
      );
  }
  const alone = map.systems.filter((system) => {
    const others = map.systems.filter((other) => other !== system);
    const shares = (id) => others.some((other) => usesOf(other, id).length > 0);
    return others.length > 0 && !USES.some((use) => system[use].some(shares));
  });
  for (const { id } of alone.filter((system) => system.planned))
    ask("alone", [id], `${id} shares nothing with the rest of the game. Should it connect, or go?`);
  // A built system that looks alone is more often a gap in the map than in the game.
  const unlinked = alone.filter((system) => !system.planned).map((system) => system.id);
  if (unlinked.length > 0)
    found.push({
      level: "NOTE",
      clash: "unlinked",
      systems: unlinked,
      text: `The map shows nothing shared by ${list(unlinked)}. List what they share, or ask if the game needs them.`,
    });
  return found;
}

// ---- What a change reaches ------------------------------------------------------------------

/** For the touched systems: who feels a change, and what they lean on themselves. */
function reach(map, touched) {
  const inside = map.systems.filter((system) => touched.includes(system.id));
  const outside = map.systems.filter((system) => !touched.includes(system.id));
  return outside.flatMap((other) => {
    const both = map.shared.filter(
      (thing) =>
        usesOf(other, thing.id).length > 0 &&
        inside.some((system) => usesOf(system, thing.id).length > 0),
    );
    const feels = both
      .filter((thing) => inside.some((system) => writes(system, thing.id)))
      .map((thing) => thing.id);
    const needs = (id) =>
      inside.some((system) => system.takes.includes(id) || system.reads.includes(id));
    const gives = both
      .filter((thing) => writes(other, thing.id) && needs(thing.id))
      .map((thing) => thing.id);
    return feels.length + gives.length > 0 ? [{ other, feels, gives }] : [];
  });
}

function touchedByFiles(folder, ref, systems) {
  let changed;
  try {
    const [since] = git(folder, "merge-base", ref, "HEAD");
    // Paths from the game's own folder, which may sit inside a larger repository.
    changed = [
      ...git(folder, "diff", "--name-only", "--relative", since, "--"),
      ...git(folder, "ls-files", "--others", "--exclude-standard"),
    ];
  } catch (error) {
    throw new Unreadable(
      `Git cannot compare with ${ref}: ${String(error.stderr || error.message).trim()}`,
    );
  }
  // By pattern and not by today's files, so a deleted file still counts.
  return systems
    .filter((system) => changed.some(matchesAny(system.files)))
    .map((system) => system.id);
}

// ---- The picture ----------------------------------------------------------------------------

/** The touched systems in the middle, everyone they reach around them, and a "?" where there is a question. */
function picture(map, touched, reached, questions) {
  const text = (value) => String(value).replace(/[&<>"]/g, (sign) => `&#${sign.charCodeAt(0)};`);
  const nameOf = new Map(
    [...map.shared, ...map.systems].map((item) => [item.id, item.name ?? item.id]),
  );
  const [width, height] = [1000, 700];
  const boxWidth = (label) => Math.max(120, [...label].length * 11 + 36);
  const box = (x, y, label, look) => {
    const wide = boxWidth(label);
    return `<rect x="${x - wide / 2}" y="${y - 26}" width="${wide}" height="52" rx="10" ${look}/><text x="${x}" y="${y + 6}" font-size="18" font-weight="600">${text(label)}</text>`;
  };
  const lines = [];
  const boxes = [];
  reached.forEach(({ other, feels, gives }, index) => {
    const turn = (index / reached.length) * 2 * Math.PI - Math.PI / 2;
    const [x, y] = [width / 2 + Math.cos(turn) * 370, height / 2 + Math.sin(turn) * 280];
    const clash = questions.some(
      ({ systems }) => systems.includes(other.id) && systems.some((id) => touched.includes(id)),
    );
    const color = clash ? "#d62828" : "#4a6fa5";
    const label =
      unique([...feels, ...gives])
        .map((id) => nameOf.get(id))
        .join(", ") + (clash ? " ?" : "");
    const [middleX, middleY] = [
      width / 2 + Math.cos(turn) * 205,
      height / 2 + Math.sin(turn) * 155,
    ];
    lines.push(
      `<line x1="${width / 2}" y1="${height / 2}" x2="${x}" y2="${y}" stroke="${color}" stroke-width="4"${clash ? ' stroke-dasharray="10 7"' : ""}/>`,
      `<rect x="${middleX - boxWidth(label) / 2 + 8}" y="${middleY - 15}" width="${boxWidth(label) - 16}" height="30" rx="15" fill="#ffffff" stroke="${color}"/><text x="${middleX}" y="${middleY + 5}" font-size="15" fill="${color}">${text(label)}</text>`,
    );
    boxes.push(
      box(x, y, nameOf.get(other.id), `fill="#ffffff" stroke="${color}" stroke-width="3"`),
    );
  });
  const middle = touched.map((id) => nameOf.get(id)).join(" + ");
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" font-family="system-ui, sans-serif" text-anchor="middle" fill="#1d2433">
<rect width="${width}" height="${height}" fill="#f4f1ea"/>
${lines.join("\n")}
${boxes.join("\n")}
${box(width / 2, height / 2, middle, 'fill="#ffd166" stroke="#1d2433" stroke-width="3"')}
</svg>
`;
}

// ---- Running --------------------------------------------------------------------------------

function main() {
  const { values } = parseArgs({
    options: {
      touch: { type: "string" },
      changed: { type: "string" },
      picture: { type: "string" },
    },
  });
  const folder = process.cwd();
  const map = readMap(folder);
  const byId = new Map(map.systems.map((system) => [system.id, system]));
  const codeFindings = compareWithCode(map, folder);

  let touched;
  if (values.touch !== undefined)
    touched = unique(
      values.touch
        .split(",")
        .map((id) => id.trim())
        .filter(Boolean),
    );
  else if (values.changed !== undefined)
    touched = touchedByFiles(folder, values.changed, map.systems);
  for (const id of touched ?? [])
    if (!byId.has(id))
      throw new Unreadable(`No system has the id ${id}. The map has ${list(byId.keys())}.`);
  if (values.picture !== undefined && !touched?.length)
    throw new Unreadable("A picture needs a system in the middle: add --touch and a system's id.");

  const settled = new Map(map.decisions.map((decision) => [decision.clash, decision]));
  const all = [...codeFindings, ...designQuestions(map)];
  const open = all.filter(({ clash }) => !settled.has(clash));
  const about = ({ level, systems }) =>
    !touched || level === "FIX" || systems.some((id) => touched.includes(id));

  if (touched) {
    if (touched.length === 0) console.log("No system was touched.");
    for (const id of touched) {
      const { does, built } = byId.get(id);
      console.log(`${id}: ${does}${built ? ` Built with: ${built.how} Why: ${built.why}` : ""}`);
    }
    const reached = reach(map, touched);
    for (const { other, feels, gives } of reached) {
      if (feels.length > 0) console.log(`  can change ${other.id}, through ${list(feels)}`);
      if (gives.length > 0) console.log(`  leans on ${other.id}, for ${list(gives)}`);
    }
    const saved = map.shared.filter(
      (thing) => thing.saved && touched.some((id) => writes(byId.get(id), thing.id)),
    );
    if (saved.length > 0)
      console.log(
        `  is in the save file: ${list(saved.map((thing) => thing.id))}. Load a save made before the change.`,
      );
    for (const { clash } of all.filter((one) => settled.has(one.clash) && about(one)))
      console.log(`  already decided, ${clash}: ${settled.get(clash).why}`);
    if (values.picture !== undefined) {
      writeFileSync(
        values.picture,
        picture(
          map,
          touched,
          reached,
          open.filter(({ level }) => level === "ASK"),
        ),
      );
      console.log(`Drew ${values.picture}.`);
    }
  }

  const shown = open.filter(about);
  // What fails comes last: HeyGM keeps only the end of a check's output.
  for (const level of ["NOTE", "ASK", "FIX"])
    for (const one of shown.filter((finding) => finding.level === level))
      console.log(`${level} ${one.clash}\n    ${one.text}`);
  for (const clash of settled.keys())
    if (!touched && !all.some((one) => one.clash === clash))
      console.log(`NOTE old-decision\n    Nothing raises ${clash} any more. Remove that decision.`);
  const count = (level) => shown.filter((one) => one.level === level).length;
  console.log(
    `${map.systems.length} systems, ${map.shared.length} shared things: ${count("FIX")} to fix, ${count("ASK")} to ask about, ${settled.size} already decided.`,
  );
  process.exitCode = count("FIX") > 0 ? 1 : 0;
}

try {
  main();
} catch (error) {
  if (!(error instanceof Unreadable) && !error.code?.startsWith("ERR_PARSE_ARGS")) throw error;
  console.error(error.message);
  process.exitCode = 2;
}
