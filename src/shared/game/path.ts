import { z } from "zod";
import { type AnswerId, type PathAnswers, pathAnswersSchema } from "./answers";

/**
 * The path from a first idea to a finished game (docs/game-path.md): twelve
 * steps, kept in the game's own folder. The first four have questions here;
 * the later ones are named so the map can show the whole way.
 */
export const PATH_STEPS = [
  "start",
  "idea",
  "look",
  "engine",
  "demo-plan",
  "first-playable",
  "demo",
  "player-test",
  "full-plan",
  "build",
  "finish",
  "release",
] as const;
export type PathStepId = (typeof PATH_STEPS)[number];
export const OPEN_STEPS = ["start", "idea", "look", "engine"] as const;
export type OpenStepId = (typeof OPEN_STEPS)[number];
export const isOpenStep = (step: PathStepId): step is OpenStepId =>
  (OPEN_STEPS as readonly string[]).includes(step);

export const stepStateSchema = z.enum([
  "not-started",
  "active",
  "passed",
  "skipped",
  "needs-a-look",
]);
export type StepState = z.infer<typeof stepStateSchema>;

const stepIdSchema = z.enum(PATH_STEPS);
const stepRecordSchema = z.strictObject({
  state: stepStateSchema,
  /** When it was finished or skipped. */
  at: z.string().max(40).optional(),
});

export const gamePictureSchema = z.strictObject({
  /** Its name in `game/art/`. */
  file: z.string().min(1).max(200),
  /** Whether the person said it is their own work; a picture that is not is a reference only. */
  mine: z.boolean(),
  at: z.string().max(40),
});
export type GamePicture = z.infer<typeof gamePictureSchema>;
export const GAME_PICTURES_MAX = 40;

export const JOURNEY_VERSION = 1;
export const GAME_NAME_MAX = 80;
export const gameNameSchema = z.string().trim().min(1).max(GAME_NAME_MAX);

/** `game/journey.json`. The first mate's computer alone writes it. */
export const journeySchema = z.strictObject({
  version: z.literal(JOURNEY_VERSION),
  name: gameNameSchema,
  startedAt: z.string().max(40),
  /** The step the person is on. */
  step: stepIdSchema,
  steps: z.partialRecord(stepIdSchema, stepRecordSchema),
  answers: pathAnswersSchema,
  pictures: z.array(gamePictureSchema).max(GAME_PICTURES_MAX),
  /** Each page as last written, by digest: a page changed by hand since is left alone. */
  pages: z.record(z.string().max(40), z.string().max(80)),
});
export type Journey = z.infer<typeof journeySchema>;

/** A game as a window reads it. */
export const gameViewSchema = z.object({
  repoId: z.string(),
  /** Where its files are, on the first mate's computer. */
  folder: z.string(),
  journey: journeySchema,
  /** Pages the person changed by hand, which the app no longer writes. */
  ownPages: z.array(z.string()),
  /** The last change to the game's files is in its history; false for a folder the person brought. */
  kept: z.boolean(),
});
export type GameView = z.infer<typeof gameViewSchema>;

/** A game in the list, or a folder whose path file could not be read. */
export const gameListingSchema = z.object({
  repoId: z.string(),
  name: z.string(),
  step: stepIdSchema.nullable(),
  /** The listed engine it uses, for "you have used it before". */
  engine: z.string().nullable(),
  /** Why its path cannot be opened here. */
  problem: z.enum(["unreadable", "newer"]).nullable(),
});
export type GameListing = z.infer<typeof gameListingSchema>;

/** Answers to set, and answers to take away. */
export const pathChangeSchema = z.strictObject({
  set: pathAnswersSchema.optional(),
  clear: z
    .array(z.enum(Object.keys(pathAnswersSchema.shape) as [AnswerId, ...AnswerId[]]))
    .optional(),
  name: gameNameSchema.optional(),
  /** Ends a step, or opens one. */
  step: z
    .strictObject({ id: stepIdSchema, to: z.enum(["active", "passed", "skipped"]) })
    .optional(),
  /** The window left the path: what is written so far goes into the game's history. */
  leave: z.literal(true).optional(),
});
export type PathChange = z.infer<typeof pathChangeSchema>;

export const engineHereSchema = z.object({
  /**
   * `found`: its program is on this computer. `browser`: it runs in a web
   * browser or comes with the project. `missing`: not in the places it is
   * usually put, which does not prove it is absent. `unknown`: the app does
   * not know where to look.
   */
  state: z.enum(["found", "browser", "missing", "unknown"]),
  where: z.string().optional(),
});
export type EngineHere = z.infer<typeof engineHereSchema>;

// Questions

export type QuestionId = Exclude<AnswerId, "way"> | "pictures";

const threeD = (answers: PathAnswers) =>
  answers.genre === "small3d" || answers.genre === "action3d" || answers.genre === "strategy3d";
const flat = (answers: PathAnswers) =>
  answers.genre === "action2d" ||
  answers.genre === "roguelike_survival2d" ||
  answers.genre === "puzzle_strategy2d" ||
  answers.genre === "rpg2d";

/** The questions of a step in order, without the ones the answers already settle. */
export function questionsOf(step: OpenStepId, answers: PathAnswers): QuestionId[] {
  switch (step) {
    case "start":
      return ["levels", "purpose", "hours", "platforms", "gameLanguages"];
    case "idea":
      return ["pitch", "genre", "feelings", "features", "retry", "size"];
    case "look":
      return [
        "pictures",
        // A flat kind of game has already said it.
        ...(flat(answers) ? [] : (["look"] as const)),
        "style",
        "palette",
        "artist",
      ];
    case "engine":
      return [
        "work",
        "language",
        "engine",
        ...(answers.engine && answers.engine.kind !== "none" ? (["engineReady"] as const) : []),
      ];
  }
}

/** The looks a kind of game can have. */
export function looksFor(answers: PathAnswers): readonly ("2d" | "3d" | "realistic3d")[] {
  if (flat(answers)) return ["2d"];
  return threeD(answers) ? ["3d", "realistic3d"] : ["2d", "3d", "realistic3d"];
}

export function stylesFor(answers: PathAnswers) {
  if (answers.look === "realistic3d") return ["realistic", "toon", "lowpoly", "clay"] as const;
  return answers.look === "3d"
    ? (["lowpoly", "toon", "clay", "realistic"] as const)
    : (["shapes", "pixel", "drawn", "paper"] as const);
}

export function isAnswered(question: QuestionId, journey: Pick<Journey, "answers" | "pictures">) {
  if (question === "pictures") return journey.pictures.length > 0;
  return journey.answers[question] !== undefined;
}

/** The answers with everything they settle filled in, and what they rule out taken away. */
export function settleAnswers(answers: PathAnswers): PathAnswers {
  const next: PathAnswers = { ...answers };
  const looks = looksFor(next);
  if (looks.length === 1) next.look = looks[0];
  else if (next.look && !looks.includes(next.look)) delete next.look;
  if (next.style && !(stylesFor(next) as readonly string[]).includes(next.style)) delete next.style;
  return next;
}

/** Which later steps rest on an answer, so changing it asks for another look at them. */
const RESTS_ON: Partial<Record<AnswerId, readonly PathStepId[]>> = {
  platforms: ["engine"],
  genre: ["look", "engine"],
  features: ["engine"],
  look: ["engine"],
  style: ["engine"],
};

export function applyChange(journey: Journey, change: PathChange, now: string): Journey {
  const before = journey.answers;
  const merged: PathAnswers = { ...before, ...change.set };
  for (const id of change.clear ?? []) delete merged[id];
  if (
    change.set?.engine &&
    change.set.engineReady === undefined &&
    JSON.stringify(change.set.engine) !== JSON.stringify(before.engine)
  )
    delete merged.engineReady;
  const answers = settleAnswers(merged);
  const steps = { ...journey.steps };
  for (const [id, later] of Object.entries(RESTS_ON) as [AnswerId, readonly PathStepId[]][]) {
    if (JSON.stringify(before[id]) === JSON.stringify(answers[id])) continue;
    for (const step of later)
      if (steps[step]?.state === "passed") steps[step] = { ...steps[step], state: "needs-a-look" };
  }
  let step = journey.step;
  if (change.step) {
    const { id, to } = change.step;
    if (to === "active") {
      step = id;
      const state = steps[id]?.state ?? "not-started";
      // Opening a finished step to read it does not undo it.
      if (state === "not-started" || state === "skipped") steps[id] = { state: "active" };
    } else {
      steps[id] = { state: to, at: now };
      const next = PATH_STEPS[PATH_STEPS.indexOf(id) + 1];
      if (next) {
        step = next;
        if (!steps[next]) steps[next] = { state: "active" };
      }
    }
  }
  return { ...journey, ...(change.name ? { name: change.name } : {}), step, steps, answers };
}

export const stateOf = (journey: Pick<Journey, "steps">, step: PathStepId): StepState =>
  journey.steps[step]?.state ?? "not-started";

// Checks

/** `missing`: not there yet. `untested`: nobody has tried it, so the app never says it passed. */
export type StepCheck = { id: StepCheckId; result: "passed" | "missing" | "untested" };
export type StepCheckId =
  | "helpLevel"
  | "platforms"
  | "pitch"
  | "kind"
  | "explained"
  | "style"
  | "pictureOwners"
  | "engineChosen"
  | "engineReady"
  | "engineRuns";

export function stepChecks(step: OpenStepId, journey: Pick<Journey, "answers" | "pictures">) {
  const { answers } = journey;
  const has = (id: StepCheckId, yes: boolean): StepCheck => ({
    id,
    result: yes ? "passed" : "missing",
  });
  const untested = (id: StepCheckId): StepCheck => ({ id, result: "untested" });
  switch (step) {
    case "start":
      return [
        has("helpLevel", answers.levels !== undefined),
        has("platforms", (answers.platforms?.length ?? 0) > 0),
      ];
    case "idea":
      return [
        has("pitch", answers.pitch !== undefined),
        has("kind", answers.genre !== undefined && answers.genre !== "not_sure"),
        untested("explained"),
      ];
    case "look":
      return [
        has("style", answers.style !== undefined),
        ...(journey.pictures.length ? [has("pictureOwners", true)] : []),
      ];
    case "engine":
      return [
        has("engineChosen", answers.engine !== undefined),
        ...(answers.engine && answers.engine.kind !== "none"
          ? [has("engineReady", answers.engineReady === true)]
          : []),
        untested("engineRuns"),
      ];
  }
}

export function newJourney(name: string, way: PathAnswers["way"], now: string): Journey {
  return {
    version: JOURNEY_VERSION,
    name,
    startedAt: now,
    step: "start",
    steps: { start: { state: "active" } },
    answers: way ? { way } : {},
    pictures: [],
    pages: {},
  };
}

/** A folder name for a game: letters and digits any system and engine take. */
export function gameFolderName(name: string, taken: readonly string[]): string {
  const base =
    name
      .normalize("NFKD")
      .replace(/[^\w\s-]/g, "")
      .trim()
      .toLowerCase()
      .replace(/[\s_-]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 40) || "my-game";
  const used = new Set(taken.map((other) => other.toLowerCase()));
  if (!used.has(base)) return base;
  for (let n = 2; ; n++) if (!used.has(`${base}-${n}`)) return `${base}-${n}`;
}
