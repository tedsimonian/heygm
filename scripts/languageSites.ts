import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { basename } from "node:path";
import { baseRef } from "./check-changed.ts";
import {
  additions,
  drawnBefore,
  type Ledger,
  type ScreenGroups,
  screenAdditions,
  screenPlatforms,
  seedFolder,
  settingsLayoutFile,
} from "./languageDebt.ts";

const path = "scripts/languageSites.json";
const sites: { turns: Ledger; fills: Ledger; screens: ScreenGroups } = JSON.parse(
  readFileSync(path, "utf8"),
);

export const { turns, fills } = sites;

/** A new branch must not restore an old exception, even if it removes another. */
export function growthProblems() {
  const base = process.env.CHANGE_BASE || baseRef();
  const git = (args: string[]) => execFileSync("git", args, { encoding: "utf8" });
  if (!git(["ls-tree", base, "--", path]).trim()) return [];
  const listed = git(["show", `${base}:${path}`]);
  const before: typeof sites = JSON.parse(listed);
  // A base whose classes still carry their older prefix names no site as this version does: count them.
  if (/\bfm-[a-z]/.test(listed)) {
    const sitesIn = (text: string) => text.split("\n").length;
    return sitesIn(readFileSync(path, "utf8")) > sitesIn(listed) ? [`${path}: lists more than it did`] : [];
  }
  const seeds = seedsDrawn(base);
  const settings = settingsDrawn(base);
  return [
    ...additions(before.turns, turns),
    ...additions(before.fills, fills),
    // Compare each platform separately so widening an exception to every runner is growth.
    ...screenPlatforms.flatMap((platform) =>
      screenAdditions(before.screens, sites.screens, platform, drawnBefore(seeds, settings)).map(
        (issue) => `${platform}: ${issue}`,
      ),
    ),
  ];
}

/**
 * The seeded homes whose first screen drew under `base`: the seeds the default branch held there.
 * A held batch's fix is measured from the batch's version, where a seed the batch added drew only in
 * the batch's failed run, so the fix may still list that screen's findings (docs/i18n.md, "The checks").
 */
export function seedsDrawn(base: string, cwd?: string) {
  const mergeBase = (ref: string) => {
    const found = spawnSync("git", ["merge-base", base, ref], { cwd, encoding: "utf8" });
    return found.status === 0 ? found.stdout.trim() : "";
  };
  // A pull request's checkout may hold neither ref; its base is then the default branch already.
  const drawnAt = ["origin/main", "main"].map(mergeBase).find(Boolean) ?? base;
  return new Set(
    execFileSync("git", ["ls-tree", "--name-only", drawnAt, "--", `${seedFolder}/`], { cwd, encoding: "utf8" })
      .split("\n")
      .filter(Boolean)
      .map((seed) => basename(seed, ".ts")),
  );
}

/** Settings' pages and inner pages under `base`, by the ids its layout gives them; none before it had one. */
export function settingsDrawn(base: string, cwd?: string) {
  const found = spawnSync("git", ["show", `${base}:${settingsLayoutFile}`], { cwd, encoding: "utf8" });
  if (found.status !== 0) return new Set<string>();
  return new Set([...found.stdout.matchAll(/^ {2}"?([a-z-]+)"?: (?:\{|inner\()/gm)].map(([, id]) => id as string));
}
