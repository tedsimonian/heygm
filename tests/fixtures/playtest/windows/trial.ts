import { type ChildProcess, spawn } from "node:child_process";
import { appendFileSync, mkdirSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { judge } from "@core/playtest/judge";
import { encodePng } from "@core/playtest/picture";
import { play } from "@core/playtest/runner";
import { windowsGames } from "@core/playtest/windowsGame";
import { playtestPlanSchema } from "@shared/playtest";
import koffi from "koffi";
import { createGameDesktop } from "../../../../src/main/host/gameDesktop";

/**
 * Plays `game.c` on a real Windows desktop, good and broken in each way, and
 * says whether every copy got the answer it should (docs/playtest.md,
 * "Tests"). It presses real keys, so nobody uses the computer meanwhile.
 * `trial.sh` builds it, and runs it under Wine on Linux.
 */

/** The checks that must fail, and those that must be left open, for each copy. */
const COPIES: Record<string, { failed?: string[]; unsure?: string[] }> = {
  good: {},
  "grabs-mouse": {},
  "crash-code": { failed: ["stays-open"] },
  exit: { failed: ["stays-open"] },
  freeze: { failed: ["no-freeze"] },
  exception: { failed: ["clean-log"] },
  leak: { failed: ["memory-growth"] },
  slow: { failed: ["frame-rate"] },
  deaf: { failed: ["moves-left", "moves-right"] },
  stays: { failed: ["closes"] },
  blank: { failed: ["first-picture"] },
  "no-window": { failed: ["first-picture"] },
  "loses-front": { unsure: ["steps-done"] },
  covered: { unsure: ["steps-done"] },
};

const folder = resolve(process.argv[2] ?? ".");
const names = process.argv.length > 3 ? process.argv.slice(3) : Object.keys(COPIES);
const evidence = join(folder, "evidence");
mkdirSync(evidence, { recursive: true });
const result = join(evidence, "result.txt");
writeFileSync(result, "");
const say = (line: string): void => {
  appendFileSync(result, `${line}\n`);
  console.log(line);
};

const user32 = koffi.load("user32.dll");
const readClip = user32.func("int __stdcall GetClipCursor(void *rect)");
const metrics = user32.func("int __stdcall GetSystemMetrics(int which)");
/** Whether the mouse may go anywhere on the desktop. */
function mouseIsFree(): boolean {
  const rect = Buffer.alloc(16);
  readClip(rect);
  const [left, top, right, bottom] = [0, 4, 8, 12].map((at) => rect.readInt32LE(at));
  return (
    left === metrics(76) &&
    top === metrics(77) &&
    (right ?? 0) - (left ?? 0) === metrics(78) &&
    (bottom ?? 0) - (top ?? 0) === metrics(79)
  );
}

const moves = (direction: string, before: string, after: string) => ({
  kind: "moves",
  id: `moves-${direction}`,
  before,
  after,
  color: [0, 255, 0],
  direction,
  atLeastPx: 40,
});
const planFor = (fault: string) =>
  playtestPlanSchema.parse({
    name: "Square",
    target: "windows",
    seed: 7,
    start: { program: "game.exe", env: { FAULT: fault === "good" ? "" : fault } },
    screen: { width: 640, height: 480 },
    quitKey: "Escape",
    steps: [
      { forMs: 300, picture: "start" },
      { key: "ArrowLeft", forMs: 700, picture: "left" },
      { key: "ArrowRight", forMs: 1_200, picture: "right" },
      { press: { x: 0.5, y: 0.5 }, forMs: 300, picture: "pressed" },
      { forMs: 2_600, picture: "end" },
    ],
    checks: [
      moves("left", "start", "left"),
      moves("right", "left", "right"),
      { kind: "changes", id: "hears-press", before: "right", after: "pressed", atLeast: 0.1 },
    ],
    limits: {
      firstPictureMs: 8_000,
      minFps: 20,
      frozenMs: 1_500,
      maxMemoryMb: 500,
      maxGrowthMbPerSecond: 5,
    },
  });

async function trial(name: string): Promise<boolean> {
  const plan = planFor(name);
  const desktop = createGameDesktop();
  let other: ChildProcess | undefined;
  const hold: typeof desktop.hold = (pid) => {
    // Another program's window takes the front, as when the person switches away.
    if (name === "covered")
      setTimeout(() => {
        other = spawn(join(folder, "game.exe"), [], { stdio: "ignore" });
      }, 1_500);
    return desktop.hold(pid);
  };
  const run = await play(windowsGames({ ...desktop, hold }), {
    plan,
    gameDir: folder,
    withoutInput: false,
    signal: new AbortController().signal,
  });
  other?.kill();
  const { checks, numbers } = judge(plan, run);
  const ids = (kind: string) =>
    checks.filter((check) => check.result === kind).map((check) => check.id);
  const [failed, unsure, free] = [ids("failed"), ids("could-not-tell"), mouseIsFree()];
  const { failed: mustFail = [], unsure: mustDoubt = [] } = COPIES[name] ?? {};
  const right =
    free &&
    mustFail.every((id) => failed.includes(id)) &&
    mustDoubt.every((id) => unsure.includes(id)) &&
    (mustFail.length > 0 || failed.length === 0) &&
    (mustFail.length + mustDoubt.length > 0 || unsure.length === 0);
  for (const [picture, pixels] of run.pictures)
    writeFileSync(join(evidence, `${name}-${picture}.png`), encodePng(pixels));
  say(
    `${right ? "RIGHT" : "WRONG"} ${name}: ${JSON.stringify({ failed, unsure, mouseIsFree: free, looks: Math.round(run.looksPerSecond ?? 0), ...numbers })}`,
  );
  return right;
}

async function main(): Promise<void> {
  let wrong = 0;
  for (const name of names) if (!(await trial(name))) wrong++;
  say(wrong === 0 ? `All ${names.length} copies got the right answer.` : `${wrong} went wrong.`);
  process.exit(wrong === 0 ? 0 : 1);
}
void main();
