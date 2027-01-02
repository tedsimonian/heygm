import type { PlaytestCheck, PlaytestLimits, PlaytestPlan, PlaytestReport } from "@shared/playtest";
import { changedPart, findColor, isBlank, type Picture } from "./picture";

/**
 * What one run measured, and what that says (docs/playtest.md, "The
 * checks"). Pure: the same measurements always give the same answers. A
 * check that could not be measured says so and never passes.
 */
export type Measured = {
  startedAt: number;
  /** When the first picture that was not blank was seen. */
  firstPictureAt: number | null;
  /** When the steps ended, or stopped being possible. */
  endedAt: number;
  end: { at: number; code: number | null; signal: string | null } | null;
  /** Why the steps stopped early for a reason that is not the game's. */
  doubt: string | null;
  /** The game stopped answering the runner. */
  unanswered: boolean;
  stepsDone: number;
  /** Each wait for something to show, such as a world that loads. */
  waits: { id: string; from: number; to: number; found: boolean }[];
  frames: number[] | null;
  /** How often new frames were looked for; null where every frame is told. */
  looksPerSecond: number | null;
  memory: { at: number; mb: number }[];
  pictures: ReadonlyMap<string, Picture>;
  log: string[];
  outside: string[];
  graphicsCard: boolean | null;
  /** After the quit key: how the game ended, or null when it did not. */
  quit: { code: number | null } | { doubt: string } | null | undefined;
};

const LOG_TROUBLE =
  /traceback|segmentation fault|access violation|\bfatal\b|\buncaught\b|\bunhandled\b|\bpanic(ked)?\b|\b(script |shader )?errors?\b\s*:|\w+(Error|Exception):|^errors?\b/i;
/** Lines that name an error only to say there was none. */
const LOG_FINE = /\b(0|no) errors?\b/i;

const MEMORY_SETTLES_MS = 1_000;
const GROWTH_NEEDS_MS = 2_000;

// i18n-exempt: the report, served to the studio (docs/playtest.md)
const seconds = (ms: number): string => `${(ms / 1000).toFixed(ms < 10_000 ? 1 : 0)} seconds`;
const round = (value: number, places = 1): number => Number(value.toFixed(places));

export function frameNumbers(
  frames: readonly number[],
  from: number,
  to: number,
): { count: number; fps: number; median: number; p99: number; longestStill: number } {
  const seen = frames.filter((at) => at >= from && at <= to).sort((a, b) => a - b);
  const gaps = seen.slice(1).map((at, index) => at - (seen[index] ?? at));
  const sorted = [...gaps].sort((a, b) => a - b);
  const part = (p: number) =>
    sorted[Math.min(sorted.length - 1, Math.floor(p * sorted.length))] ?? 0;
  const span = to - from;
  let longestStill = 0;
  let before = from;
  for (const at of [...seen, to]) {
    longestStill = Math.max(longestStill, at - before);
    before = at;
  }
  return {
    count: seen.length,
    fps: span > 0 ? (seen.length * 1000) / span : 0,
    median: part(0.5),
    p99: part(0.99),
    longestStill,
  };
}

/** How fast memory grows, as the slope of the best straight line through the readings. */
export function growthPerSecond(readings: readonly { at: number; mb: number }[]): number {
  const count = readings.length;
  const middleAt = readings.reduce((sum, each) => sum + each.at, 0) / count;
  const middleMb = readings.reduce((sum, each) => sum + each.mb, 0) / count;
  let over = 0;
  let under = 0;
  for (const { at, mb } of readings) {
    over += (at - middleAt) * (mb - middleMb);
    under += (at - middleAt) ** 2;
  }
  return under === 0 ? 0 : (over / under) * 1000;
}

// i18n-exempt: the report, served to the studio (docs/playtest.md)
export function judge(
  plan: PlaytestPlan,
  run: Measured,
): { checks: PlaytestCheck[]; numbers: PlaytestReport["numbers"] } {
  const limits: PlaytestLimits = plan.limits;
  const checks: PlaytestCheck[] = [];
  const numbers: PlaytestReport["numbers"] = {};
  const add = (
    id: string,
    result: PlaytestCheck["result"],
    detail: string,
    values: { measured?: number; limit?: number } = {},
  ) => checks.push({ id, result, detail, ...values });

  const load = run.firstPictureAt === null ? null : run.firstPictureAt - run.startedAt;
  if (load !== null) numbers.loadMs = Math.round(load);
  if (load !== null)
    add("first-picture", "passed", `The first picture came after ${seconds(load)}.`, {
      measured: Math.round(load),
      limit: limits.firstPictureMs,
    });
  else if (run.end) add("first-picture", "failed", "The game ended before it showed anything.");
  else if (run.doubt) add("first-picture", "could-not-tell", run.doubt);
  else
    add(
      "first-picture",
      "failed",
      `The game showed nothing but one color for ${seconds(limits.firstPictureMs)}.`,
      { limit: limits.firstPictureMs },
    );

  if (run.end) {
    const after = seconds(run.end.at - run.startedAt);
    add(
      "stays-open",
      "failed",
      run.end.signal === "crashed" || (run.end.signal !== null && run.end.signal !== "SIGTERM")
        ? `The game crashed after ${after}${run.end.signal === "crashed" ? "" : ` (${run.end.signal})`}.`
        : run.end.code
          ? `The game stopped with error code ${run.end.code} after ${after}.`
          : `The game closed by itself after ${after}.`,
    );
  } else add("stays-open", "passed", "The game stayed open to the end of the plan.");

  // What follows was only seen if the game was seen.
  if (run.firstPictureAt !== null) {
    if (run.stepsDone === plan.steps.length) add("steps-done", "passed", "Every step was played.");
    else {
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      const played = `${run.stepsDone} of ${plan.steps.length} steps were played.`;
      if (run.doubt && !run.end && !run.unanswered)
        add("steps-done", "could-not-tell", `${run.doubt} ${played}`);
      else add("steps-done", "failed", played);
    }

    waitChecks(plan, run, add);

    // Loading is neither play nor a freeze: its time is taken out of what follows.
    const { frames, from, until } = playOnly(run, run.firstPictureAt);
    const played = until - from;
    if (run.unanswered)
      add("no-freeze", "failed", "The game froze: it stopped answering.", {
        limit: limits.frozenMs,
      });
    else if (plan.animated) {
      if (run.frames === null) {
        add("no-freeze", "could-not-tell", "This game's frames could not be counted.");
        add("frame-rate", "could-not-tell", "This game's frames could not be counted.");
      }
    }
    if (frames !== null && plan.animated && played > 0) {
      const seen = frameNumbers(frames, from, until);
      numbers.fps = round(seen.fps);
      numbers.frameMsMedian = round(seen.median);
      numbers.frameMsP99 = round(seen.p99);
      numbers.longestStillMs = Math.round(seen.longestStill);
      const still = { measured: Math.round(seen.longestStill), limit: limits.frozenMs };
      if (!run.unanswered) {
        if (seen.longestStill > limits.frozenMs && run.doubt)
          // The time it could not be watched looks like a freeze.
          add("no-freeze", "could-not-tell", run.doubt, still);
        else if (seen.longestStill > limits.frozenMs)
          add(
            "no-freeze",
            "failed",
            `The game froze: no new frame for ${seconds(seen.longestStill)}.`,
            still,
          );
        else if (played < limits.frozenMs)
          add("no-freeze", "could-not-tell", "The game was not played long enough to tell.", still);
        else
          add(
            "no-freeze",
            "passed",
            `The longest wait for a new frame was ${seconds(seen.longestStill)}.`,
            still,
          );
      }
      const rate = { measured: round(seen.fps), limit: limits.minFps };
      // i18n-exempt: the report, served to the studio (docs/playtest.md)
      const said = `${round(seen.fps)} frames per second`;
      if (seen.fps >= limits.minFps) add("frame-rate", "passed", `${said}.`, rate);
      else if (run.doubt) add("frame-rate", "could-not-tell", run.doubt, rate);
      else if (run.looksPerSecond !== null && run.looksPerSecond < 2 * limits.minFps)
        // Looking less often than twice a frame misses frames that were drawn.
        add(
          "frame-rate",
          "could-not-tell",
          `${said} seen, but this computer could only look ${round(run.looksPerSecond)} times a second.`,
          rate,
        );
      else if (run.graphicsCard === false && seen.count > 2)
        // Slow without a graphics card proves nothing about a computer that has one.
        add(
          "frame-rate",
          "could-not-tell",
          `${said}, under ${limits.minFps}, but this test drew the game without a graphics card. Play it on the screen to know its real speed.`,
          rate,
        );
      else add("frame-rate", "failed", `Slow: ${said}, under ${limits.minFps}.`, rate);
    }

    const blank = [...run.pictures].filter(([, picture]) => isBlank(picture)).map(([name]) => name);
    if (run.pictures.size === 0) add("not-blank", "could-not-tell", "No picture was taken.");
    else if (blank.length > 0)
      add("not-blank", "failed", `Nothing but one color in: ${blank.join(", ")}.`);
    else add("not-blank", "passed", "Every picture shows something.");

    memoryChecks(run, limits, add, numbers);
    // A game this computer draws too slowly may not get far enough in a step, which is no proof against it.
    const slowHere = checks.some(
      (check) =>
        check.id === "frame-rate" &&
        check.result === "could-not-tell" &&
        check.measured !== undefined,
    );
    for (const check of plan.checks)
      planCheck(check, run, (id, result, detail, values) =>
        slowHere && result === "failed"
          ? add(id, "could-not-tell", `${detail} The game ran too slowly here to be sure.`, values)
          : add(id, result, detail, values),
      );
  }

  // An address refused by the test, and what the game printed about it, is no fault of the game's own files.
  const trouble = run.log.filter(
    (line) =>
      LOG_TROUBLE.test(line) &&
      !LOG_FINE.test(line) &&
      !run.outside.some((address) => line.includes(address)),
  );
  if (trouble.length > 0)
    add("clean-log", "failed", `The game printed an error: ${trouble[0]?.trim().slice(0, 300)}`, {
      measured: trouble.length,
    });
  else add("clean-log", "passed", "The game printed no error.");

  if (plan.target === "web") {
    if (run.outside.length > 0)
      add(
        "own-files",
        "could-not-tell",
        `The game asked for ${run.outside.slice(0, 5).join(", ")}. The test opens only the game's own files, so put a copy in the game folder.`,
      );
    else add("own-files", "passed", "The game uses only its own files.");
  }

  if (run.quit !== undefined) {
    if (run.quit === null) add("closes", "failed", `The game did not close with ${plan.quitKey}.`);
    else if ("doubt" in run.quit) add("closes", "could-not-tell", run.quit.doubt);
    else if (run.quit.code === 0) add("closes", "passed", `The game closed with ${plan.quitKey}.`);
    else add("closes", "failed", `The game closed with error code ${run.quit.code ?? "unknown"}.`);
  }
  return { checks, numbers };
}

type Add = (
  id: string,
  result: PlaytestCheck["result"],
  detail: string,
  values?: { measured?: number; limit?: number },
) => void;

function memoryChecks(
  run: Measured,
  limits: PlaytestLimits,
  add: Add,
  numbers: PlaytestReport["numbers"],
): void {
  if (run.memory.length === 0) {
    add("memory", "could-not-tell", "The game's memory could not be read.");
    add("memory-growth", "could-not-tell", "The game's memory could not be read.");
    return;
  }
  const peak = run.memory.reduce((most, each) => Math.max(most, each.mb), 0);
  numbers.peakMemoryMb = round(peak);
  add(
    "memory",
    peak <= limits.maxMemoryMb ? "passed" : "failed",
    `The game used up to ${Math.round(peak)} MB of memory.`,
    { measured: round(peak), limit: limits.maxMemoryMb },
  );
  // A world that loads fills memory, which is no leak: count from the last one on.
  const loaded = run.waits.at(-1)?.to ?? run.firstPictureAt ?? run.startedAt;
  const settled = run.memory.filter((each) => each.at >= loaded + MEMORY_SETTLES_MS);
  const span = (settled.at(-1)?.at ?? 0) - (settled[0]?.at ?? 0);
  if (settled.length < 5 || span < GROWTH_NEEDS_MS) {
    add("memory-growth", "could-not-tell", "The game was not played long enough to tell.");
    return;
  }
  const growth = growthPerSecond(settled);
  numbers.memoryGrowthMbPerSecond = round(growth, 2);
  const values = { measured: round(growth, 2), limit: limits.maxGrowthMbPerSecond };
  if (growth <= limits.maxGrowthMbPerSecond)
    add("memory-growth", "passed", "Memory did not keep growing.", values);
  else
    add(
      "memory-growth",
      "failed",
      `Memory kept growing, by ${round(growth)} MB every second.`,
      values,
    );
}

// i18n-exempt: the report, served to the studio (docs/playtest.md)
function waitChecks(plan: PlaytestPlan, run: Measured, add: Add): void {
  for (const step of plan.steps) {
    if (!step.waitFor) continue;
    const { id, withinMs } = step.waitFor;
    const wait = run.waits.find((each) => each.id === id);
    if (!wait) {
      add(id, "could-not-tell", "The game never got as far as this wait.");
      continue;
    }
    const took = wait.to - wait.from;
    const values = { measured: Math.round(took), limit: withinMs };
    if (wait.found) add(id, "passed", `It showed after ${seconds(took)}.`, values);
    else if (run.doubt && !run.end) add(id, "could-not-tell", run.doubt, values);
    else add(id, "failed", `It had not shown after ${seconds(took)}.`, values);
  }
}

/** The run's frames and span with every wait cut out, as if play had gone straight on. */
function playOnly(
  run: Measured,
  from: number,
): { frames: number[] | null; from: number; until: number } {
  const without = (at: number) =>
    run.waits.reduce(
      (left, wait) => left - Math.max(0, Math.min(at, wait.to) - Math.min(at, wait.from)),
      at,
    );
  const waiting = (at: number) => run.waits.some((wait) => at > wait.from && at < wait.to);
  const until = run.end ? Math.min(run.end.at, run.endedAt) : run.endedAt;
  return {
    frames: run.frames?.filter((at) => !waiting(at)).map(without) ?? null,
    from,
    until: without(until),
  };
}

function planCheck(check: PlaytestPlan["checks"][number], run: Measured, add: Add): void {
  const before = run.pictures.get(check.before);
  const after = run.pictures.get(check.after);
  if (!before || !after) {
    add(check.id, "could-not-tell", "The game stopped before both pictures were taken.");
    return;
  }
  if (check.kind === "changes") {
    const part = changedPart(before, after);
    const values = { measured: round(part, 4), limit: check.atLeast };
    // i18n-exempt: the report, served to the studio (docs/playtest.md)
    const said = `${round(part * 100)}% of the picture changed between ${check.before} and ${check.after}`;
    if (part >= check.atLeast) add(check.id, "passed", `${said}.`, values);
    else add(check.id, "failed", `Only ${said}.`, values);
    return;
  }
  const from = findColor(before, check);
  const to = findColor(after, check);
  if (!from || !to) {
    const missing = from ? check.after : check.before;
    add(check.id, "failed", `Nothing in the plan's color is in the picture ${missing}.`);
    return;
  }
  const moved = {
    left: from.x - to.x,
    right: to.x - from.x,
    up: from.y - to.y,
    down: to.y - from.y,
  }[check.direction];
  const values = { measured: moved, limit: check.atLeastPx };
  if (moved >= check.atLeastPx)
    add(check.id, "passed", `It moved ${moved} pixels ${check.direction}.`, values);
  else
    add(
      check.id,
      "failed",
      moved === 0
        ? `It did not move ${check.direction}.`
        : `It moved ${moved} pixels ${check.direction}, less than ${check.atLeastPx}.`,
      values,
    );
}
