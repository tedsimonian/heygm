import { mkdir, readFile, stat } from "node:fs/promises";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { type PlaytestKey, playtestKeySchema, playtestPlanSchema } from "@shared/playtest";
import { now, pause } from "../playtest/game";
import { encodePng, type Picture } from "../playtest/picture";
import { type RunningWebGame, webGames } from "../playtest/webGame";
import { type ComparePlaces, drawPicture } from "./comparePage";
import { captureFileName, writePicture } from "./evidenceFiles";
import { type BrowserAnswer, invalid, refused } from "./helperCommands";
import { playGodot } from "./playGodot";
import { playScript } from "./playScript";
import { noteTakenPicture } from "./takenPictures";

/**
 * A whole play of a page in one command (docs/task-browser.md, "A whole play
 * in one script"). A helper's script runs inside the playtester's hidden page,
 * with real keys and clicks, checks and pictures, so a play costs one request
 * and seconds. By hand, one command for each look and press, a first version
 * was played eight times at about eight minutes each.
 */
export type BrowserPlayInput = {
  /** The HTML file, or a Godot game's `project.godot`, by its path in `folder`. */
  page: string;
  /** Scripts by their paths, one after another; the page opens again between two. */
  scripts: string[];
  /** The folder the command's shell was in, as the channel knows it. */
  folder?: string;
  /** Plays only what changed: short, and allowed after the whole plays are used. */
  part?: boolean;
  /** How many steps of the game's clock each frame plays. */
  speed?: number;
  size?: { width: number; height: number };
  /** The Godot program; without it, the one on the search path. */
  engine?: string;
};

/** Inside the command's own minute, with room to open and to answer. */
export const WHOLE_MAX_SECONDS = 45;
export const PART_MAX_SECONDS = 12;
/** Whole plays in a turn, once the last was clean. */
const WHOLE_PLAYS_MAX = 2;
/** Presses and clicks by hand in a turn on a page that one script could play. */
const HAND_STEPS_MAX = 60;
export const PHOTOS_MAX = 9;
const SPEED_MAX = 10;
const OPENS_WITHIN_MS = 10_000;
const TELL = "heygmPlayTell";

// i18n-exempt: a command's refusals, read in the helper's shell
const WORDS = {
  noPage:
    "play needs an HTML file of your working copy, such as index.html, or a Godot 4 game's project.godot.",
  noFile: (page: string) => `There is no file ${page} in your working copy.`,
  noScript: (script: string) =>
    `There is no script ${script} in your working copy or your temp folder.`,
  enough: `You played it whole ${WHOLE_PLAYS_MAX} times this turn and the last play was clean, so a third tells you nothing new. That play's pictures still stand. After a small fix, or for one missing picture, play only that with --part: a script of at most ${PART_MAX_SECONDS} seconds that goes straight to it.`,
  byHand: `You pressed and clicked ${HAND_STEPS_MAX} times by hand this turn. Put the rest in one script and run it with play index.html --script <file.js>: it presses, checks and photographs in one command. Reading the page stays open.`,
  noOpen: "The page did not open.",
  ended: "The page crashed.",
  tooLong: (seconds: number) =>
    `Stopped after ${seconds} seconds. Play the game's clock faster with --speed, up to ${SPEED_MAX}, or go straight to what you test by setting the game's own values.`,
};

// i18n-exempt: a command refusal read in the helper's shell
export const NO_PLAY_WORDS =
  "This computer cannot play a page from a script: use open, press, click and screenshot.";

/**
 * What one task's helper played in this turn. A turn that begins starts anew:
 * the person's next wish is new work with plays of its own.
 */
export class TurnPlays {
  private readonly tasks = new Map<
    string,
    { whole: number; clean: boolean; byHand: number; ownPage: boolean }
  >();

  private of(taskId: string) {
    let plays = this.tasks.get(taskId);
    if (!plays) {
      plays = { whole: 0, clean: false, byHand: 0, ownPage: false };
      this.tasks.set(taskId, plays);
    }
    return plays;
  }

  /** A turn began: its counts start at nothing, while the open page stays what it is. */
  began(taskId: string): void {
    const plays = this.tasks.get(taskId);
    if (plays) Object.assign(plays, { whole: 0, clean: false, byHand: 0 });
  }

  forget(taskId: string): void {
    this.tasks.delete(taskId);
  }

  /** The browser opened a file of the working copy, or some other page. */
  opened(taskId: string, ownPage: boolean): void {
    this.of(taskId).ownPage = ownPage;
  }

  /** Counts a press or click by hand; the words of its refusal once one script should play. */
  handStep(taskId: string): string | undefined {
    const plays = this.of(taskId);
    if (!plays.ownPage) return undefined;
    plays.byHand += 1;
    return plays.byHand > HAND_STEPS_MAX ? WORDS.byHand : undefined;
  }

  async play(
    taskId: string,
    input: BrowserPlayInput,
    places: ComparePlaces,
  ): Promise<BrowserAnswer> {
    const plays = this.of(taskId);
    if (!input.part && plays.whole >= WHOLE_PLAYS_MAX && plays.clean) return refused(WORDS.enough);
    const { answer, clean } = await (/(^|[\\/])project\.godot$/.test(input.page)
      ? playGodot(input, places)
      : playPage(input, places));
    // A refusal before the page opened played nothing.
    if (clean !== undefined && !input.part) {
      plays.whole += 1;
      plays.clean = clean;
    }
    return answer;
  }
}

/** `clean` is absent when nothing was played. */
export async function playPage(
  input: BrowserPlayInput,
  { pages, evidenceDir, workingCopy, tempDir }: ComparePlaces,
): Promise<{ answer: BrowserAnswer; clean?: boolean }> {
  const cwd = input.folder ?? workingCopy;
  const page = inside(workingCopy, resolve(cwd, input.page));
  if (!page || !/\.html?$/i.test(page)) return { answer: invalid(WORDS.noPage) };
  if (!(await stat(join(workingCopy, page)).catch(() => undefined))?.isFile())
    return { answer: invalid(WORDS.noFile(page)) };
  const found = await playScripts(input, { workingCopy, tempDir });
  if ("missing" in found) return { answer: found.missing };
  const scripts = await Promise.all(found.files.map((file) => readFile(file, "utf8")));

  const limit = input.part ? PART_MAX_SECONDS : WHOLE_MAX_SECONDS;
  const checks: { name: string; passed: boolean; saw?: string }[] = [];
  const photos: { path: string; picture: Picture }[] = [];
  let game: RunningWebGame | undefined;
  let finish: (failed?: string) => void = () => {};
  const press = pressesOf(() => game);
  const act = async (told: Told): Promise<void> => {
    if (told.op === "check") {
      checks.push({
        name: told.name,
        passed: told.passed,
        ...(told.saw ? { saw: told.saw } : {}),
      });
      return;
    }
    if (told.op !== "photo") return press(told);
    if (!game) return;
    // i18n-exempt: thrown into the helper's own script
    if (photos.length >= PHOTOS_MAX) throw new Error(`One play takes ${PHOTOS_MAX} photos.`);
    photos.push(await savePhoto(evidenceDir, told.name, await game.picture()));
  };
  const heard = (words: string) => {
    const told = JSON.parse(words) as Told | { op: "end"; failed?: string };
    if (told.op === "end") return finish(told.failed);
    act(told)
      .then(
        () => null,
        (error: unknown) => (error instanceof Error ? error.message : String(error)),
      )
      .then((failed) => game?.evaluate(`heygmPlayAnswer(${told.id},${JSON.stringify(failed)})`))
      // The page closed first: its play is over, and nobody waits for this answer.
      .catch(() => {});
  };

  const started = now();
  const plan = playtestPlanSchema.parse({
    name: "play",
    target: "web",
    start: { folder: ".", page: page.split(sep).join("/") },
    seed: 1,
    ...(input.size ? { screen: input.size } : {}),
    steps: [{ picture: "now" }],
  });
  game = await webGames(pages, {
    before: playScript(TELL, Math.min(SPEED_MAX, input.speed ?? 1)),
    tells: { name: TELL, heard },
  })({ plan, gameDir: workingCopy, signal: new AbortController().signal });
  const open = game;
  let failed: string | undefined;
  let ends: number | undefined;
  try {
    for (const [index, script] of scripts.entries()) {
      if (index > 0) await open.reload();
      failed = await opens(open);
      if (failed) break;
      // Opening the page the first time is the computer's time, not the play's.
      ends ??= now() + limit * 1000;
      let over = false;
      const ended = new Promise<string | undefined>((done) => {
        finish = (words) => {
          over = true;
          done(words);
        };
      });
      // The script is a function's body, so its last line may be a comment.
      await open.evaluate(
        `void (async (play) => {${script}\n})(heygmPlay).then(() => ${TELL}('{"op":"end"}'), (e) => ${TELL}(JSON.stringify({ op: "end", failed: String((e && e.stack) || e).slice(0, 600) })))`,
      );
      while (!over && !open.ended() && now() < ends) await Promise.race([ended, pause(200)]);
      failed = over ? await ended : open.ended() ? WORDS.ended : WORDS.tooLong(limit);
      if (failed) break;
    }
  } catch (error) {
    failed = error instanceof Error ? error.message : String(error);
  } finally {
    await open.stop();
  }
  return playAnswer(evidenceDir, {
    what: page.split(sep).join("/"),
    seconds: (now() - started) / 1000,
    failed,
    checks,
    photos,
    errors: open.log().filter((line) => /^(ERROR: |Uncaught error)/.test(line)),
    outside: open.outside?.() ?? [],
  });
}

export type Played = {
  what: string;
  seconds: number;
  failed?: string;
  checks: { name: string; passed: boolean; saw?: string }[];
  photos: { path: string; picture: Picture }[];
  errors: string[];
  outside: readonly string[];
};

/** Saves one photo of a play as the browser's own picture. */
export async function savePhoto(evidenceDir: string, name: string, picture: Picture) {
  await mkdir(evidenceDir, { recursive: true });
  const png = encodePng(picture);
  const path = await writePicture(evidenceDir, captureFileName(name) ?? "play.png", png);
  await noteTakenPicture(evidenceDir, png);
  return { path: path.split(sep).join("/"), picture };
}

/** What a play tells its helper, whatever played it. */
export async function playAnswer(
  evidenceDir: string,
  { what, seconds, failed, checks, photos, errors, outside }: Played,
): Promise<{ answer: BrowserAnswer; clean: boolean }> {
  const wrong = checks.filter(({ passed }) => !passed);
  const clean = !failed && wrong.length === 0 && errors.length === 0;
  const sheet =
    photos.length > 1
      ? await writePicture(
          evidenceDir,
          "play-sheet.png",
          encodePng(sheetOf(photos.map(({ picture }) => picture))),
        )
      : undefined;
  // i18n-exempt: served to a helper, never shown to a person
  const text = [
    `${clean ? "Clean" : "Not clean"}: played ${what} in ${seconds.toFixed(1)} seconds, ${checks.length - wrong.length} of ${checks.length} checks passed.`,
    ...(failed ? [`The script stopped: ${failed}`] : []),
    ...checks.map(
      ({ name, passed, saw }) =>
        `${passed ? "ok" : "FAILED"}: ${name}${saw ? ` (saw ${saw})` : ""}`,
    ),
    ...(errors.length > 0 ? [`The game logged: ${errors.slice(0, 5).join(" | ")}`] : []),
    ...(outside.length > 0
      ? [`It asked for ${outside.join(", ")}, which this hidden page never reaches.`]
      : []),
    ...photos.map(({ path }) => `Photo: ${path}`),
    ...(sheet
      ? [`Look at one file, all photos in order, row by row: ${sheet.split(sep).join("/")}`]
      : []),
  ].join("\n");
  return { answer: { text, plain: true }, clean };
}

/** The scripts of a play, which are the helper's own files. */
export async function playScripts(
  input: BrowserPlayInput,
  { workingCopy, tempDir }: Pick<ComparePlaces, "workingCopy" | "tempDir">,
): Promise<{ files: string[] } | { missing: BrowserAnswer }> {
  const files: string[] = [];
  for (const script of input.scripts) {
    const at = resolve(input.folder ?? workingCopy, script);
    const own = inside(workingCopy, at) || inside(tempDir, at);
    if (!own || !(await stat(at).catch(() => undefined))?.isFile())
      return { missing: invalid(WORDS.noScript(script)) };
    files.push(at);
  }
  return { files };
}

/** The path inside a folder, or undefined when it leads out. */
export function inside(folder: string, path: string): string | undefined {
  const within = relative(folder, path);
  return within && !isAbsolute(within) && within.split(sep)[0] !== ".." ? within : undefined;
}

async function opens(game: RunningWebGame): Promise<string | undefined> {
  const until = now() + OPENS_WITHIN_MS;
  while (now() < until) {
    if (game.ended()) return WORDS.ended;
    if (
      (await game.ready()) &&
      (await game.evaluate("document.readyState").catch(() => "")) === "complete"
    )
      return undefined;
    await pause(50);
  }
  return WORDS.noOpen;
}

type Told = { id: number } & (
  | { op: "key"; key: string; down: boolean }
  | { op: "pointer"; x: number; y: number; down: boolean }
  | { op: "check"; name: string; passed: boolean; saw?: string }
  | { op: "photo"; name: string }
);

/** Real keys and a real pointer, as a person's: the game cannot tell them apart. */
function pressesOf(game: () => RunningWebGame | undefined) {
  return async (told: Extract<Told, { op: "key" | "pointer" }>): Promise<void> => {
    if (told.op === "pointer") return game()?.press(told, told.down);
    const named =
      told.key === " " ? "Space" : told.key.length === 1 ? told.key.toLowerCase() : told.key;
    const key = playtestKeySchema.safeParse(named);
    // i18n-exempt: thrown into the helper's own script
    if (!key.success) throw new Error(`play.key knows no key ${told.key}`);
    await game()?.key(key.data as PlaytestKey, told.down);
  };
}

const SHEET_WIDTH = 900;
const GAP = 6;

/** Every photo in one picture, two or three beside each other. */
export function sheetOf(pictures: readonly Picture[]): Picture {
  const columns = pictures.length > 4 ? 3 : 2;
  const [first] = pictures;
  const width = Math.floor((SHEET_WIDTH - GAP * (columns - 1)) / columns);
  const height = first ? Math.round((width * first.height) / first.width) : 1;
  const rows = Math.ceil(pictures.length / columns);
  const size = {
    width: width * columns + GAP * (columns - 1),
    height: height * rows + GAP * (rows - 1),
  };
  const out: Picture = { ...size, rgb: Buffer.alloc(size.width * size.height * 3, 128) };
  for (const [n, picture] of pictures.entries())
    drawPicture(
      out,
      {
        x: (n % columns) * (width + GAP),
        y: Math.floor(n / columns) * (height + GAP),
        width,
        height,
      },
      picture,
      { x: 0, y: 0, width: picture.width, height: picture.height },
    );
  return out;
}
