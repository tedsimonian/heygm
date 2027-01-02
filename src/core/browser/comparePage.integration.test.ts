import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import { chromePages, chromeProgram } from "../../../tests/helpers/playtestPages";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { decodePng } from "../playtest/picture";
import { comparePage, readPresses } from "./comparePage";
import { takenPictures } from "./takenPictures";

// Two short plays in a hidden Chrome (docs/test-cohorts.md budget).
vi.setConfig({ testTimeout: 60_000 });

const chrome = chromeProgram();
/** A title that Enter leaves, then a field with one cactus of a color. */
const game = (color: string, more = "") =>
  `<!doctype html><body style="margin:0;background:#123"><script>
   addEventListener("keydown", (e) => { if (e.key === "Enter") document.body.innerHTML =
     '<div style="background:#fff;height:100vh"><div style="position:fixed;left:300px;top:200px;width:60px;height:80px;background:${color}"></div></div>'; });
   ${more}</script>`;

function project() {
  const root = scratchDir("heygm-compare-");
  const workingCopy = join(root, "game");
  const run = (...args: string[]) =>
    execFileSync("git", ["-c", "user.name=T", "-c", "user.email=t@localhost", ...args], {
      cwd: workingCopy,
      encoding: "utf8",
    }).trim();
  execFileSync("git", ["init", "-q", workingCopy]);
  const write = (text: string) => writeFileSync(join(workingCopy, "index.html"), text);
  const commit = (message: string) => {
    run("add", "-A");
    run("commit", "-qm", message);
    return run("rev-parse", "HEAD");
  };
  const places = {
    pages: chromePages(chrome),
    evidenceDir: join(root, "evidence"),
    workingCopy,
    tempDir: join(root, "temp"),
  };
  return { run, write, commit, places };
}

describe.skipIf(!chrome)("a page before and after a change", () => {
  it("plays both versions the same way, and says what changed and where", async () => {
    const { write, commit, run, places } = project();
    write(game("rgb(0,160,0)"));
    const base = commit("green");
    write(game("rgb(0,0,255)", 'console.error("no sound");'));
    const answer = await comparePage(
      { page: "index.html", name: "Cactus", press: "Enter", after: 0.3 },
      places,
    );
    expect(answer.refused, answer.text).toBeUndefined();
    expect(answer.text).toContain("within x 300 to 360, y 200 to 280 of 1280x720");
    expect(answer.text).toContain("0.5% of the picture changed");
    expect(answer.text).toContain("The page logged now: ERROR: no sound");
    const views = JSON.parse(answer.text.slice(answer.text.indexOf('{"id"')));
    expect(views).toMatchObject({
      id: "cactus",
      kind: "changed",
      before: [{ captureHead: base }],
      after: [
        { captureHead: "<your commit>", inspected: expect.stringContaining("once you looked") },
      ],
    });
    const at = (name: string, x: number, y: number) => {
      const { rgb, width } = decodePng(readFileSync(join(places.evidenceDir, name)));
      return [...rgb.subarray((y * width + x) * 3, (y * width + x) * 3 + 3)];
    };
    expect(at("cactus-before.png", 330, 240)).toEqual([0, 160, 0]);
    expect(at("cactus-after.png", 330, 240)).toEqual([0, 0, 255]);
    // Side by side: before on the left, after on the right.
    expect(at("cactus-both.png", 165, 120)).toEqual([0, 160, 0]);
    expect(at("cactus-both.png", 648 + 165, 120)).toEqual([0, 0, 255]);
    // The card takes both as photographs, and nothing of the older version is left.
    expect((await takenPictures(places.evidenceDir)).size).toBe(2);
    expect(readdirSync(places.tempDir)).toEqual([]);
    expect(run("status", "--porcelain")).toBe("M index.html");

    const now = commit("blue");
    const again = await comparePage({ page: "index.html", from: base, after: 0 }, places);
    // Without the press both still show the title, and it says so.
    expect(again.text).toContain("show no difference");
    expect(again.text).toContain(`"captureHead":"${now}"`);
  });

  it("refuses what it cannot compare, and says what to do", async () => {
    const { write, commit, places } = project();
    write(game("red"));
    commit("one");
    const ask = async (input: Partial<Parameters<typeof comparePage>[0]>) =>
      (await comparePage({ page: "index.html", ...input }, places)).text;
    expect(await ask({})).toContain("--from");
    expect(await ask({ from: "nothing" })).toContain("There is no commit nothing");
    expect(await ask({ page: "../index.html" })).toContain("of your working copy");
    expect(await ask({ press: "Enter:30" })).toContain("15 seconds");
    expect(await ask({ press: "Jump" })).toContain("--press takes keys");
    writeFileSync(join(places.workingCopy, "new.html"), "<p>new");
    expect(await ask({ page: "new.html" })).toContain("it is new");
    write("<script>missing()</script>");
    expect(existsSync(places.evidenceDir)).toBe(false);
  });
});

describe("what --press says", () => {
  it("reads keys, held keys and clicks, and nothing else", () => {
    expect(readPresses("Enter ArrowUp:2 click:0.5,0.25")).toEqual([
      { key: "Enter", ms: 80 },
      { key: "ArrowUp", ms: 2000 },
      { x: 0.5, y: 0.25 },
    ]);
    for (const wrong of ["Jump", "Enter:x", "click:2,0", "a:1:2"])
      expect(readPresses(wrong), wrong).toBeUndefined();
  });
});
