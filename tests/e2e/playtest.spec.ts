import { chmodSync, cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { type ElectronApplication, expect, type Page, test } from "@playwright/test";
import { basicRows } from "../../src/core/factory/basicCheck";
import type { Playtests } from "../../src/core/playtest/playtests";
import { PLAYTESTS } from "../../src/main/host/playtestSymbol";
import * as m from "../../src/shared/i18n/messages.generated";
import type { PlaytestReport } from "../../src/shared/playtest";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { regionShot } from "./pictures";
import { settingRow, settingsSection } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { pressKey } from "./windowKeys";

const fixtures = resolve(import.meta.dirname, "../fixtures/playtest");
const STEPS = [
  { forMs: 300, picture: "start" },
  { key: "ArrowLeft", forMs: 700, picture: "left" },
  { key: "ArrowRight", forMs: 1_000, picture: "right" },
  { forMs: 1_500, picture: "end" },
];
const moves = (id: string, before: string, after: string, direction: string) => ({
  kind: "moves",
  id,
  before,
  after,
  color: [0, 255, 0],
  direction,
  atLeastPx: 40,
});
const CHECKS = [
  moves("moves-left", "start", "left", "left"),
  moves("moves-right", "left", "right", "right"),
];
const LIMITS = { firstPictureMs: 10_000, minFps: 20, frozenMs: 1_500, maxMemoryMb: 1_000 };

function webGame(fault: string): string {
  const folder = join(scratchDir("heygm-playtest-app-"), "Catch the drops");
  cpSync(join(fixtures, "web"), join(folder, "web"), { recursive: true });
  const page = join(folder, "web/index.html");
  writeFileSync(
    page,
    readFileSync(page, "utf8").replace(
      "<canvas",
      () => `<script>globalThis.FAULT = "${fault}";</script><canvas`,
    ),
  );
  return folder;
}

const WEB = {
  name: "Catch",
  target: "web",
  start: { folder: "web" },
  seed: 7,
  screen: { width: 640, height: 360 },
  steps: STEPS,
  checks: CHECKS,
  limits: LIMITS,
};

/** Asks for a test as the studio's checks do, straight at the app's own playtester. */
function runInApp(app: ElectronApplication, gameDir: string, plan: unknown) {
  return app.evaluate(
    (_electron, asked) =>
      (Reflect.get(globalThis, Symbol.for(asked.key)) as Playtests).run({
        gameDir: asked.gameDir,
        plan: asked.plan,
      }),
    { gameDir, plan, key: PLAYTESTS.description ?? "" },
  ) as Promise<PlaytestReport>;
}

/** Opens the page the way HeyGM's own check of a game with no map does. */
function watchInApp(app: ElectronApplication, gameDir: string) {
  return app.evaluate(
    (_electron, asked) =>
      (Reflect.get(globalThis, Symbol.for(asked.key)) as Playtests).watch({
        gameDir: asked.gameDir,
        folder: "web",
        page: "index.html",
      }),
    { gameDir, key: PLAYTESTS.description ?? "" },
  ) as Promise<PlaytestReport>;
}

const notPassed = (report: PlaytestReport) =>
  report.checks.filter((check) => check.result === "failed").map((check) => check.id);

const dialogOf = (page: Page, game: string) =>
  page.getByRole("dialog", { name: m.playtestAskTitle({ game }) });

test("a game is played only after a yes from the keyboard, and each result says what happened", async () => {
  test.setTimeout(120_000);
  const evidence = (name: string) => test.info().outputPath("evidence", name);
  mkdirSync(test.info().outputPath("evidence"), { recursive: true });
  const { app, page, close } = await launchApp();
  try {
    await resizeWindow(app, page, { width: 1280, height: 1000 });
    const good = webGame("");

    await test.step("Escape refuses, and nothing is played", async () => {
      const running = runInApp(app, good, WEB);
      const dialog = dialogOf(page, "Catch the drops");
      await expect(dialog).toBeVisible();
      await regionShot(dialog, evidence("question.png"));
      await page.keyboard.press("Escape");
      expect(await running).toMatchObject({ result: "not-tested", checks: [] });
      await expect(dialog).toHaveCount(0);
    });

    await test.step("a Windows game is asked about in its own words, with no yes for good", async () => {
      // This computer may not be Windows: the playtester is told it is, and the test is refused.
      await app.evaluate((_electron, key) => {
        const playtests = Reflect.get(globalThis, Symbol.for(key)) as object;
        Reflect.set(playtests, "platform", "win32");
        Reflect.set(Reflect.get(playtests, "options") as object, "start", {
          windows: () => Promise.reject(new Error("never started")),
        });
      }, PLAYTESTS.description ?? "");
      const running = runInApp(app, good, {
        ...WEB,
        target: "windows",
        start: { program: "web/index.html" },
      });
      const dialog = dialogOf(page, "Catch the drops");
      await expect(dialog.getByText(m.playtestAskFrontWorkText())).toBeVisible();
      await expect(dialog.getByText(m.playtestAskLongestText({ minutes: "2" }))).toBeVisible();
      await expect(dialog.getByRole("checkbox")).toHaveCount(0);
      await regionShot(dialog, evidence("windows-question.png"));
      await page.keyboard.press("Escape");
      expect(await running).toMatchObject({
        result: "not-tested",
        reason: "The person said no to playing the game here.",
      });
      await app.evaluate(
        (_electron, asked) => {
          const playtests = Reflect.get(globalThis, Symbol.for(asked.key)) as object;
          Reflect.set(playtests, "platform", asked.platform);
          Reflect.set(Reflect.get(playtests, "options") as object, "start", undefined);
        },
        { key: PLAYTESTS.description ?? "", platform: process.platform },
      );
    });

    await test.step("a yes for good plays it, and it passes", async () => {
      const running = runInApp(app, good, WEB);
      const dialog = dialogOf(page, "Catch the drops");
      const always = dialog.getByRole("checkbox", { name: m.playtestAskAlways() });
      await pressKey(always, "Space");
      await expect(always).toBeChecked();
      const yes = dialog.getByRole("button", { name: m.playtestAskAct() });
      await pressKey(yes, "Enter");
      const report = await running;
      expect(notPassed(report), report.reason).toEqual([]);
      expect(report.checks.find((check) => check.id === "moves-left")?.result).toBe("passed");
      const folder = join(good, ".heygm/playtests", report.id);
      for (const name of ["report.json", "game.log", ...report.pictures])
        expect(existsSync(join(folder, name)), name).toBe(true);
      cpSync(folder, evidence("web-run"), { recursive: true });
      // The window under test is gone, and was never one of the app's own.
      expect(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().length)).toBe(
        1,
      );
    });

    await test.step("a broken build fails for its own reason", async () => {
      const running = runInApp(app, webGame("throw"), WEB);
      await dialogOf(page, "Catch the drops")
        .getByRole("button", { name: m.playtestAskAct() })
        .click();
      expect(notPassed(await running)).toEqual(expect.arrayContaining(["no-freeze", "clean-log"]));
    });

    if (process.platform === "linux")
      await test.step("a Linux game plays on its own hidden screen", async () => {
        const folder = join(scratchDir("heygm-playtest-app-"), "Square");
        mkdirSync(join(folder, "build"), { recursive: true });
        cpSync(join(fixtures, "x11-game.mjs"), join(folder, "build/game.mjs"));
        chmodSync(join(folder, "build/game.mjs"), 0o755);
        const running = runInApp(app, folder, {
          ...WEB,
          name: "Square",
          target: "linux",
          start: { program: "build/game.mjs" },
          screen: { width: 640, height: 480 },
          quitKey: "Escape",
        });
        await dialogOf(page, "Square").getByRole("button", { name: m.playtestAskAct() }).click();
        const report = await running;
        expect(notPassed(report), report.reason).toEqual([]);
        expect(report.checks.find((check) => check.id === "closes")?.result).toBe("passed");
      });

    await test.step("Settings shows the results, finds engines after a yes and takes the yes back", async () => {
      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await openSettingsPlace(page, "engines");
      const general = settingsSection(page, "general");
      const section = general.getByRole("region", { name: m.playtestSection() });
      await expect(settingRow(page, "playtest-latest")).toContainText(m.playtestPassed());
      // Whether this computer has the Android emulator is not what is looked at here.
      await app.evaluate((_electron, key) => {
        const playtests = Reflect.get(globalThis, Symbol.for(key)) as object;
        Reflect.set(Reflect.get(playtests, "options") as object, "android", async () => "missing");
      }, PLAYTESTS.description ?? "");
      const look = section.getByRole("switch", { name: m.playtestLook() });
      await expect(look).not.toBeChecked();
      await pressKey(look, "Space");
      await expect(look).toBeChecked();
      const missing = section
        .locator("summary")
        .filter({ hasText: m.playtestMissingCount({ count: "" }).trim() });
      await expect(missing).toBeVisible();
      await regionShot(section, evidence("settings.png"));
      // An engine that is not here says how to install it, from the keyboard too.
      await pressKey(missing, "Enter");
      if (["linux", "win32"].includes(process.platform)) {
        const how = section.getByLabel(m.playtestHowLabel({ engine: "RPG Maker MZ" }));
        await pressKey(how, "Enter");
        await expect(section.locator('[data-engine-setup="rpgmaker"]')).toBeVisible();
        await pressKey(section.getByLabel(m.playtestHowLabel({ engine: "Defold" })), "Enter");
        await expect(section.locator('[data-engine-setup="defold"] li')).toHaveCount(3);
        await regionShot(
          settingRow(page, "playtest-engine").filter({ hasText: "Defold" }),
          evidence("install.png"),
        );
        const android = settingRow(page, "playtest-android");
        const steps = m.playtestHowLabel({ engine: m.playtestAndroid() });
        await pressKey(android.getByLabel(steps), "Enter");
        await expect(android.locator('[data-engine-setup="android"] li')).toHaveCount(3);
        await regionShot(android, evidence("android.png"));
      }
      const again = section.getByRole("button", {
        name: m.playtestAskAgainLabel({ game: "Catch the drops" }),
      });
      await again.click();
      await expect(again).toHaveCount(0);
    });
  } finally {
    await close();
  }
});

test("a game with no map is watched without a question, and a broken one is caught", async () => {
  test.setTimeout(150_000);
  const { app, page, close } = await launchApp();
  try {
    const wrong = async (fault: string) => {
      const { basic, rows } = basicRows(await watchInApp(app, webGame(fault)));
      expect(basic).toBe("ran");
      return Object.fromEntries(
        rows.flatMap(({ id, result }) => (result === "passed" ? [] : [[id, result]])),
      );
    };
    expect(await wrong("")).toEqual({});
    expect(await wrong("throw")).toEqual({ "clean-log": "failed" });
    expect(await wrong("outside")).toEqual({ "own-files": "could-not-tell" });
    expect(await wrong("blank")).toMatchObject({ opens: "failed" });
    // A fast computer sees a picture before the game freezes, and a slow one never does.
    expect(Object.values(await wrong("freeze"))).toContain("failed");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  } finally {
    await close();
  }
});
