import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, relative, sep } from "node:path";
import type { PlaytestPlan } from "@shared/playtest";
import { pageIn } from "../game/gamePlay";
import type { PageSaves } from "../playtest/game";
import type { Playtests, WatchedPage } from "../playtest/playtests";
import { git } from "../workspace/git";
import { type OldSave, SAVE_STORES } from "./reviewRule";

/**
 * The old save test (docs/review-trial.md): plays the old version until it
 * has saved, opens that save in the new version and compares. It runs on
 * throwaway copies of both commits, so the helper's own files may move on.
 */

const MAX_BYTES = 200 * 1024 * 1024;
const MAX_MS = 3 * 60_000;
const MAX_PLAN_MS = 30_000;
const NAMES_KEPT = 10;

export type OldSaveHost = { playtests?: Pick<Playtests, "visitSaves"> | undefined };

// i18n-exempt: kept in the trial's notes, never shown to a person
const unsure = (why: string): OldSave => ({ result: "unsure", why: [why] });

export async function oldSaveCheck(
  host: OldSaveHost,
  input: {
    /** A folder that holds both commits. */
    dir: string;
    base: string;
    head: string;
    /** The project, whose "always" the plan's keys wait for. */
    game: string;
    plan?: PlaytestPlan | undefined;
    signal?: AbortSignal;
  },
): Promise<OldSave> {
  const { dir, base, head, game } = input;
  if (!(await savesAt(dir, base))) return { result: "no-saves" };
  const { playtests } = host;
  // i18n-exempt: kept in the trial's notes, never shown to a person
  if (!playtests) return unsure("this copy of the app cannot open games");
  const limit = AbortSignal.timeout(MAX_MS);
  const signal = input.signal ? AbortSignal.any([input.signal, limit]) : limit;
  const scratch = await mkdtemp(join(tmpdir(), "heygm-old-save-"));
  try {
    const plan = input.plan && planMs(input.plan) <= MAX_PLAN_MS ? input.plan : undefined;
    const visit = async (commit: string, name: string) => {
      const copy = join(scratch, name);
      if (!(await copyOf(dir, commit, copy, signal))) return undefined;
      const page = await pageOf(copy);
      return (
        page &&
        ((saves: Record<string, string>) =>
          playtests.visitSaves({ gameDir: copy, page, plan, game, saves, signal }))
      );
    };
    const [before, after] = [await visit(base, "old"), await visit(head, "new")];
    // i18n-exempt: kept in the trial's notes, never shown to a person
    if (!before || !after) return unsure("HeyGM has no page to open in both versions");
    const old = await before({});
    // i18n-exempt: kept in the trial's notes, never shown to a person
    if (!old) return unsure("the old version could not be opened");
    // i18n-exempt: kept in the trial's notes, never shown to a person
    if (old.database) return unsure("the game saves in a database");
    // i18n-exempt: kept in the trial's notes, never shown to a person
    if (Object.keys(old.texts).length === 0) return unsure("the old version saved nothing");
    const opened = await after(old.texts);
    // i18n-exempt: kept in the trial's notes, never shown to a person
    if (!opened) return unsure("the new version could not be opened");
    const found = compareSaves(old, opened);
    if (found.result !== "kept") return found;
    // A game often lays the old save over its own fields and saves both, so
    // a name it no longer knows comes through. A new game's save has it not.
    const fresh = await after({});
    // i18n-exempt: kept in the trial's notes, never shown to a person
    if (!fresh) return unsure("the new version could not be opened a second time");
    const known = fieldsOf(fresh.texts);
    const unknown = [...fieldsOf(old.texts).keys()].filter((name) => !known.has(name));
    return unknown.length > 0 ? lost(unknown) : found;
  } catch (caught) {
    return unsure(caught instanceof Error ? caught.message.slice(0, 200) : String(caught));
  } finally {
    await rm(scratch, { recursive: true, force: true, maxRetries: 3 }).catch(() => {});
  }
}

const lost = (names: string[]): OldSave => ({
  result: "lost",
  why: names.slice(0, NAMES_KEPT).map((name) => name.slice(0, 100)),
});

/**
 * What of the old save is still there after the new version opened it and
 * saved. A number may have moved on, since the game was played meanwhile; a
 * name that is gone or a value that fell back to nothing is lost.
 */
export function compareSaves(old: PageSaves, now: PageSaves): OldSave {
  // i18n-exempt: kept in the trial's notes, never shown to a person
  if (now.database) return unsure("the new version saves in a database");
  const [before, after] = [fieldsOf(old.texts), fieldsOf(now.texts)];
  const gone = [...before].filter(
    ([name, value]) => !after.has(name) || (!isNothing(value) && isNothing(after.get(name))),
  );
  if (gone.length > 0) return lost(gone.map(([name]) => name));
  return Object.keys(old.texts).every((name) => now.wrote.includes(name))
    ? { result: "kept" }
    : // i18n-exempt: kept in the trial's notes, never shown to a person
      unsure("the new version never saved again, so nothing shows that it read the old save");
}

/** Every named value of a save, by its path; a list is one value, since its length changes in play. */
function fieldsOf(texts: Record<string, string>): Map<string, unknown> {
  const fields = new Map<string, unknown>();
  const walk = (path: string, value: unknown) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      const inside = Object.entries(value);
      for (const [name, each] of inside) walk(`${path}.${name}`, each);
      if (inside.length > 0) return;
    }
    fields.set(path, value);
  };
  for (const [name, text] of Object.entries(texts)) walk(name, parsed(text));
  return fields;
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

const isNothing = (value: unknown): boolean =>
  !value ||
  (Array.isArray(value)
    ? value.length === 0
    : typeof value === "object" && Object.keys(value).length === 0);

const planMs = (plan: PlaytestPlan): number =>
  plan.steps.reduce((sum, step) => sum + step.forMs + (step.waitFor?.withinMs ?? 0), 0);

/** Whether the game's files name any place a game saves in. */
async function savesAt(dir: string, commit: string): Promise<boolean> {
  const found = await git(dir, ["grep", "-l", "-I", "-E", "-e", SAVE_STORES, commit]).catch(
    (caught: unknown) => {
      // Git's own "nothing found"; anything else is no answer.
      if ((caught as { code?: unknown }).code === 1) return "";
      throw caught;
    },
  );
  return found !== "";
}

async function pageOf(copy: string): Promise<WatchedPage | undefined> {
  const found = await pageIn(copy);
  if (!found) return undefined;
  const folder = relative(copy, dirname(found.path)).split(sep).join("/") || ".";
  return { folder, page: "index.html" };
}

/** The files of a commit in a folder of their own, without touching the project's index or working copies. */
async function copyOf(
  dir: string,
  commit: string,
  to: string,
  signal: AbortSignal,
): Promise<boolean> {
  const sizes = await git(dir, ["ls-tree", "-r", "-l", "-z", commit], { signal });
  const bytes = sizes
    .split("\0")
    .reduce((sum, row) => sum + (Number(row.split("\t")[0]?.trim().split(/\s+/)[3]) || 0), 0);
  if (bytes > MAX_BYTES) return false;
  const env = { GIT_INDEX_FILE: `${to}.index`, GIT_LFS_SKIP_SMUDGE: "1" };
  await git(dir, ["read-tree", commit], { env, signal });
  await git(dir, ["checkout-index", "-a", `--prefix=${to.split(sep).join("/")}/`], { env, signal });
  return true;
}
