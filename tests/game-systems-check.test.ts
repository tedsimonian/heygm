import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "./helpers/scratchDirs";

// Each case starts one plain Node process, and some a few Git ones.
vi.setConfig({ testTimeout: 20_000 });

/**
 * The game systems skill's checker, run as a helper runs it in a person's
 * game: a plain Node command with nothing installed.
 */
const CHECKER = fileURLToPath(
  new URL(
    "../resources/runbooks/game-craft/skills/game-systems/scripts/check-systems.mjs",
    import.meta.url,
  ),
);

type Item = { id: string; [key: string]: unknown };
type GameMap = { shared: Item[]; systems: Item[]; decisions?: unknown[]; ignore?: string[] };

/** A wallet that owns the gold, a shop that asks it, and monsters that pay. */
function farm(): GameMap {
  return {
    shared: [
      { id: "gold", kind: "resource", owner: "wallet", code: ["state.gold", "earn"], saved: true },
      { id: "sword", kind: "resource", code: ["state.sword"], saved: true },
      { id: "paused", kind: "state", code: ["state.paused"], saved: false },
    ],
    systems: [
      { id: "wallet", does: "Holds gold", files: ["src/wallet.js"], reads: ["gold"] },
      {
        id: "shop",
        does: "Sells swords",
        files: ["src/shop/"],
        adds: ["sword"],
        takes: ["gold"],
        sets: ["paused"],
      },
      {
        id: "combat",
        does: "Monsters at night",
        pace: "tense",
        when: ["night"],
        files: ["src/combat.*"],
        adds: ["gold"],
        reads: ["sword", "paused"],
      },
    ],
  };
}

const CODE = {
  "src/wallet.js": "export const earn = (state, n) => { state.gold += n; };\n",
  "src/shop/shop.js": "earn(state, -10);\nstate.sword += 1;\nstate.paused = true;\n",
  "src/combat.js": "if (!state.paused) earn(state, state.sword);\n",
};

function game(map: GameMap | string, files: Record<string, string> = CODE): string {
  const dir = scratchDir("game-systems-");
  const text = typeof map === "string" ? map : JSON.stringify({ version: 1, ...map });
  put(dir, { ...files, ".heygm/systems.json": text });
  return dir;
}

function put(dir: string, files: Record<string, string>) {
  for (const [name, body] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), body);
  }
}

function check(dir: string, ...args: string[]) {
  const run = spawnSync(process.execPath, [CHECKER, ...args], { cwd: dir, encoding: "utf8" });
  return { code: run.status, said: run.stdout + run.stderr };
}

const FISHING: Item = {
  id: "fishing",
  does: "Wait for a fish",
  pace: "calm",
  when: ["night"],
  adds: ["gold"],
  sets: ["paused"],
};

describe("the game systems checker", () => {
  it("passes a map that matches the code, and asks once about the loop that feeds itself", () => {
    const { code, said } = check(game(farm()));
    expect(said).toContain("ASK feeds-itself:gold:combat+shop");
    expect(said).toContain("gold → (shop) sword → (combat) gold");
    expect(said).toContain("0 to fix, 1 to ask about");
    expect(code).toBe(0);
  });

  it("finds how a planned system clashes with the older ones before any code exists", () => {
    const map = farm();
    map.systems.push({ ...FISHING, planned: true });
    const { code, said } = check(game(map), "--touch", "fishing");
    expect(said).toContain("can change wallet, through gold");
    expect(said).toContain("can change combat, through gold, paused");
    expect(said).toContain("is in the save file: gold.");
    expect(said).toContain("ASK two-sources:gold:combat+fishing");
    expect(said).toContain("ASK two-hands:paused:fishing+shop");
    expect(said).toContain("ASK two-moods:night:combat+fishing");
    expect(said).not.toContain("feeds-itself");
    expect(code).toBe(0);
  });

  it("keeps a decision quiet until another system joins that clash", () => {
    const map = farm();
    map.decisions = [
      { clash: "feeds-itself:gold:combat+shop", why: "Prices rise." },
      { clash: "two-sources:gold:combat+fishing", why: "Fishing is slow." },
    ];
    map.systems.push({ ...FISHING, planned: true });
    const settled = check(game(map), "--touch", "fishing").said;
    expect(settled).toContain("already decided, two-sources:gold:combat+fishing: Fishing is slow.");
    expect(settled).not.toContain("ASK two-sources");
    map.systems.push({ id: "mining", does: "Dig", adds: ["gold"], planned: true });
    const joined = check(game(map)).said;
    expect(joined).toContain("ASK two-sources:gold:combat+fishing+mining");
    expect(joined).toContain("Nothing raises two-sources:gold:combat+fishing any more.");
  });

  it.each([
    ["a write", "state.gold += 20;"],
    ["a step up", "state.gold++;"],
    ["a step down first", "--state.gold;"],
  ])("refuses %s from outside the system that owns it", (_name, line) => {
    const { code, said } = check(game(farm(), { ...CODE, "src/combat.js": `${line}\n` }));
    expect(said).toContain("FIX outside-write:gold:combat");
    expect(said).toContain("src/combat.js:1");
    expect(code).toBe(1);
  });

  it.each([
    ["a comparison", "if (state.gold === 3 || state.gold >= 5) earn(state, state.sword);"],
    ["a comment", "// state.gold = 3\nearn(state, state.sword); /* state.gold = 1 */"],
    ["a longer name", "myState.goldFish = 3; earn(state, state.sword);"],
  ])("does not take %s for a write", (_name, line) => {
    expect(check(game(farm(), { ...CODE, "src/combat.js": `${line}\n` })).code).toBe(0);
  });

  it.each([
    ["GDScript", "src/combat.gd", "# state.gold = 1\nstate.sword -= 1\n"],
    ["Lua", "src/combat.lua", "-- state.gold = 1\nstate.sword = state.sword - 1\n"],
    ["C#", "src/combat.cs", "/* state.gold = 1; */\nstate.sword -= 1;\n"],
  ])("reads %s, and says what the map leaves out", (_name, file, body) => {
    const { "src/combat.js": _gone, ...rest } = CODE;
    const { code, said } = check(game(farm(), { ...rest, [file]: body }));
    expect(said).toContain(
      `${file}:2 changes sword, and the map does not say so. Add it to combat.`,
    );
    expect(said).not.toContain("outside-write");
    expect(code).toBe(1);
  });

  it("refuses code no system claims, unless the map ignores it", () => {
    const files = { ...CODE, "src/weather.js": "export {};\n" };
    const { code, said } = check(game(farm(), files));
    expect(said).toContain("No system claims src/weather.js.");
    expect(code).toBe(1);
    expect(check(game({ ...farm(), ignore: ["src/weather.js"] }, files)).code).toBe(0);
  });

  it("gives a file two systems claim to the first, and says so once", () => {
    const map = farm();
    map.systems.push({ id: "screens", does: "Menus", files: ["src/*.js"] });
    const { said } = check(game(map));
    expect(said).toContain("FIX two-homes:src/combat.js");
    expect(said).not.toContain("not-on-map");
    expect(said).toContain("NOTE unlinked");
  });

  it("asks what a planned system that touches nothing is for", () => {
    const map = farm();
    map.systems.push({ id: "photos", does: "Take pictures", planned: true });
    expect(check(game(map)).said).toContain("ASK alone:photos");
  });

  it("finds what the changed files reach, a deleted file too, and not what others merged", () => {
    const dir = game(farm());
    const git = (...args: string[]) =>
      execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@example.com", ...args], {
        cwd: dir,
      });
    git("init", "-q", "-b", "main");
    git("add", "-A");
    git("commit", "-qm", "one");
    git("switch", "-qc", "work");
    expect(check(dir, "--changed", "main").said).toContain("No system was touched.");
    git("switch", "-q", "main");
    put(dir, { "src/wallet.js": `${CODE["src/wallet.js"]}\n` });
    git("commit", "-qam", "two");
    git("switch", "-q", "work");
    git("rm", "-q", "src/shop/shop.js");
    const { said } = check(dir, "--changed", "main");
    expect(said).toContain("shop: Sells swords");
    expect(said).not.toContain("wallet: Holds gold");
    expect(check(dir, "--changed", "nowhere").code).toBe(2);
  });

  it("draws the touched system with the older ones around it, and keeps names as text", () => {
    const map = farm();
    map.systems.push({ ...FISHING, name: "Fish & <b>chips</b>", planned: true });
    const dir = game(map);
    check(dir, "--touch", "fishing", "--picture", "out.svg");
    const svg = readFileSync(join(dir, "out.svg"), "utf8");
    expect(svg).toContain("Fish &#38; &#60;b&#62;chips&#60;/b&#62;");
    expect(svg).toContain(">combat</text>");
    expect(svg).toContain("stroke-dasharray");
    expect(check(dir, "--picture", "out.svg").code).toBe(2);
  });

  it("names every mistake in the map at once", () => {
    const map = farm();
    map.shared.push({ id: "mood", kind: "feeling", saved: false });
    map.systems.push({ id: "Bad Name", does: "Something", files: ["x"], adds: ["paused", "gems"] });
    const { code, said } = check(game(map));
    expect(said).toContain('mood.kind must be "resource"');
    expect(said).toContain('the id "Bad Name" must be lower-case');
    expect(said).toContain("adds paused, which is a state. Say sets.");
    expect(said).toContain('names "gems", and shared has no such id');
    expect(code).toBe(2);
    expect(check(game("{")).said).toContain("is not JSON");
  });
});
