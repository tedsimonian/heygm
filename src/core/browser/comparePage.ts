import { mkdir, mkdtemp, rm, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { type PlaytestKey, playtestKeySchema, playtestPlanSchema } from "@shared/playtest";
import type { HostPlaytestPages } from "../host";
import { now, pause, type RunningGame } from "../playtest/game";
import { changedPart, encodePng, type Picture } from "../playtest/picture";
import { webGames } from "../playtest/webGame";
import { git } from "../workspace/git";
import { captureFileName, writePicture } from "./evidenceFiles";
import { type BrowserAnswer, invalid, refused } from "./helperCommands";
import { noteTakenPicture } from "./takenPictures";

/**
 * A page before and after a change (docs/task-browser.md, "Before and
 * after"): the same page from an earlier commit and from the working copy,
 * each played the same way in the playtester's hidden page, and a picture of
 * each. A helper did these steps by hand, one request after another, and some
 * built a server of their own only to show the older version.
 */
export type BrowserCompareInput = {
  /** The HTML file, by its path in `folder`. */
  page: string;
  /** The folder the command's shell was in, as the channel knows it. */
  folder?: string;
  /** The commit the change started from; without one, the last commit, when files are uncommitted. */
  from?: string;
  name?: string;
  /** What to press in each, in order: a key, a key held for seconds, or a click at parts of the picture. */
  press?: string;
  /** Seconds to wait before the picture. */
  after?: number;
  size?: { width: number; height: number };
};

export type ComparePlaces = {
  pages: HostPlaytestPages;
  evidenceDir: string;
  workingCopy: string;
  tempDir: string;
};

// i18n-exempt: a command refusal read in the helper's shell
export const NO_COMPARE_WORDS =
  "This computer cannot compare two versions of a page by itself: photograph each with open and screenshot.";

/** An older version larger than this is not copied out to be played. */
const VERSION_MAX_BYTES = 500 * 1024 * 1024;
const OPENS_WITHIN_MS = 10_000;
/** Both plays together stay inside the command's own minute. */
const PLAY_MAX_SECONDS = 15;
const TAP_MS = 80;

// i18n-exempt: a command's refusals, read in the helper's shell
const WORDS = {
  tooLong: `The presses and the wait together may take ${PLAY_MAX_SECONDS} seconds for each version.`,
  noPage: "compare needs an HTML file of your working copy, such as index.html.",
  noFile: (page: string) => `There is no file ${page} in your working copy.`,
  needsFrom: "Every file is committed, so name the commit your change started from with --from.",
  noCommit: (from: string) => `There is no commit ${from} here.`,
  sameVersion: "--from names the version you have now.",
  isNew: (page: string, from: string) =>
    `${page} is not in ${from}, so there is nothing to compare: it is new. Photograph it with open and screenshot.`,
  tooLarge: "The older version is too large to copy out. Use open and screenshot.",
  noPicture: "No picture was taken.",
  now: (page: string) => `${page} now`,
  broke: (which: string, log: string[], outside: string[]) =>
    `No picture of ${which}: it did not open or broke.${log.map((line) => `\n${line}`).join("")}${outsideWords(outside)}`,
};

type Press = { key: PlaytestKey; ms: number } | { x: number; y: number };

const PRESS_WORDS =
  // i18n-exempt: a command refusal read in the helper's shell
  '--press takes keys and clicks in order, such as "Enter ArrowUp:2 click:0.5,0.5": a key, a key held for seconds, or a click at parts of the width and height';

export function readPresses(text: string): Press[] | undefined {
  const presses: Press[] = [];
  for (const word of text.trim().split(/\s+/).filter(Boolean)) {
    const click = /^click:([\d.]+),([\d.]+)$/.exec(word);
    if (click) {
      const [x, y] = [Number(click[1]), Number(click[2])];
      if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return undefined;
      presses.push({ x, y });
      continue;
    }
    const [name = "", held, ...more] = word.split(":");
    const key = playtestKeySchema.safeParse(name);
    const seconds = held === undefined ? 0 : Number(held);
    if (!key.success || more.length > 0 || !Number.isFinite(seconds) || seconds < 0)
      return undefined;
    presses.push({ key: key.data, ms: Math.max(TAP_MS, seconds * 1000) });
  }
  return presses;
}

export async function comparePage(
  input: BrowserCompareInput,
  { pages, evidenceDir, workingCopy, tempDir }: ComparePlaces,
): Promise<BrowserAnswer> {
  const presses = readPresses(input.press ?? "");
  if (!presses) return invalid(PRESS_WORDS);
  const wait = input.after ?? 2;
  const plays = presses.reduce((sum, press) => sum + ("key" in press ? press.ms : TAP_MS), 0);
  if (wait + plays / 1000 > PLAY_MAX_SECONDS) return invalid(WORDS.tooLong);
  const page = relative(workingCopy, resolve(input.folder ?? workingCopy, input.page));
  if (!/\.html?$/i.test(page) || isAbsolute(page) || page.split(sep)[0] === "..")
    return invalid(WORDS.noPage);
  if (!(await stat(join(workingCopy, page)).catch(() => undefined))?.isFile())
    return invalid(WORDS.noFile(page));

  const path = page.split(sep).join("/");
  const uncommitted = Boolean(await git(workingCopy, ["status", "--porcelain"]));
  if (!input.from && !uncommitted) return invalid(WORDS.needsFrom);
  const head = await git(workingCopy, ["rev-parse", "HEAD"]);
  const from = await git(workingCopy, [
    "rev-parse",
    "--verify",
    "--quiet",
    "--end-of-options",
    `${input.from ?? "HEAD"}^{commit}`,
  ]).catch(() => undefined);
  if (!from) return invalid(WORDS.noCommit(input.from ?? "HEAD"));
  if (from === head && !uncommitted) return invalid(WORDS.sameVersion);
  const files = (await git(workingCopy, ["ls-tree", "-r", "-l", "-z", from])).split("\0");
  if (!files.some((line) => line.slice(line.indexOf("\t") + 1) === path))
    return refused(WORDS.isNew(path, from));
  const bytes = files.reduce((sum, line) => sum + (Number(line.split(/\s+/)[3]) || 0), 0);
  if (bytes > VERSION_MAX_BYTES) return refused(WORDS.tooLarge);

  await mkdir(tempDir, { recursive: true });
  const old = await mkdtemp(join(tempDir, "before-"));
  try {
    const env = { GIT_INDEX_FILE: join(old, "index") };
    const copy = join(old, "files");
    await git(workingCopy, ["read-tree", from], { env });
    await git(workingCopy, ["checkout-index", "--all", `--prefix=${copy}${sep}`], { env });
    const play = (folder: string) => playOnce(pages, folder, path, presses, wait, input.size);
    const before = await play(copy);
    const after = await play(workingCopy);
    for (const [which, seen] of [
      [`${path} at ${from}`, before],
      [WORDS.now(path), after],
    ] as const)
      if (!seen.picture) {
        return refused(WORDS.broke(which, seen.log.slice(-5), seen.outside));
      }
    if (!before.picture || !after.picture) return refused(WORDS.noPicture);

    await mkdir(evidenceDir, { recursive: true });
    const name = (captureFileName(input.name) ?? "change.png").replace(/\.png$/, "");
    const save = async (suffix: string, picture: Picture) => {
      const png = encodePng(picture);
      const at = await writePicture(evidenceDir, `${name}-${suffix}.png`, png);
      await noteTakenPicture(evidenceDir, png);
      return at;
    };
    const beforeAt = await save("before", before.picture);
    const afterAt = await save("after", after.picture);
    const box = changedBox(before.picture, after.picture);
    const both = sideBySide(before.picture, after.picture, box);
    const bothAt = await writePicture(evidenceDir, `${name}-both.png`, encodePng(both));
    const part = changedPart(before.picture, after.picture) * 100;
    const slashes = (at: string) => at.split(sep).join("/");
    const shown = (at: string, commit: string) => ({
      path: slashes(at),
      alt: "<what it shows>",
      // A judgment is never filled in for the helper: it looks first.
      inspected: "<true once you looked at it>",
      captureHead: commit,
    });
    const views = JSON.stringify({
      id: name,
      caption: "<what it shows>",
      kind: "changed",
      before: [shown(beforeAt, from)],
      after: [
        {
          ...shown(afterAt, uncommitted ? "<your commit>" : head),
          faults: "<a list of what looks wrong, [] when nothing does>",
        },
      ],
    });
    const errors = after.log.filter((line) => /^(ERROR: |Uncaught error)/.test(line)).slice(0, 5);
    // i18n-exempt: served to a helper, never shown to a person
    const text = [
      `Played ${path} twice the same way and photographed each: before is ${from}, after is ${uncommitted ? "your working copy with its uncommitted files" : head}.`,
      box
        ? `${part < 0.1 ? "Less than 0.1" : part.toFixed(1)}% of the picture changed, within x ${box.x} to ${box.x + box.width}, y ${box.y} to ${box.y + box.height} of ${after.picture.width}x${after.picture.height}.`
        : "The two pictures show no difference: the change may need another press or a longer wait to be seen.",
      `Look at one file, both side by side, before on the left${box ? ", the changed spot enlarged below" : ""}: ${bothAt}`,
      ...(errors.length > 0 ? [`The page logged now: ${errors.join(" | ")}`] : []),
      ...(after.outside.length > 0 ? [outsideWords(after.outside).trim()] : []),
      `For your card's views, once you looked${uncommitted ? " and committed exactly these files" : ""}: ${views}`,
    ].join("\n");
    return { text, plain: true };
  } finally {
    await rm(old, { recursive: true, force: true }).catch((error: unknown) =>
      console.warn(`[task-browser] could not remove ${old}: ${String(error)}`),
    );
  }
}

// i18n-exempt: served to a helper, never shown to a person
const outsideWords = (outside: readonly string[]): string =>
  outside.length > 0
    ? ` It asked for ${outside.join(", ")}, which this hidden page never reaches: use open and screenshot if that matters here.`
    : "";

type Played = { picture?: Picture; log: string[]; outside: string[] };

async function playOnce(
  pages: HostPlaytestPages,
  folder: string,
  page: string,
  presses: readonly Press[],
  wait: number,
  size: BrowserCompareInput["size"],
): Promise<Played> {
  const plan = playtestPlanSchema.parse({
    name: "compare",
    target: "web",
    start: { folder: ".", page },
    seed: 1,
    ...(size ? { screen: size } : {}),
    steps: [{ picture: "now" }],
  });
  const game = await webGames(pages)({
    plan,
    gameDir: folder,
    signal: new AbortController().signal,
  });
  const seen = (picture?: Picture): Played => ({
    ...(picture ? { picture } : {}),
    log: game.log(),
    outside: game.outside?.() ?? [],
  });
  try {
    const opens = now() + OPENS_WITHIN_MS;
    while (!(await game.ready())) {
      if (game.ended() || now() > opens) return seen();
      await pause(50);
    }
    // A game that starts on its first key must have had the time to listen for it.
    if (presses.length > 0) await pause(500);
    for (const press of presses) await pressOnce(game, press);
    await pause(wait * 1000);
    return game.ended() ? seen() : seen(await game.picture());
  } finally {
    await game.stop();
  }
}

async function pressOnce(game: RunningGame, press: Press): Promise<void> {
  const down = (on: boolean) => ("key" in press ? game.key(press.key, on) : game.press(press, on));
  await down(true);
  await pause("key" in press ? press.ms : TAP_MS);
  await down(false);
  await pause(TAP_MS);
}

type Box = { x: number; y: number; width: number; height: number };

/** The smallest box around every clearly changed pixel, or undefined when none is. */
export function changedBox(a: Picture, b: Picture): Box | undefined {
  if (a.width !== b.width || a.height !== b.height)
    return { x: 0, y: 0, width: b.width, height: b.height };
  let [left, top, right, bottom] = [b.width, b.height, -1, -1];
  for (let y = 0, at = 0; y < b.height; y++)
    for (let x = 0; x < b.width; x++, at += 3) {
      const off =
        Math.abs((a.rgb[at] ?? 0) - (b.rgb[at] ?? 0)) +
        Math.abs((a.rgb[at + 1] ?? 0) - (b.rgb[at + 1] ?? 0)) +
        Math.abs((a.rgb[at + 2] ?? 0) - (b.rgb[at + 2] ?? 0));
      if (off <= 40) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  return right < 0
    ? undefined
    : { x: left, y: top, width: right - left + 1, height: bottom - top + 1 };
}

const GAP = 8;

/**
 * Both pictures in one, so one look and one request see both: half their
 * size beside each other, and below them the changed spot of each, enlarged,
 * when it is small enough to be missed above.
 */
export function sideBySide(before: Picture, after: Picture, box: Box | undefined): Picture {
  const half = { width: Math.ceil(after.width / 2), height: Math.ceil(after.height / 2) };
  const small =
    box && box.width <= after.width / 3 && box.height <= after.height / 3
      ? around(box, half, after)
      : undefined;
  const width = half.width * 2 + GAP;
  const height = half.height * (small ? 2 : 1) + (small ? GAP : 0);
  const out: Picture = { width, height, rgb: Buffer.alloc(width * height * 3, 128) };
  for (const [column, from] of [before, after].entries()) {
    const x = column * (half.width + GAP);
    drawPicture(out, { x, y: 0, ...half }, from, {
      x: 0,
      y: 0,
      width: from.width,
      height: from.height,
    });
    if (small) drawPicture(out, { x, y: half.height + GAP, ...half }, from, small);
  }
  return out;
}

/** A view of `shape`'s proportions around a box, with room to see where it is. */
function around(box: Box, shape: { width: number; height: number }, within: Picture): Box {
  const scale = Math.min(
    1,
    Math.max((box.width * 1.5) / shape.width, (box.height * 1.5) / shape.height, 0.25),
  );
  const width = Math.round(shape.width * scale);
  const height = Math.round(shape.height * scale);
  const place = (at: number, size: number, view: number, whole: number) =>
    Math.max(0, Math.min(whole - view, Math.round(at + size / 2 - view / 2)));
  return {
    x: place(box.x, box.width, width, within.width),
    y: place(box.y, box.height, height, within.height),
    width,
    height,
  };
}

export function drawPicture(out: Picture, to: Box, from: Picture, part: Box): void {
  for (let y = 0; y < to.height; y++) {
    const row = Math.min(from.height - 1, part.y + Math.floor((y * part.height) / to.height));
    for (let x = 0; x < to.width; x++) {
      const column = Math.min(from.width - 1, part.x + Math.floor((x * part.width) / to.width));
      const at = (row * from.width + column) * 3;
      from.rgb.copy(out.rgb, ((to.y + y) * out.width + to.x + x) * 3, at, at + 3);
    }
  }
}
