import { z } from "zod";
import type { EngineId } from "./engines";
import { engineHereSchema } from "./engines";

/**
 * Game tests (docs/playtest.md): the plan one run follows and the report it
 * leaves. The runner (`src/core/playtest/`) knows no engine: it sees a
 * window or a page, a log and a process, and everything about the game is
 * in the plan.
 */

/** Where a build runs. A computer tests what is made for its own system, web pages, and Android games in its emulator. */
export const PLAYTEST_TARGETS = ["web", "linux", "windows", "android"] as const;
export type PlaytestTarget = (typeof PLAYTEST_TARGETS)[number];

/** "could-not-tell" and "not-tested" never count as a pass. */
export const PLAYTEST_RESULTS = ["passed", "failed", "could-not-tell", "not-tested"] as const;
export type PlaytestResult = (typeof PLAYTEST_RESULTS)[number];
export const playtestResultSchema = z.enum(PLAYTEST_RESULTS);

/** The keys a plan may press, by the names a browser gives them. */
const NAMED_KEYS = [
  "ArrowLeft",
  "ArrowRight",
  "ArrowUp",
  "ArrowDown",
  "Space",
  "Enter",
  "Escape",
  "Tab",
  "Shift",
  "Control",
  "Backspace",
] as const;
export const playtestKeySchema = z.union([z.enum(NAMED_KEYS), z.string().regex(/^[a-z0-9]$/)]);
export type PlaytestKey = z.infer<typeof playtestKeySchema>;

/** A picture's or a check's name: also a file name, so nothing in it can leave the run's folder. */
const nameSchema = z.string().regex(/^[a-z0-9][a-z0-9-]{0,47}$/);

const relativePath = z.string().min(1).max(500);

const startSchema = z.union([
  z.strictObject({
    /** The built page's folder inside the game folder. */
    folder: relativePath,
    page: relativePath.default("index.html"),
  }),
  z.strictObject({
    /** The built program inside the game folder: the finished game, not the editor. */
    program: relativePath,
    /** What the build is, for its fingerprint: the program's own folder when absent. */
    folder: relativePath.optional(),
    args: z.array(z.string().max(2_000)).max(50).default([]),
    env: z.record(z.string().regex(/^[A-Z][A-Z0-9_]{0,63}$/), z.string().max(2_000)).default({}),
  }),
  z.strictObject({
    /** The built APK inside the game folder. */
    apk: relativePath,
    /** The name Android knows the game by. */
    package: z
      .string()
      .max(200)
      .regex(/^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/),
    /** What the build is, for its fingerprint: the APK's own folder when absent. */
    folder: relativePath.optional(),
  }),
]);

const lookShape = {
  color: z.tuple([
    z.number().int().min(0).max(255),
    z.number().int().min(0).max(255),
    z.number().int().min(0).max(255),
  ]),
  /** How far one pixel may be from the color, added over red, green and blue. */
  tolerance: z.number().int().min(0).max(300).default(40),
  /** Look only between these two parts of the picture's height. */
  rows: z.tuple([z.number().min(0).max(1), z.number().min(0).max(1)]).default([0, 1]),
};

const stepSchema = z.strictObject({
  /** Hold this key for the whole step. */
  key: playtestKeySchema.optional(),
  /** Press here for the whole step, as parts of the picture's width and height from its top left. */
  press: z.strictObject({ x: z.number().min(0).max(1), y: z.number().min(0).max(1) }).optional(),
  forMs: z.number().int().min(0).max(60_000).default(0),
  /**
   * Then wait until this color shows, such as the player's own: how a plan
   * says a world has loaded. It is a check of its own, with its own limit,
   * and a loading screen counts neither as play nor as a freeze.
   */
  waitFor: z
    .strictObject({
      id: nameSchema,
      ...lookShape,
      withinMs: z.number().int().min(100).max(600_000).default(60_000),
    })
    .optional(),
  /** Take a picture under this name when the step ends. */
  picture: nameSchema.optional(),
});
export type PlaytestStep = z.infer<typeof stepSchema>;

const between = { id: nameSchema, before: nameSchema, after: nameSchema };
const planCheckSchema = z.discriminatedUnion("kind", [
  /** The middle of everything in one color must move at least this far between two pictures. */
  z.strictObject({
    kind: z.literal("moves"),
    ...between,
    ...lookShape,
    direction: z.enum(["left", "right", "up", "down"]),
    atLeastPx: z.number().int().min(1).max(10_000),
  }),
  /** At least this part of the picture must look different. */
  z.strictObject({
    kind: z.literal("changes"),
    ...between,
    atLeast: z.number().min(0.0001).max(1),
  }),
]);
export type PlaytestPlanCheck = z.infer<typeof planCheckSchema>;

/** Starting points, not rules of nature: a plan may set its own (docs/playtest.md, "The limits"). */
export const playtestLimitsSchema = z.strictObject({
  firstPictureMs: z.number().int().min(100).max(300_000).default(20_000),
  frozenMs: z.number().int().min(200).max(60_000).default(2_000),
  minFps: z.number().min(1).max(500).default(30),
  maxMemoryMb: z.number().min(1).max(1_000_000).default(2_000),
  maxGrowthMbPerSecond: z.number().min(0.01).max(10_000).default(5),
});
export type PlaytestLimits = z.infer<typeof playtestLimitsSchema>;

// i18n-exempt: served to the studio, who write the plan
export const playtestPlanSchema = z
  .strictObject({
    name: z.string().trim().min(1).max(100),
    target: z.enum(PLAYTEST_TARGETS),
    start: startSchema,
    /** The game's random numbers: the same seed plays the same game. Null leaves them random. */
    seed: z.number().int().min(0).max(2_147_483_647).nullable(),
    screen: z
      .strictObject({
        width: z.number().int().min(160).max(3_840),
        height: z.number().int().min(160).max(2_160),
      })
      .default({ width: 1280, height: 720 }),
    /** False for a game that stands still between moves: a still picture is then no freeze. */
    animated: z.boolean().default(true),
    steps: z.array(stepSchema).min(1).max(200),
    checks: z.array(planCheckSchema).max(50).default([]),
    /** The key that closes the game, when it has one. */
    quitKey: playtestKeySchema.optional(),
    limits: playtestLimitsSchema.prefault({}),
  })
  .superRefine((plan, context) => {
    const say = (message: string) => context.addIssue({ code: "custom", message });
    const started = "page" in plan.start ? "web" : "apk" in plan.start ? "android" : "program";
    if (plan.target === "web" && started !== "web")
      // i18n-exempt: served to the studio, who write the plan
      say("A web game starts from a folder and a page.");
    else if (plan.target === "android" && started !== "android")
      // i18n-exempt: served to the studio, who write the plan
      say("An Android game starts from an apk and its package name.");
    else if (plan.target !== "web" && plan.target !== "android" && started !== "program")
      // i18n-exempt: served to the studio, who write the plan
      say("This target starts a program.");
    if (plan.target === "android" && plan.quitKey !== undefined)
      // i18n-exempt: served to the studio, who write the plan
      say("An Android game has no quitKey: Android closes it.");
    const pictures = plan.steps.flatMap((step) => (step.picture ? [step.picture] : []));
    // i18n-exempt: served to the studio, who write the plan
    if (pictures.length === 0) say("At least one step must take a picture.");
    // i18n-exempt: served to the studio, who write the plan
    if (new Set(pictures).size !== pictures.length) say("Each picture needs a name of its own.");
    // i18n-exempt: served to the studio, who write the plan
    if (pictures.includes("last")) say('"last" is the runner\'s own picture name.');
    const ids = [
      ...plan.checks.map((check) => check.id),
      ...plan.steps.flatMap((step) => (step.waitFor ? [step.waitFor.id] : [])),
    ];
    // i18n-exempt: served to the studio, who write the plan
    if (new Set(ids).size !== ids.length) say("Each check needs an id of its own.");
    for (const id of ids)
      if ((OWN_CHECKS as readonly string[]).includes(id))
        // i18n-exempt: served to the studio, who write the plan
        say(`"${id}" is one of the runner's checks.`);
    // i18n-exempt: served to the studio, who write the plan
    for (const check of plan.checks)
      for (const name of [check.before, check.after])
        if (!pictures.includes(name)) say(`No step takes the picture "${name}".`);
    if (!plan.animated && plan.checks.length === 0)
      // i18n-exempt: served to the studio, who write the plan
      say("A game that stands still needs at least one check, or a frozen game would pass.");
    const total = plan.steps.reduce(
      (sum, step) => sum + step.forMs + (step.waitFor?.withinMs ?? 0),
      0,
    );
    // i18n-exempt: served to the studio, who write the plan
    if (total > PLAY_MAX_MS) say("The steps last longer than 10 minutes together.");
  });
export type PlaytestPlan = z.infer<typeof playtestPlanSchema>;

export const PLAY_MAX_MS = 600_000;

/** What the runner checks in every run, beside the plan's own checks. */
export const OWN_CHECKS = [
  "first-picture",
  "stays-open",
  "steps-done",
  "no-freeze",
  "frame-rate",
  "not-blank",
  "memory",
  "memory-growth",
  "clean-log",
  "own-files",
  "closes",
] as const;

export const playtestCheckSchema = z.strictObject({
  id: z.string().max(64),
  result: playtestResultSchema,
  detail: z.string().max(1_000),
  measured: z.number().optional(),
  limit: z.number().optional(),
});
export type PlaytestCheck = z.infer<typeof playtestCheckSchema>;

export const playtestReportSchema = z.strictObject({
  version: z.literal(1),
  id: z.string().max(64),
  startedAt: z.string().max(40),
  endedAt: z.string().max(40),
  target: z.enum(PLAYTEST_TARGETS),
  plan: z.strictObject({ name: z.string().max(100), seed: z.number().nullable() }),
  /** The key presses were left out on purpose, to see the checks fail. */
  withoutInput: z.boolean(),
  /** The game folder's commit as the run began, and whether nothing in it was uncommitted. */
  source: z.strictObject({ commit: z.string().max(64), clean: z.boolean() }).nullable(),
  build: z
    .strictObject({
      path: z.string().max(500),
      sha256: z.string().max(64),
      files: z.number().int(),
      bytes: z.number().int(),
    })
    .nullable(),
  result: playtestResultSchema,
  /** One plain sentence. */
  reason: z.string().max(1_000),
  checks: z.array(playtestCheckSchema).max(300),
  numbers: z.strictObject({
    /** The build's first run here: a first start is often much slower than the next. */
    firstStart: z.boolean().optional(),
    loadMs: z.number().optional(),
    fps: z.number().optional(),
    frameMsMedian: z.number().optional(),
    frameMsP99: z.number().optional(),
    longestStillMs: z.number().optional(),
    peakMemoryMb: z.number().optional(),
    memoryGrowthMbPerSecond: z.number().optional(),
  }),
  /** The addresses outside its own files that a web game asked for; none were opened. */
  outside: z.array(z.string().max(300)).max(20).optional(),
  /** File names in the run's folder. */
  pictures: z.array(z.string().max(60)).max(201),
  log: z.string().max(60).nullable(),
  machine: z.strictObject({
    system: z.string().max(100),
    /** What drew the game, as the system names it. */
    drawnBy: z.string().max(300),
    graphicsCard: z.boolean().nullable(),
  }),
});
export type PlaytestReport = z.infer<typeof playtestReportSchema>;

/** Any failure fails the run, then any doubt; only all passed is a pass. */
export function overallResult(checks: readonly Pick<PlaytestCheck, "result">[]): PlaytestResult {
  if (checks.length === 0) return "not-tested";
  if (checks.some((check) => check.result === "failed")) return "failed";
  if (checks.some((check) => check.result !== "passed")) return "could-not-tell";
  return "passed";
}

/** How the person answers a question about one game. */
export const playtestAnswerSchema = z.enum(["once", "always", "no"]);
export type PlaytestAnswer = z.infer<typeof playtestAnswerSchema>;

const gameSchema = z.strictObject({ id: z.string().max(4_096), name: z.string().max(200) });

/** What the window shows of the playtester (docs/playtest.md, "Permission"). */
export const playtestViewSchema = z.strictObject({
  /** The person let the app look for engines here. */
  mayLook: z.boolean(),
  /** A second AI holds each version of a game against the person's vision (docs/game-judge.md); absent from an older home. */
  judge: z.boolean().optional(),
  engines: z.array(engineHereSchema),
  /** The computer's system, which says how to install an engine; null where the app has no guide. */
  system: z.enum(["windows", "linux"]).nullable(),
  /** What a Linux game's hidden screen needs is missing; null where no Linux game is tested. */
  linuxScreen: z.enum(["found", "missing"]).nullable(),
  /** The person's own Android emulator, and whether it has a virtual phone; null until it is looked for. */
  android: z.enum(["found", "no-phone", "missing"]).nullable(),
  /** Games waiting for the person's yes, oldest first. */
  asks: z.array(
    z.strictObject({
      id: z.string().max(64),
      game: gameSchema,
      target: z.enum(PLAYTEST_TARGETS),
      /** The longest the test holds the person's own screen and keyboard; null when it never does. */
      holdsMs: z.number().nullable(),
    }),
  ),
  /** Games the person said yes to for good. */
  games: z.array(gameSchema),
  /** The game being played now. */
  playing: gameSchema.nullable(),
  /** The newest runs since the app started, newest first. */
  runs: z.array(
    z.strictObject({
      id: z.string().max(64),
      game: gameSchema,
      target: z.enum(PLAYTEST_TARGETS),
      result: playtestResultSchema,
      reason: z.string().max(1_000),
      endedAt: z.string().max(40),
    }),
  ),
});
export type PlaytestView = z.infer<typeof playtestViewSchema>;

/** Game tests as the window asks for them (`GmApi`): each answer is the whole view. */
export type PlaytestApi = {
  get: () => Promise<PlaytestView>;
  /** The person's yes or no to looking for engines; yes looks again. */
  look: (may: boolean) => Promise<PlaytestView>;
  /** Whether a second AI reads each version of a game against the person's vision. */
  judge: (on: boolean) => Promise<PlaytestView>;
  /** The folder an engine is in; null forgets it. */
  place: (engine: EngineId, folder: string | null) => Promise<PlaytestView>;
  answer: (ask: string, answer: PlaytestAnswer) => Promise<PlaytestView>;
  /** Asks again before the next test of this game. */
  forget: (game: string) => Promise<PlaytestView>;
  onChanged: (listener: (view: PlaytestView) => void) => () => void;
};
