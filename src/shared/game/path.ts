import { z } from "zod";
import { IMAGE_TYPES } from "../attachments";
import {
  type AnswerId,
  GAME_WAYS,
  type PathAnswers,
  pathAnswersSchema,
  pickedAgainSchema,
  SAFE,
} from "./answers";
import { keepBuildingViewSchema } from "./keepBuilding";
import {
  isOwnAnswer,
  type OwnAnswerId,
  ownAnswersSchema,
  ownChangeSchema,
  takesPlace,
} from "./ownAnswers";
import { playerNoteViewSchema, playersChangeSchema } from "./players";
import { roundCardSchema } from "./rounds";
import {
  changeStoreSteps,
  nextRelease,
  storeStepChangeSchema,
  storeStepsSchema,
} from "./storeGuides";

/**
 * The path from a first idea to a released game and after (docs/game-path.md):
 * eight big steps, kept in the game's own folder. Build and Demo are a loop:
 * each round builds one finished part and shows it. The last one, the time
 * after release, has no questions: it never ends, so it offers work instead.
 */
export const PATH_STEPS = [
  "idea",
  "prototype",
  "plan",
  "build",
  "demo",
  "polish",
  "release",
  "live",
] as const;
export type PathStepId = (typeof PATH_STEPS)[number];
/** The steps with questions. */
export const OPEN_STEPS = [
  "idea",
  "prototype",
  "plan",
  "build",
  "demo",
  "polish",
  "release",
] as const;
export type OpenStepId = (typeof OPEN_STEPS)[number];
export const isOpenStep = (step: PathStepId): step is OpenStepId =>
  (OPEN_STEPS as readonly string[]).includes(step);

export const stepStateSchema = z.enum([
  "not-started",
  "active",
  "passed",
  "skipped",
  "needs-a-look",
  /** Done before HeyGM, or tried away from it: the person says so, and the app has not seen it. */
  "said",
]);
export type StepState = z.infer<typeof stepStateSchema>;

const stepIdSchema = z.enum(PATH_STEPS);
const stepRecordSchema = z.strictObject({
  state: stepStateSchema,
  /** When it was finished or skipped. */
  at: z.string().max(40).optional(),
});

/** That a step's game was played: opened from here, or somewhere else as the person says. */
const playedSchema = z.strictObject({
  how: z.enum(["here", "elsewhere"]),
  at: z.string().max(40),
});

export const gamePictureSchema = z.strictObject({
  /** Its name in `game/art/`. Any kind of file: a picture, a sound, a page of notes. */
  file: z.string().min(1).max(200),
  /** Whether the person said it is their own work; a picture that is not is a reference only. */
  mine: z.boolean(),
  at: z.string().max(40),
});
export type GamePicture = z.infer<typeof gamePictureSchema>;
export const GAME_PICTURES_MAX = 40;
/** The largest file a game takes; `gameFilesTooBig` and `gamePictureTooLarge` say it. */
export const GAME_FILE_MAX_BYTES = 50 * 1024 * 1024;
/** A pasted file that is in no folder, such as a screenshot. */
export const pastedFileSchema = z.strictObject({
  name: z.string().min(1).max(255),
  data: z.base64().max(Math.ceil(GAME_FILE_MAX_BYTES / 3) * 4),
});
export type PastedFile = z.infer<typeof pastedFileSchema>;

/**
 * Version 1 had no rounds, and Demo came before Plan. Version 2 never knew
 * whether anyone had played. Version 3 kept no steps done in the stores.
 * Their steps and answers mean the same.
 */
export const JOURNEY_VERSION = 4;
export const GAME_NAME_MAX = 80;
/** The longest name the app gives a game itself. */
export const GAME_GIVEN_NAME_MAX = 40;
export const gameNameSchema = z.string().trim().min(1).max(GAME_NAME_MAX);

/** `game/journey.json`. The GM's computer alone writes it. */
export const journeySchema = z.strictObject({
  version: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(JOURNEY_VERSION)]),
  name: gameNameSchema,
  startedAt: z.string().max(40),
  /** The step the person is on. */
  step: stepIdSchema,
  steps: z.partialRecord(stepIdSchema, stepRecordSchema),
  /** How many times the person has gone round Build and Demo, this one included. */
  round: z.number().int().min(1).default(1),
  answers: pathAnswersSchema,
  /** Answers in the person's own words, in place of a listed one or beside it. */
  own: ownAnswersSchema.default({}),
  /** The steps whose game was played, in this round. */
  played: z.partialRecord(stepIdSchema, playedSchema).default({}),
  /** The steps the person says they did in each store. */
  storeSteps: storeStepsSchema.default({}),
  pictures: z.array(gamePictureSchema).max(GAME_PICTURES_MAX),
  /** Each page as last written, by digest: a page changed by hand since is left alone. */
  pages: z.record(z.string().max(40), z.string().max(80)),
});
export type Journey = z.infer<typeof journeySchema>;

/** A saved path at this version, or null for a file that is not one. */
export function readJourney(raw: unknown): Journey | null {
  const parsed = journeySchema.safeParse(raw);
  return parsed.success ? { ...parsed.data, version: JOURNEY_VERSION } : null;
}

/** A game as a window reads it. */
export const gameViewSchema = z.object({
  repoId: z.string(),
  /** Where its files are, on the GM's computer. */
  folder: z.string(),
  journey: journeySchema,
  /** Pages the person changed by hand, which the app no longer writes. */
  ownPages: z.array(z.string()),
  /** The last change to the game's files is in its history; false for a folder the person brought. */
  kept: z.boolean(),
  /** There is something to play now; an older home sends none. */
  playable: z.boolean().optional(),
  /** What players said, null when that file cannot be read; an older home sends none. */
  players: z.array(playerNoteViewSchema).nullable().optional(),
  /** Whether the plan's parts follow each other, and why they wait now; an older home sends none. */
  keepBuilding: keepBuildingViewSchema.optional(),
  /** How the last round went, until the person answers its card (docs/game-path.md, "How a round went"). */
  roundDone: roundCardSchema.optional(),
});
export type GameView = z.infer<typeof gameViewSchema>;

/** A game in the list, or a folder whose path file could not be read. */
export const gameListingSchema = z.object({
  repoId: z.string(),
  name: z.string(),
  step: stepIdSchema.nullable(),
  /** The listed engine it uses, for "you have used it before". */
  engine: z.string().nullable(),
  /** What the next game may suggest again (`pastChoices.ts`); an older home sends none. */
  past: z.object({ startedAt: z.string(), picks: pickedAgainSchema }).optional(),
  /** There is something to play now; an older home sends none. */
  playable: z.boolean().optional(),
  /** Why its path cannot be opened here. */
  problem: z.enum(["unreadable", "newer"]).nullable(),
});
export type GameListing = z.infer<typeof gameListingSchema>;

/** What a folder says about the game in it, read before anything is added or written. */
export const foundGameSchema = z.object({
  name: z.string(),
  /** The listed engine its files belong to; null when they say none. */
  engine: z.string().nullable(),
});
export type FoundGame = z.infer<typeof foundGameSchema>;

/** What a folder of the person's own art holds, as one message to the GM carries it. */
export const artFolderSchema = z.object({
  names: z.array(z.string()),
  /** Files there that `names` leaves out. */
  more: z.number().int().nonnegative(),
  pictures: z.array(z.object({ name: z.string(), type: z.enum(IMAGE_TYPES), data: z.string() })),
});
export type ArtFolder = z.infer<typeof artFolderSchema>;

/** Answers to set, and answers to take away. */
export const pathChangeSchema = z.strictObject({
  set: pathAnswersSchema.optional(),
  clear: z
    .array(z.enum(Object.keys(pathAnswersSchema.shape) as [AnswerId, ...AnswerId[]]))
    .optional(),
  own: ownChangeSchema.optional(),
  name: gameNameSchema.optional(),
  /** Ends a step, or opens one. */
  step: z
    .strictObject({ id: stepIdSchema, to: z.enum(["active", "passed", "skipped"]) })
    .optional(),
  /** The step's game was played; `null` when it changes, so it is played again. */
  played: z.strictObject({ step: stepIdSchema, how: playedSchema.shape.how.nullable() }).optional(),
  /** Ticks a step in a store, or takes the tick away. */
  storeStep: storeStepChangeSchema.optional(),
  /** Takes a file out of the game, by its name in `game/art/`. */
  removePicture: z.string().min(1).max(200).optional(),
  /** What players said, and what the person decides about one of their notes. */
  players: playersChangeSchema.optional(),
  /** After a demo or a release: back to Build for the next part. */
  again: z.literal(true).optional(),
  /** The plan's parts follow each other, or wait for the person (`src/core/game/keepBuilding.ts`). */
  keepBuilding: z.boolean().optional(),
  /** The window left the path: what is written so far goes into the game's history. */
  leave: z.literal(true).optional(),
});
export type PathChange = z.infer<typeof pathChangeSchema>;

// Questions

export type QuestionId = Exclude<AnswerId, "way" | "demoNotes"> | "pictures";

const threeD = (answers: PathAnswers) =>
  answers.genre === "small3d" || answers.genre === "action3d" || answers.genre === "strategy3d";
const flat = (answers: PathAnswers) =>
  answers.genre === "action2d" ||
  answers.genre === "roguelike_survival2d" ||
  answers.genre === "puzzle_strategy2d" ||
  answers.genre === "rpg2d";

/** A game that lives on its characters and scenes, which belong on the Story screen. */
export const tellsStory = (answers: PathAnswers): boolean =>
  answers.genre === "story" ||
  answers.genre === "rpg2d" ||
  answers.features?.includes("story_choices") === true;

/** The smaller steps inside a big one, each a few questions about one thing. */
export type PathPartId =
  | "you"
  | "idea"
  | "mood"
  | "size"
  | "engine"
  | "rough"
  | "look"
  | "plan"
  | "build"
  | "demo"
  | "polish"
  | "release";
type PathPart = { id: PathPartId; questions: readonly QuestionId[] };

/** A step's parts in order, without the questions the answers already settle. */
export function partsOf(step: OpenStepId, answers: PathAnswers): PathPart[] {
  switch (step) {
    case "idea": {
      const mood: PathPart = { id: "mood", questions: ["pictures"] };
      const idea: PathPart = {
        id: "idea",
        questions: [
          "pitch",
          "genre",
          // A flat kind of game has already said it. The engine depends on it, so it is asked here.
          ...(flat(answers) ? [] : (["look"] as const)),
          "feelings",
          "features",
          "retry",
          "promises",
        ],
      };
      return [
        { id: "you", questions: ["levels", "purpose", "hours", "platforms", "gameLanguages"] },
        // Someone who starts from a picture shows it first.
        ...(answers.way === "picture" ? [mood, idea] : [idea, mood]),
        { id: "size", questions: ["size", "weakest", "busiest"] },
      ];
    }
    case "prototype":
      return [
        {
          id: "engine",
          questions: [
            "work",
            "language",
            "engine",
            ...(answers.engine && answers.engine.kind !== "none" ? (["engineReady"] as const) : []),
          ],
        },
        { id: "rough", questions: ["roughGame"] },
      ];
    case "plan":
      return [
        // Asked again with its answer: a rough game shows better how much work the whole one is.
        { id: "size", questions: ["size"] },
        { id: "look", questions: ["style", "palette", "artist"] },
        { id: "plan", questions: ["gamePlan"] },
      ];
    case "build":
      return [{ id: "build", questions: ["gamePart"] }];
    case "demo":
      return [{ id: "demo", questions: ["demoGame"] }];
    case "polish":
      // What helps more people comes first, so the polishing builds it.
      return [{ id: "polish", questions: ["comfort", "wholeGame"] }];
    case "release":
      return [{ id: "release", questions: ["stores", "safe", "released"] }];
  }
}

/** The questions of a step in order. */
export const questionsOf = (step: OpenStepId, answers: PathAnswers): QuestionId[] =>
  partsOf(step, answers).flatMap((part) => part.questions);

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

/** The steps whose question only someone who played can answer. */
export const PLAYED_STEPS = ["prototype", "build", "polish"] as const;
export const isPlayedStep = (step: PathStepId): boolean =>
  (PLAYED_STEPS as readonly string[]).includes(step);

export function isAnswered(
  question: QuestionId,
  journey: Pick<Journey, "answers" | "pictures" | "own">,
) {
  if (question === "pictures") return journey.pictures.length > 0;
  if (isOwnAnswer(question) && journey.own[question] !== undefined) return true;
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
  platforms: ["prototype"],
  genre: ["prototype", "plan"],
  features: ["prototype"],
  look: ["prototype", "plan"],
};

export function applyChange(journey: Journey, change: PathChange, now: string): Journey {
  const before = journey.answers;
  const merged: PathAnswers = { ...before, ...change.set };
  for (const id of change.clear ?? []) delete merged[id];
  const own = { ...journey.own };
  // One question, one answer: a listed one picked now ends the words, and words end the listed one.
  for (const id of Object.keys(change.set ?? {}))
    if (isOwnAnswer(id) && takesPlace(id)) delete own[id];
  for (const [id, words] of Object.entries(change.own ?? {}) as [OwnAnswerId, string | null][]) {
    if (!words) delete own[id];
    else {
      own[id] = words;
      if (takesPlace(id)) delete merged[id];
    }
  }
  if (
    change.set?.engine &&
    change.set.engineReady === undefined &&
    JSON.stringify(change.set.engine) !== JSON.stringify(before.engine)
  )
    delete merged.engineReady;
  const answers = settleAnswers(merged);
  const steps = { ...journey.steps };
  for (const [id, later] of Object.entries(RESTS_ON) as [AnswerId, readonly PathStepId[]][]) {
    const same =
      JSON.stringify(before[id]) === JSON.stringify(answers[id]) &&
      (!isOwnAnswer(id) || journey.own[id] === own[id]);
    if (same) continue;
    for (const step of later)
      if (steps[step]?.state === "passed") steps[step] = { ...steps[step], state: "needs-a-look" };
  }
  let { step, round } = journey;
  const played = { ...journey.played };
  if (change.played?.how) played[change.played.step] = { how: change.played.how, at: now };
  else if (change.played) delete played[change.played.step];
  if (change.step) {
    const { id, to } = change.step;
    if (to === "active") {
      step = id;
      const state = steps[id]?.state ?? "not-started";
      // Opening a finished step to read it does not undo it.
      if (state === "not-started" || state === "skipped") steps[id] = { state: "active" };
    } else {
      // New Game+, the time after release, is a loop: it never ends.
      const state = to === "passed" && played[id]?.how === "elsewhere" ? "said" : to;
      steps[id] = id === "live" ? { state: "active" } : { state, at: now };
      const next = PATH_STEPS[PATH_STEPS.indexOf(id) + 1];
      if (next) {
        step = next;
        if (!steps[next]) steps[next] = { state: "active" };
      }
    }
  }
  let storeSteps = change.storeStep
    ? changeStoreSteps(journey.storeSteps, change.storeStep)
    : journey.storeSteps;
  if (change.again) {
    storeSteps = nextRelease(storeSteps);
    // The next part is not built or shown yet, and what people said may change the plan.
    delete answers.gamePart;
    delete answers.demoGame;
    delete steps.demo;
    for (const id of ["build", "demo", "polish"] as const) delete played[id];
    // The moment the round began, so the page lists this round's work alone.
    steps.build = { state: "active", at: now };
    // A new part of a released game is polished and released again.
    delete answers.wholeGame;
    delete answers.released;
    for (const id of ["plan", "polish", "release"] as const)
      if (steps[id]?.state === "passed") steps[id] = { ...steps[id], state: "needs-a-look" };
    step = "build";
    round += 1;
  }
  return {
    ...journey,
    ...(change.name ? { name: change.name } : {}),
    step,
    steps,
    round,
    answers,
    own,
    played,
    storeSteps,
    pictures: journey.pictures.filter((picture) => picture.file !== change.removePicture),
  };
}

export const stateOf = (journey: Pick<Journey, "steps">, step: PathStepId): StepState =>
  journey.steps[step]?.state ?? "not-started";

/** When the person came to a step: the last time another one was finished, or its own new round began. */
export function stepStart(step: PathStepId, { steps }: Pick<Journey, "steps">): number {
  const ends = Object.entries(steps).flatMap(([id, record]) =>
    record?.at && (id !== step || record.state === "active") ? [Date.parse(record.at)] : [],
  );
  return Math.max(0, ...ends);
}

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
  | "engineRuns"
  | "roughGame"
  | "gamePlan"
  | "gamePart"
  | "demoGame"
  | "comfort"
  | "wholeGame"
  | "stores"
  | (typeof SAFE)[number]
  | "released";

export function stepChecks(
  step: OpenStepId,
  journey: Pick<Journey, "answers" | "pictures" | "played"> & Partial<Pick<Journey, "own">>,
) {
  const { answers, own = {} } = journey;
  const has = (id: StepCheckId, yes: boolean): StepCheck => ({
    id,
    result: yes ? "passed" : "missing",
  });
  const untested = (id: StepCheckId): StepCheck => ({ id, result: "untested" });
  switch (step) {
    case "idea":
      return [
        has("helpLevel", (answers.levels ?? own.levels) !== undefined),
        has("platforms", (answers.platforms?.length ?? 0) > 0 || own.platforms !== undefined),
        has("pitch", answers.pitch !== undefined),
        has("kind", (answers.genre ?? own.genre ?? "not_sure") !== "not_sure"),
        ...(journey.pictures.length ? [has("pictureOwners", true)] : []),
        untested("explained"),
      ];
    case "prototype":
      return [
        has("engineChosen", answers.engine !== undefined),
        ...(answers.engine && answers.engine.kind !== "none"
          ? [has("engineReady", answers.engineReady === true)]
          : []),
        // A game somebody played has started; until then nobody tried it.
        journey.played.prototype ? has("engineRuns", true) : untested("engineRuns"),
        has("roughGame", answers.roughGame === "yes"),
      ];
    case "plan":
      return [
        has("style", (answers.style ?? own.style) !== undefined),
        has("gamePlan", answers.gamePlan === "yes"),
      ];
    case "build":
      return [has("gamePart", answers.gamePart === "yes")];
    case "demo":
      return [has("demoGame", answers.demoGame === "yes")];
    case "polish":
      return [
        has("comfort", (answers.comfort ?? own.comfort) !== undefined),
        has("wholeGame", answers.wholeGame === "yes"),
      ];
    case "release":
      return [
        has("stores", (answers.stores?.length ?? 0) > 0 || own.stores !== undefined),
        ...SAFE.map((id) => has(id, answers.safe?.includes(id) === true)),
        has("released", answers.released === "yes"),
      ];
  }
}

/** What the person already said on the first screen. */
export const gameStartSchema = z.strictObject({
  name: gameNameSchema,
  way: z.enum(GAME_WAYS),
  pitch: pathAnswersSchema.shape.pitch,
  genre: pathAnswersSchema.shape.genre,
  engine: pathAnswersSchema.shape.engine,
  /** A game that is already begun starts at this step: the person has the ones before it. */
  at: stepIdSchema.optional(),
});
export type GameStart = z.infer<typeof gameStartSchema>;

export function newJourney({ name, at = "idea", ...said }: GameStart, now: string): Journey {
  const before = PATH_STEPS.slice(0, PATH_STEPS.indexOf(at));
  return {
    version: JOURNEY_VERSION,
    name,
    startedAt: now,
    step: at,
    steps: {
      ...Object.fromEntries(before.map((id) => [id, { state: "said" as const, at: now }])),
      [at]: { state: "active" },
    },
    round: 1,
    answers: settleAnswers(said),
    own: {},
    played: {},
    storeSteps: {},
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
