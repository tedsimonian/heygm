import { type PlaytestPlan, playtestPlanSchema } from "@shared/playtest";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { playOnPhone, startAndroidGame } from "./androidGame";
import { type AndroidPhone, openAndroidPhone } from "./androidPhone";
import { androidHere } from "./androidSdk";
import type { StartGame } from "./game";
import { judge } from "./judge";
import { play } from "./runner";

/**
 * The runner against a real Android emulator (docs/playtest.md, "Tests"):
 * a good game passes, and each copy broken on purpose is caught for the
 * right reason. It needs the games built by
 * tests/fixtures/playtest/android/build.sh and a virtual phone, which
 * .github/workflows/android-games.yml makes.
 */
vi.setConfig({ testTimeout: 400_000, hookTimeout: 400_000 });

const apks = process.env.HEYGM_ANDROID_APKS ?? "";
const green = { color: [0, 255, 0] as [number, number, number], atLeastPx: 40 };
const plan = (fault: string, more: object = {}): PlaytestPlan =>
  playtestPlanSchema.parse({
    name: "Catch the drops",
    target: "android",
    start: { apk: `${fault}.apk`, package: "dev.heygm.catchdrops" },
    seed: 7,
    steps: [
      { waitFor: { id: "loaded", color: green.color, withinMs: 15_000 }, picture: "start" },
      { key: "ArrowLeft", forMs: 1_200, picture: "left" },
      { key: "d", forMs: 2_000, picture: "right" },
      { press: { x: 0.1, y: 0.5 }, forMs: 1_500, picture: "touched" },
      { forMs: 3_000, picture: "end" },
    ],
    checks: [
      { kind: "moves", id: "left", before: "start", after: "left", direction: "left", ...green },
      { kind: "moves", id: "right", before: "left", after: "right", direction: "right", ...green },
      {
        kind: "moves",
        id: "touch",
        before: "right",
        after: "touched",
        direction: "left",
        ...green,
      },
    ],
    // A test computer's emulator has no graphics card, so its games are slow and uneven.
    limits: { firstPictureMs: 30_000, minFps: 1, frozenMs: 4_000, maxGrowthMbPerSecond: 15 },
    ...more,
  });

async function played(start: StartGame, wanted: PlaytestPlan, withoutInput = false) {
  const signal = new AbortController().signal;
  const run = await play(start, { plan: wanted, gameDir: apks, withoutInput, signal });
  const { checks, numbers } = judge(wanted, run);
  const said = checks.map((check) => `${check.id}: ${check.result}: ${check.detail}`).join("\n");
  const failed = checks.filter((check) => check.result === "failed").map((check) => check.id);
  const unsure = checks.filter((check) => check.result === "could-not-tell").map(({ id }) => id);
  process.stdout.write(
    `${wanted.name} ${JSON.stringify(wanted.start)} ${run.drawnBy}\n${said}\n${JSON.stringify(numbers)}\n\n`,
  );
  return { run, failed, unsure, said };
}

describe.skipIf(apks === "")("an Android game on a real emulator", () => {
  let phone: AndroidPhone;
  const onPhone: StartGame = (input) => playOnPhone(phone, input);
  beforeAll(async () => {
    // The emulator leaves small files of its own in the temporary folder.
    vi.stubEnv("TMPDIR", scratchDir("heygm-android-"));
    phone = await openAndroidPhone(new AbortController().signal);
  });
  afterAll(() => phone?.close());

  it("passes a good game, played with keys and touch", async () => {
    const { failed, unsure, said, run } = await played(onPhone, plan("good"));
    expect([failed, unsure], said).toEqual([[], []]);
    expect(run.log.join("\n")).toContain("Game: seed 7");
    expect(run.graphicsCard).toBe(false);
  });

  it("sees a game nobody plays stand still", async () => {
    const { failed, said } = await played(onPhone, plan("good"), true);
    expect(failed, said).toEqual(["left", "right", "touch"]);
  });

  it.each([
    ["deaf", ["left"]],
    // Android's own opening picture may be seen before the empty one.
    ["blank", ["first-picture", "loaded"]],
    ["freeze", ["no-freeze"]],
    ["crash", ["stays-open"]],
    ["leak", ["memory-growth"]],
    ["log", ["clean-log"]],
  ])("catches a game that is broken: %s", async (fault, checks) => {
    const { failed, said } = await played(onPhone, plan(fault));
    expect(checks.filter((check) => failed.includes(check)).length, said).toBeGreaterThan(0);
    if (fault === "crash") expect(said).toContain("The game crashed after");
  });

  it("says why a game that is not in the APK cannot be tested", async () => {
    const wrong = plan("good", { start: { apk: "good.apk", package: "dev.heygm.other" } });
    await expect(played(onPhone, wrong)).rejects.toThrow("holds no game named dev.heygm.other");
  });

  it("opens and closes a phone of its own for one game", async () => {
    expect(await androidHere()).toBe("found");
    const quick = plan("good", { steps: [{ forMs: 500, picture: "start" }], checks: [] });
    const { failed, said } = await played(startAndroidGame, quick);
    expect(failed, said).toEqual([]);
    expect(phone.closed()).toBeNull();
  });
});
