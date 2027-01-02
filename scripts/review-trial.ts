/**
 * Compares the two review rules from the silent trial's notes
 * (docs/review-trial.md) with what each review found. It only reads, and
 * nothing leaves this computer.
 *
 *   node scripts/review-trial.ts <HeyGM's data folder>
 */

import Database from "better-sqlite3";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

type Note = {
  task: string;
  head: string;
  at: number;
  today: { review: boolean };
  trial: { review: boolean; reasons: string[] };
};
export type Reviewed = { task: string; head: string; verdict: string; findings: { severity: string; text: string; action: string }[] };

/** A cut line, or one of another kind, is no note. */
export function notesIn(text: string): Note[] {
  const notes = new Map<string, Note>();
  for (const line of text.split("\n").filter(Boolean)) {
    try {
      const note = JSON.parse(line) as Note;
      const key = `${note.task} ${note.head}`;
      // The first one: a later card of the same version comes after its review passed.
      if (note.trial && note.today && !notes.has(key)) notes.set(key, note);
    } catch {}
  }
  return [...notes.values()];
}

/** What a review held the merge for; whether it is a real fault is a person's call. */
const held = (review: Reviewed) => review.findings.filter(({ severity, action }) => severity === "error" || severity === "warning" || action === "ask-user");

export function compare(notes: readonly Note[], reviews: readonly Reviewed[]) {
  const noteOf = new Map(notes.map((note) => [`${note.task} ${note.head}`, note]));
  const found = reviews.filter((review) => held(review).length > 0).map((review) => ({ review, note: noteOf.get(`${review.task} ${review.head}`) }));
  return {
    cards: notes.length,
    today: notes.filter((note) => note.today.review).length,
    trial: notes.filter((note) => note.trial.review).length,
    /** Reviews that found something, by what the trial rule had said of that version. */
    flagged: found.filter(({ note }) => note?.trial.review),
    missed: found.filter(({ note }) => note && !note.trial.review),
    /** The version had no merge card, so neither rule spoke of it. */
    unnoted: found.filter(({ note }) => !note),
  };
}

function reviewsIn(file: string): Reviewed[] {
  const db = new Database(file, { readonly: true, fileMustExist: true });
  try {
    const rows = db
      .prepare("SELECT c.task_id AS task, v.head, v.review_json AS review FROM change_versions v JOIN changes c ON c.id = v.change_id WHERE v.review_json IS NOT NULL AND c.task_id IS NOT NULL")
      .all() as { task: string; head: string; review: string }[];
    return rows.map(({ task, head, review }) => {
      const { verdict, findings = [] } = JSON.parse(review);
      return { task, head, verdict, findings };
    });
  } finally {
    db.close();
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const folder = process.argv[2];
  const file = folder && join(folder, "logs", "review-trial.jsonl");
  if (!folder || !file || !existsSync(file)) {
    console.error(folder ? `No notes yet in ${file}` : "usage: node scripts/review-trial.ts <HeyGM's data folder>");
    process.exit(1);
  }
  const notes = notesIn(readFileSync(file, "utf8"));
  const result = compare(notes, reviewsIn(join(folder, "gm.db")));
  console.log(`${result.cards} merge cards. Today's rule starts ${result.today} reviews, the trial rule ${result.trial}.`);
  const reasons = new Map<string, number>();
  for (const { trial } of notes) if (trial.review) for (const reason of trial.reasons) reasons.set(reason, (reasons.get(reason) ?? 0) + 1);
  for (const [reason, count] of [...reasons].sort((a, b) => b[1] - a[1])) console.log(`  ${reason}: ${count}`);
  for (const [name, list] of [["MISSED by the trial rule", result.missed], ["Flagged by the trial rule", result.flagged], ["No merge card, so no note", result.unnoted]] as const) {
    console.log(`\n${name}: ${list.length}`);
    for (const { review } of list) for (const finding of held(review)) console.log(`  ${review.task} ${review.head.slice(0, 7)} ${finding.severity}: ${finding.text.split("\n", 1)[0]?.slice(0, 200)}`);
  }
}
