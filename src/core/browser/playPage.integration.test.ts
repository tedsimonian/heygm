import { mkdirSync, writeFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { decodePng } from "../playtest/picture";
import { type BrowserPlayInput, TurnPlays } from "./playPage";
import { takenPictures } from "./takenPictures";

// A few short plays in a hidden Chrome (docs/test-cohorts.md budget).
vi.setConfig({ testTimeout: 60_000 });

const chrome = chromeProgram();
/** A start button, a player that ArrowRight moves, a day that ends after 30 seconds, and a saved best. */
const GAME = `<!doctype html><body style="margin:0;background:#123">
<button id="start">Play now</button><p id="best"></p><script>
let x = 0, day = 0, held = false, state = "menu", steps = [];
best.textContent = localStorage.best ?? "none";
start.onclick = () => { state = "play"; start.remove(); };
addEventListener("keydown", (e) => { if (e.key === "ArrowRight") held = true; });
addEventListener("keyup", () => { held = false; });
let last = performance.now();
requestAnimationFrame(function step(t) {
  const dt = Math.min(0.05, (t - last) / 1000); last = t;
  if (state === "play") { steps.push(dt); day += dt; if (held) x += 100 * dt; }
  if (day >= 30 && state === "play") { state = "night"; localStorage.best = "1 day"; document.body.style.background = "#fff"; }
  requestAnimationFrame(step);
});
</script>`;

function project(game = GAME) {
  const root = scratchDir("heygm-play-");
  const places = {
    pages: chromePages(chrome),
    evidenceDir: join(root, "evidence"),
    workingCopy: join(root, "game"),
    tempDir: join(root, "temp"),
  };
  for (const dir of [places.workingCopy, places.tempDir]) mkdirSync(dir);
  writeFileSync(join(places.workingCopy, "index.html"), game);
  const plays = new TurnPlays();
  const play = (script: string | string[], more: Partial<BrowserPlayInput> = {}) => {
    const scripts = [script].flat().map((text, n) => {
      const at = join(places.tempDir, `play-${n}.js`);
      writeFileSync(at, text);
      return at;
    });
    return plays.play("t1", { page: "index.html", scripts, ...more }, places);
  };
  return { places, plays, play };
}

describe.skipIf(!chrome)("a page played from one script", () => {
  it("plays a whole day in seconds, checks it, photographs it and keeps what the game saved", async () => {
    const { play, places } = project();
    const began = performance.now();
    const answer = await play(
      [
        `await play.photo("menu");
         await play.click("Play now");
         await play.key("ArrowRight", 1);
         await play.check("ArrowRight moves the player", () => x > 80 && x < 130, x);
         await play.until(() => state === "night", 40);
         await play.check("every step is the usual one", () => steps.every((dt) => dt < 0.02));
         await play.photo("night"); // the end`,
        `await play.check("the best day is kept", best.textContent === "1 day", best.textContent);`,
      ],
      { speed: 10 },
    );
    expect(answer.refused, answer.text).toBeUndefined();
    expect(answer.text).toContain("3 of 3 checks passed");
    expect(answer.text).toMatch(/^Clean: /);
    expect(answer.text).toContain("ok: the best day is kept (saw 1 day)");
    // Thirty seconds of game, ten times faster.
    expect(performance.now() - began).toBeLessThan(20_000);
    const night = await readFile(join(places.evidenceDir, "night.png"));
    expect([...(await decodePng(night)).rgb.subarray(-3)]).toEqual([255, 255, 255]);
    expect((await takenPictures(places.evidenceDir)).size).toBe(2);
    const sheet = decodePng(await readFile(join(places.evidenceDir, "play-sheet.png")));
    expect(sheet.width).toBe(900);
  });

  it("says what failed, and goes on after a failed check but not after a throw", async () => {
    const { play } = project(GAME.replace("steps = []", 'steps = []; console.error("no sound")'));
    const failed = await play(
      `await play.check("starts by itself", state === "play", state);
       await play.click("#start");
       await play.check("starts", () => state === "play");
       await play.click("Quit");
       await play.check("never asked", true);`,
    );
    expect(failed.text).toMatch(/^Not clean: .* 1 of 2 checks passed/);
    expect(failed.text).toContain("FAILED: starts by itself (saw menu)");
    expect(failed.text).toContain("nothing shown matches Quit");
    expect(failed.text).toContain("ERROR: no sound");
    expect((await play("await play.wait(")).text).toContain("SyntaxError");
  });

  it("refuses a third whole play after a clean one, and still plays a part", async () => {
    const { play, plays } = project();
    const good = 'await play.check("shows", true);';
    await play(good);
    // A play that found a fault is followed by another, however many there were.
    expect((await play('await play.check("shows", false);')).text).toMatch(/^Not clean/);
    expect((await play(good)).text).toMatch(/^Clean/);
    const third = await play(good);
    expect(third.refused).toBeTruthy();
    expect(third.text).toContain("--part");
    expect((await play('await play.photo("menu");', { part: true })).text).toContain("menu.png");
    plays.began("t1");
    expect((await play(good)).text).toMatch(/^Clean/);
  });

  it("stops a play that never ends", async () => {
    const { play } = project();
    const answer = await play("await new Promise(() => {});", { part: true });
    expect(answer.text).toContain("Stopped after 12 seconds");
  });
});

describe("presses by hand", () => {
  it("end at sixty in a turn on the game's own page, and never on another page", () => {
    const plays = new TurnPlays();
    const press = (times: number) =>
      Array.from({ length: times }, () => plays.handStep("t1")).at(-1);
    plays.opened("t1", false);
    expect(press(100)).toBeUndefined();
    plays.opened("t1", true);
    expect(press(60)).toBeUndefined();
    expect(press(1)).toContain("play index.html --script");
    plays.began("t1");
    expect(press(1)).toBeUndefined();
  });
});
