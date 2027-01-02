import type { RiskDeclaration, RiskDimension } from "@shared/cards";
import { type GameCheck, gameCheckVerdict, gameNotPlayed } from "@shared/factory/gameCheck";

/**
 * The review rule on trial (docs/review-trial.md): plain facts about a
 * change that say whether a second AI should read it. It decides nothing
 * yet; `ReviewTrial` only writes its answer down beside today's
 * (`reviewFirstRisks`).
 */

/** Each reason for a review. A reason in `UNSURE` says only that the facts are missing. */
export const TRIAL_REASONS = [
  "saves",
  "sign-in-or-keys",
  "payments",
  "release",
  "website",
  "package",
  "own-checks",
  "deleted-file",
  "order",
  "large",
  "check-failed",
  "check-unsure",
  "not-played",
  "rated-high",
  "old-save-lost",
  "old-save-unsure",
  "unreadable",
] as const;
export type TrialReason = (typeof TRIAL_REASONS)[number];

export const UNSURE: readonly TrialReason[] = [
  "check-unsure",
  "not-played",
  "old-save-unsure",
  "unreadable",
];

/** A first guess, which the trial's notes are there to tune: each note keeps the change's real size. */
export const LARGE = { lines: 300, files: 8 } as const;

/** The ratings that add a review. Today's rule takes all seven. */
const RATED: readonly RiskDimension[] = ["undo", "sensitivity", "behavior"];

/** One changed file with the lines the change took away and put in. */
export type ChangedFile = { path: string; deleted: boolean; removed: string[]; added: string[] };

/** What opening an old save in the new version found (`oldSaveCheck`). */
export type OldSave = {
  result: "no-saves" | "kept" | "lost" | "unsure";
  /** Names inside the save that did not come through, or why nothing can be said. */
  why?: string[];
};

/** Where a game keeps its saves, in the browser and in the engines; also a pattern `git grep -E` reads. */
export const SAVE_STORES =
  "localStorage|sessionStorage|indexedDB|document\\.cookie|PlayerPrefs|persistentDataPath|user://|SaveGameToSlot|love\\.filesystem\\.write";

/** Words for people: they name saves and payments without touching one. */
const PROSE = /\.(?:md|txt|rst)$/i;
const COMMENT = /^\s*(?:\/\/|\/\*|\*)/;

/** `save()` with nothing in it is a canvas keeping its pen, which most web games do in every picture. */
const LINES: readonly [TrialReason, RegExp][] = [
  [
    "saves",
    new RegExp(`${SAVE_STORES}|[sS]ave(?![a-z]|\\(\\s*\\))|\\b[sS]av(?:es|ed|ing)(?![a-z])`),
  ],
  [
    "sign-in-or-keys",
    /api[_-]?key|secret|password|oauth|credential|access[_-]?token|authoriz|authentic|\bsign[_-]?in(?![a-z])|\blog[_-]?in(?![a-z])/i,
  ],
  [
    "payments",
    /stripe\.com|@stripe|\bstripe\.|new Stripe|paypal|checkout|payment|billing|in[_-]?app[_-]?purchase|\biap\b/i,
  ],
  [
    "website",
    /\b(?:https?|wss?):\/\/(?!localhost|127\.0\.0\.1|www\.w3\.org\/)|\bsendBeacon\b|\bHTTPRequest\b|UnityWebRequest/,
  ],
  ["package", /<script[^>]+src=["']?(?:https?:)?\/\/|type=["']importmap["']/i],
];

const PATHS: readonly [TrialReason, RegExp][] = [
  ["saves", /(?:^|[/_-])(?:auto)?sav(?:e|es|ed|ing)(?:[^a-z]|(?:game|data)|$)|SaveGame/i],
  [
    "release",
    /(?:^|\/)(?:\.github|packaging|steam|itch|fastlane)\/|(?:^|\/)(?:export_presets\.cfg|electron-builder[^/]*|AndroidManifest\.xml|ProjectSettings\.asset|Info\.plist)$|\.vdf$/i,
  ],
  [
    "package",
    /(?:^|\/)(?:package(?:-lock)?\.json|pnpm-lock\.yaml|yarn\.lock|bun\.lockb?|requirements[^/]*\.txt|pyproject\.toml|Cargo\.(?:toml|lock)|go\.(?:mod|sum)|[^/]+\.(?:csproj|gradle|uplugin))$|(?:^|\/)(?:addons|vendor|node_modules)\/|(?:^|\/)Packages\/(?:manifest|packages-lock)\.json$/,
  ],
  [
    "own-checks",
    /(?:^|\/)(?:\.heygm|tests?|specs?|__tests__)\/|[._-](?:test|spec)\.[a-z]+$|(?:^|\/)test[._-][^/]*$/i,
  ],
];

/** Each reason the changed files give, with the first file that gave it. */
export function reasonsOfChange(
  files: readonly ChangedFile[],
  /** Files the game's own checks read beside `.heygm/`, such as a play plan. */
  checkFiles: readonly string[] = [],
): Map<TrialReason, string> {
  const found = new Map<TrialReason, string>();
  const add = (reason: TrialReason, path: string) => {
    if (!found.has(reason)) found.set(reason, path);
  };
  for (const file of files) {
    const { path } = file;
    if (file.deleted) add("deleted-file", path);
    if (checkFiles.includes(path)) add("own-checks", path);
    for (const [reason, pattern] of PATHS) if (pattern.test(path)) add(reason, path);
    if (PROSE.test(path)) continue;
    const lines = [...file.removed, ...file.added].filter((line) => !COMMENT.test(line));
    for (const [reason, pattern] of LINES)
      if (lines.some((line) => pattern.test(line))) add(reason, path);
    if (reordered(file)) add("order", path);
  }
  if (files.length >= LARGE.files || linesOf(files) >= LARGE.lines)
    add("large", `${files.length} files, ${linesOf(files)} lines`);
  return found;
}

export const linesOf = (files: readonly ChangedFile[]): number =>
  files.reduce((sum, file) => sum + file.removed.length + file.added.length, 0);

/**
 * Whether entries of a list changed places. A save that keeps "level 3" by
 * its place opens another level afterwards, while every saved name and
 * number comes through, so opening an old save cannot see it.
 */
function reordered({ removed, added }: ChangedFile): boolean {
  const put = new Set(added.map(entry).filter(Boolean));
  if (removed.some((line) => put.has(entry(line)))) return true;
  // A list on one line: the same pieces in another order.
  const pieces = (line: string) => line.match(/[\w.-]+|"[^"]*"|'[^']*'/g) ?? [];
  const sorted = (line: string) => pieces(line).sort().join("\0");
  const inline = new Set(added.filter((line) => line.includes(",")).map(sorted));
  return removed.some(
    (line) =>
      line.includes(",") &&
      pieces(line).length > 1 &&
      inline.has(sorted(line)) &&
      !added.some((other) => pieces(other).join("\0") === pieces(line).join("\0")),
  );
}

/** A line as one entry of a list, without its comma; empty for a line that is none. */
function entry(line: string): string {
  const text = line.trim().replace(/,$/, "");
  const listed = /,$/.test(line.trim()) || /^[[{"']/.test(text);
  return listed && /\w/.test(text) ? text : "";
}

/** Every reason for a review, strongest facts first; none means the change may skip it. */
export function strictReasons(facts: {
  change: ReadonlyMap<TrialReason, string> | undefined;
  check: Pick<GameCheck, "rows"> | undefined;
  risk: RiskDeclaration | undefined;
  oldSave: OldSave;
}): TrialReason[] {
  const { change, check, risk, oldSave } = facts;
  const found = new Set<TrialReason>(change ? change.keys() : ["unreadable"]);
  const verdict = check && gameCheckVerdict(check);
  if (verdict === "failed") found.add("check-failed");
  else if (verdict === "could-not-tell") found.add("check-unsure");
  if (!check || gameNotPlayed(check)) found.add("not-played");
  // Another part that nothing tested is no pass either.
  else if (verdict === "not-tested") found.add("check-unsure");
  if (risk && RATED.some((dimension) => risk[dimension].level === "high")) found.add("rated-high");
  if (oldSave.result === "lost") found.add("old-save-lost");
  if (oldSave.result === "unsure") found.add("old-save-unsure");
  return TRIAL_REASONS.filter((reason) => found.has(reason));
}

/** The files of one `git diff -U0 --no-renames`, in the order `--name-status -z` lists them. */
export function changedFiles(nameStatus: string, patch: string): ChangedFile[] {
  const names = nameStatus.split("\0").filter(Boolean);
  const parts = patch.split(/^(?=diff --git )/m).filter(Boolean);
  if (names.length !== 2 * parts.length) throw new Error("Incomplete reading of the change");
  return parts.map((part, at) => {
    const body = part.split("\n");
    const first = body.findIndex((line) => line.startsWith("@@"));
    const lines = first < 0 ? [] : body.slice(first);
    return {
      path: names[2 * at + 1] as string,
      deleted: names[2 * at] === "D",
      removed: lines.filter((line) => line.startsWith("-")).map((line) => line.slice(1)),
      added: lines.filter((line) => line.startsWith("+")).map((line) => line.slice(1)),
    };
  });
}
