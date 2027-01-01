#!/usr/bin/env node
/**
 * Says which choices in a game win too often, and when there are too few matches to know. Needs Node 20
 * or newer and nothing else.
 *
 *   node match-results.mjs results.csv                     judge the "pick" column
 *   node match-results.mjs --what start results.csv        judge another column, such as who went first
 *   node match-results.mjs --by skill results.csv          judge each skill group by itself
 *   node match-results.mjs --against results.csv           also judge each pick against each other pick
 *
 * The file has one row per player per match, with these columns and any others:
 *   match   the match's id
 *   won     1 for a win, 0 for a loss, 0.5 for a draw
 *   side    the team, needed only when players share a win
 *   pick    the character, deck, weapon or map side they used
 * Exits 0 when nothing looks unfair, 1 when something does, and 2 when it cannot read the file.
 */
import { readFileSync } from "node:fs";
import { parseArgs } from "node:util";

class Unreadable extends Error {}

/** Rows of a CSV file, with quoted cells and either kind of line end. */
function csvRows(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const endRow = () => {
    row.push(cell);
    if (row.some((value) => value.trim() !== "")) rows.push(row.map((value) => value.trim()));
    row = [];
    cell = "";
  };
  const source = text.replace(/^\uFEFF/, "");
  for (let at = 0; at < source.length; at += 1) {
    const letter = source[at];
    if (quoted) {
      if (letter !== '"') cell += letter;
      else if (source[at + 1] === '"') {
        cell += '"';
        at += 1;
      } else quoted = false;
    } else if (letter === '"') quoted = true;
    else if (letter === ",") {
      row.push(cell);
      cell = "";
    } else if (letter === "\n") endRow();
    else if (letter !== "\r") cell += letter;
  }
  if (quoted) throw new Unreadable("A quote is opened and never closed.");
  endRow();
  return rows;
}

function readRows(file, needed) {
  let text;
  try {
    text = readFileSync(file, "utf8");
  } catch (error) {
    throw new Unreadable(error.message);
  }
  const [head, ...body] = csvRows(text);
  if (!head || body.length === 0) throw new Unreadable(`${file}: there are no matches in it.`);
  for (const name of needed)
    if (!head.includes(name))
      throw new Unreadable(`${file}: there is no "${name}" column. It has: ${head.join(", ")}.`);
  return body.map((cells, index) => {
    const row = Object.fromEntries(head.map((name, at) => [name, cells[at] ?? ""]));
    row.won = row.won === "" ? Number.NaN : Number(row.won);
    if (!(row.won >= 0 && row.won <= 1))
      throw new Unreadable(`${file}: row ${index + 2} needs "won" as 1, 0 or 0.5.`);
    if (row.match === "") throw new Unreadable(`${file}: row ${index + 2} has no match id.`);
    return row;
  });
}

/**
 * Each match as its sides, and each side as its result and the different choices on it. Two teammates
 * with the same choice share one win, so they count once.
 */
function readMatches(rows, what) {
  const matches = new Map();
  for (const [index, row] of rows.entries()) {
    const sides = matches.get(row.match) ?? new Map();
    matches.set(row.match, sides);
    const name = row.side || `row ${index}`;
    const side = sides.get(name) ?? { won: row.won, choices: new Set() };
    sides.set(name, side);
    if (side.won !== row.won)
      throw new Unreadable(`Match ${row.match}: side "${name}" both won and lost.`);
    if (row[what] !== "") side.choices.add(row[what]);
  }
  return [...matches].map(([id, sides]) => {
    if (sides.size < 2)
      throw new Unreadable(`Match ${id} has one side only. Every match needs all its sides.`);
    const list = [...sides.values()];
    const total = list.reduce((sum, side) => sum + side.won, 0);
    if (Math.abs(total - 1) > 0.02 && total !== 0)
      throw new Unreadable(
        `Match ${id} hands out ${total} wins. The sides of a match must share exactly 1, or 0 when all lose.`,
      );
    return list;
  });
}

/** How far a normal bell curve reaches to hold this share on its low side. */
function bellReach(share) {
  // Abramowitz and Stegun 26.2.17, right to within 0.0000001, searched by halving.
  const below = (x) => {
    const t = 1 / (1 + 0.2316419 * x);
    const tail =
      t *
      (0.31938153 +
        t * (-0.356563782 + t * (1.781477937 + t * (-1.821255978 + t * 1.330274429))));
    return 1 - (Math.exp((-x * x) / 2) / Math.sqrt(2 * Math.PI)) * tail;
  };
  let low = 0;
  let high = 8;
  for (let step = 0; step < 60; step += 1) {
    const middle = (low + high) / 2;
    if (below(middle) < share) low = middle;
    else high = middle;
  }
  return high;
}

/** The Wilson score range: where the true win rate probably is. It holds up with few matches. */
function likelyRange(wins, plays, reach) {
  const rate = wins / plays;
  const square = (reach * reach) / plays;
  const middle = (rate + square / 2) / (1 + square);
  const spread =
    (reach * Math.sqrt((rate * (1 - rate)) / plays + square / (4 * plays))) / (1 + square);
  return { low: Math.max(0, middle - spread), high: Math.min(1, middle + spread) };
}

/** Adds up wins for each choice. A side facing its own choice says nothing about that choice. */
function tally(matches) {
  const totals = new Map();
  let sides = 0;
  for (const match of matches) {
    for (const [index, side] of match.entries()) {
      sides += 1;
      for (const choice of side.choices) {
        const total = totals.get(choice) ?? { choice, used: 0, plays: 0, wins: 0, fair: 0 };
        totals.set(choice, total);
        total.used += 1;
        if (match.some((other, at) => at !== index && other.choices.has(choice))) continue;
        total.plays += 1;
        total.wins += side.won;
        total.fair += 1 / match.length;
      }
    }
  }
  return { totals: [...totals.values()], sides };
}

function tallyPairs(matches) {
  const pairs = new Map();
  for (const match of matches) {
    if (match.length !== 2) continue;
    for (const [side, other] of [match, [match[1], match[0]]])
      for (const mine of side.choices)
        for (const theirs of other.choices) {
          if (mine >= theirs) continue;
          const choice = `${mine} against ${theirs}`;
          const pair = pairs.get(choice) ?? { choice, plays: 0, wins: 0, fair: 0 };
          pairs.set(choice, pair);
          pair.plays += 1;
          pair.wins += side.won;
          pair.fair += 0.5;
        }
  }
  return [...pairs.values()];
}

function judge(total, band, reach) {
  if (total.plays === 0) return { verdict: "only met itself", unfair: false };
  const rate = total.wins / total.plays;
  const fair = total.fair / total.plays;
  const range = likelyRange(total.wins, total.plays, reach);
  const verdict = (() => {
    if (range.low > fair && rate >= fair + band) return "TOO STRONG";
    if (range.high < fair && rate <= fair - band) return "TOO WEAK";
    if (range.low >= fair - band && range.high <= fair + band) return "fair enough";
    return "cannot tell yet";
  })();
  return { rate, fair, range, verdict, unfair: verdict.startsWith("TOO") };
}

const percent = (share) => `${(share * 100).toFixed(1)}%`;

function printTable(head, rows) {
  const widths = head.map((name, at) => Math.max(name.length, ...rows.map((row) => row[at].length)));
  for (const row of [head, ...rows])
    console.log(
      row
        .map((cell, at) => cell.padEnd(widths[at]))
        .join("  ")
        .trimEnd(),
    );
}

/** Prints one table and says whether anything in it looks unfair. */
function printJudged(name, totals, sides, band) {
  // Many choices mean many chances to look unfair by luck, so each one needs stronger proof.
  const reach = bellReach(1 - 0.05 / (2 * Math.max(1, totals.length)));
  const judged = totals
    .map((total) => ({ ...total, ...judge(total, band, reach) }))
    .sort((a, b) => (b.rate ?? 0) - (a.rate ?? 0));
  const head = [name, "matches", "won", "fair", "likely between", "verdict"];
  if (sides) head.splice(1, 0, "used");
  printTable(
    head,
    judged.map((one) => {
      const cells = [
        one.choice,
        String(one.plays),
        one.plays ? percent(one.rate) : "-",
        one.plays ? percent(one.fair) : "-",
        one.plays ? `${percent(one.range.low)} and ${percent(one.range.high)}` : "-",
        one.verdict,
      ];
      if (sides) cells.splice(1, 0, percent(one.used / sides));
      return cells;
    }),
  );
  if (judged.some((one) => one.verdict === "cannot tell yet")) {
    const needed = Math.ceil((reach * reach * 0.25) / (band * band) / 10) * 10;
    console.log(`To be sure within ${percent(band)}, each one needs about ${needed} matches.`);
  }
  return judged.some((one) => one.unfair);
}

function main() {
  let parsed;
  try {
    parsed = parseArgs({
      allowPositionals: true,
      options: {
        what: { type: "string", default: "pick" },
        by: { type: "string" },
        band: { type: "string", default: "5" },
        against: { type: "boolean", default: false },
      },
    });
  } catch (error) {
    throw new Unreadable(error.message);
  }
  const { values, positionals } = parsed;
  if (positionals.length !== 1) throw new Unreadable("Give one results file, such as results.csv.");
  const band = Number(values.band) / 100;
  if (!(band > 0 && band < 0.5)) throw new Unreadable("--band must be more than 0 and under 50.");

  const needed = ["match", "won", values.what];
  if (values.by) needed.push(values.by);
  const rows = readRows(positionals[0], needed);
  const groups = new Map();
  if (values.by) {
    // A match belongs to one group. Mixed matches would count one group's skill as a pick's strength.
    const byMatch = new Map();
    for (const row of rows) byMatch.set(row.match, [...(byMatch.get(row.match) ?? []), row]);
    let mixed = 0;
    for (const matchRows of byMatch.values()) {
      const names = new Set(matchRows.map((row) => row[values.by] || "unknown"));
      if (names.size > 1) mixed += 1;
      else {
        const [name] = names;
        groups.set(name, [...(groups.get(name) ?? []), ...matchRows]);
      }
    }
    if (mixed) console.log(`Left out ${mixed} matches that mix more than one "${values.by}".`);
    if (groups.size === 0) throw new Unreadable("No matches are left to judge.");
  } else groups.set("", rows);

  let unfair = false;
  for (const [group, groupRows] of groups) {
    const matches = readMatches(groupRows, values.what);
    const { totals, sides } = tally(matches);
    console.log(`${group ? `\n${values.by}: ${group}, ` : ""}${matches.length} matches`);
    unfair = printJudged(values.what, totals, sides, band) || unfair;
    if (!values.against) continue;
    const pairs = tallyPairs(matches);
    if (pairs.length === 0) continue;
    console.log("");
    unfair = printJudged("first one's wins", pairs, undefined, band) || unfair;
  }
  return unfair ? 1 : 0;
}

try {
  process.exitCode = main();
} catch (error) {
  if (!(error instanceof Unreadable)) throw error;
  console.error(error.message);
  process.exitCode = 2;
}
