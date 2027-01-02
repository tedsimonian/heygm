import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { GameWindows } from "@core/game/gameWindow/gameWindow";
import { hostPlatform } from "@core/platform";
import { linuxScreenProgram } from "@core/playtest/linuxGame";
import type { Picture } from "@core/playtest/picture";
import type { EngineHere } from "@shared/engines";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { createGameDesktop } from "./gameDesktop";

/**
 * A real window on each system, opened by a start command no engine gave
 * (docs/game-path.md, "The game's own window"). GitHub's Windows and Mac
 * machines run it too (.github/workflows/checks.yml).
 */
vi.setConfig({ testTimeout: 90_000 });

const fixtures = resolve(import.meta.dirname, "../../../tests/fixtures/playtest");
const platform = hostPlatform();
const runs = platform !== "linux" || (await linuxScreenProgram()) !== null;
const START: Partial<Record<NodeJS.Platform, string>> = {
  linux: "node window.mjs",
  win32: "powershell -NoProfile -ExecutionPolicy Bypass -File window.ps1",
  darwin: "osascript -l JavaScript window.jxa.js",
};

function game(start = START[platform] ?? ""): string {
  const folder = scratchDir("heygm-any-engine-");
  cpSync(join(fixtures, "any-engine"), folder, { recursive: true });
  cpSync(join(fixtures, "x11-game.mjs"), join(folder, "window.mjs"));
  mkdirSync(join(folder, ".heygm"));
  const check = { id: "opens", kind: "play", what: "It opens.", run: "true" };
  const map = { version: 1, checks: [check], actions: [], start };
  writeFileSync(join(folder, ".heygm/game-map.json"), JSON.stringify(map));
  return folder;
}

async function pictures(engines: EngineHere[] = [], showsWithinMs = 45_000) {
  const folder = join(scratchDir("heygm-pictures-"), "game-pictures");
  const desktop = platform === "win32" ? createGameDesktop() : undefined;
  const windows = new GameWindows({
    folder,
    engines: async () => engines,
    desktop,
    lookAfterMs: 500,
    showsWithinMs,
  });
  const take = async (copy: string) => {
    const opener = await windows.gameIn(copy);
    return opener && windows.take("job", copy, opener);
  };
  return { folder, windows, take };
}

/** The part of the picture that is about this color; a Mac's screen shifts it a little. */
function share({ rgb }: Picture, color: readonly number[]): number {
  let count = 0;
  for (let at = 0; at < rgb.length; at += 3)
    if (color.every((value, channel) => Math.abs((rgb[at + channel] ?? 0) - value) < 40)) count++;
  return (count * 3) / rgb.length;
}

describe.skipIf(!runs)("a picture of the game's own window", () => {
  it("shows that window and nothing else, and leaves the helper's files alone", async () => {
    const copy = game();
    const before = readdirSync(copy, { recursive: true }).sort();
    const { folder, windows, take } = await pictures();
    const picture = await take(copy);
    expect(picture).not.toBeNull();
    if (!picture) return;
    if (platform === "linux") expect([picture.width, picture.height]).toEqual([400, 300]);
    else {
      expect(share(picture, [230, 60, 20])).toBeGreaterThan(0.35);
      expect(share(picture, [20, 30, 90])).toBeGreaterThan(0.35);
    }
    expect(readdirSync(copy, { recursive: true }).sort()).toEqual(before);
    await windows.forget("job");
    expect(existsSync(join(folder, "job"))).toBe(false);
  });

  it("gives none of a game that breaks, or that shows no window", async () => {
    const [broken, silent] = await Promise.all([pictures(), pictures([], 2_000)]);
    const seen = await Promise.all([
      broken.take(game("node -e process.exit(3)")),
      silent.take(game("node still.mjs")),
    ]);
    expect(seen).toEqual([null, null]);
  });

  it("closes the game at once when pictures are turned off", async () => {
    const copy = game("node still.mjs");
    const { folder, windows, take } = await pictures();
    const taking = take(copy);
    const note = join(folder, "job", "pid");
    await vi.waitFor(() => expect(existsSync(note)).toBe(true), 20_000);
    const pid = Number(readFileSync(note, "utf8"));
    await windows.forget("job");
    expect(await taking).toBeNull();
    await vi.waitFor(() => expect(() => process.kill(pid, 0)).toThrow(), 10_000);
    expect(existsSync(join(folder, "job"))).toBe(false);
  });
});
