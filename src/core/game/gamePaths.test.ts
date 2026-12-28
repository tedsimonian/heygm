import { execFileSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { GamePaths } from "./gamePaths";

const git = (path: string, ...args: string[]) =>
  execFileSync("git", ["-C", path, ...args], { encoding: "utf8" }).trim();

function setUp(setupKind = "init") {
  const path = scratchDir("game-paths-");
  git(path, "init", "-q", "-b", "main");
  const repo = { id: "r1", name: "Moth Post", path, kind: "project", setupKind } as RepoView;
  const paths = new GamePaths({
    repos: { list: () => [repo], get: (id) => (id === repo.id ? repo : undefined) },
    now: () => new Date("2026-12-26T12:00:00Z"),
  });
  const read = (name: string) => readFileSync(join(path, "game", name), "utf8");
  return { path, paths, read, game: join(path, "game") };
}
const start = async (kind?: string) => {
  const set = setUp(kind);
  await set.paths.start("r1", { name: "Moth Post", way: "idea" });
  return set;
};

describe("GamePaths", () => {
  it("lists only projects that have a path", async () => {
    const { paths } = setUp();
    await expect(paths.list()).resolves.toEqual([]);
    await expect(paths.open("r1")).rejects.toThrow(m.gamePathMissing());
    await paths.start("r1", { name: "Moth Post", way: "idea" });
    await expect(paths.list()).resolves.toMatchObject([
      { repoId: "r1", name: "Moth Post", step: "idea", problem: null },
    ]);
  });

  it("opens a game that is already started and keeps its answers", async () => {
    const { paths } = await start();
    await paths.change("r1", { set: { genre: "action2d" } });
    const again = await paths.start("r1", { name: "Something else", way: "help" });
    expect(again.journey).toMatchObject({
      name: "Moth Post",
      answers: { genre: "action2d", way: "idea" },
    });
  });

  it("keeps every one of many changes sent at once", async () => {
    const { paths } = await start();
    await Promise.all([
      paths.change("r1", { set: { genre: "action2d" } }),
      paths.change("r1", { set: { size: "small" } }),
      paths.change("r1", { set: { pitch: "A moth carries letters." } }),
    ]);
    expect((await paths.open("r1")).journey.answers).toMatchObject({
      genre: "action2d",
      size: "small",
      pitch: "A moth carries letters.",
    });
  });

  it("writes a step's page when it ends, and keeps it in the history of a project the app made", async () => {
    const { paths, path, read, game } = await start();
    await paths.change("r1", { set: { pitch: "A moth.\n# Not a heading" } });
    expect(existsSync(join(game, "concept.md"))).toBe(false);
    const view = await paths.change("r1", { step: { id: "idea", to: "passed" } });
    expect(read("concept.md")).toContain("- **The idea, in their words:** A moth. # Not a heading");
    expect(read("concept.md")).toContain("_Not answered yet._");
    expect(view.kept).toBe(true);
    expect(git(path, "ls-files")).toContain("game/concept.md");
  });

  it("writes the engine and the look when chosen, for the GM to build with before their steps end", async () => {
    const { paths, read, game } = await start();
    await paths.change("r1", { step: { id: "idea", to: "passed" } });
    expect(existsSync(join(game, "engine.md"))).toBe(false);
    await paths.change("r1", { set: { engine: { kind: "none" } } });
    expect(read("engine.md")).toContain("no engine, plain code");
    expect(read("concept.md")).toContain("- **Core game loop:** nobody has played it yet");
    expect(existsSync(join(game, "look.md"))).toBe(false);
    await paths.change("r1", { set: { style: "paper", roughGame: "yes" } });
    expect(read("look.md")).toContain("paper cut-outs");
    expect(read("concept.md")).toContain("- **Core game loop:** played, and people want more");
    expect(existsSync(join(game, "release.md"))).toBe(false);
    await paths.change("r1", { set: { comfort: ["captions"], stores: ["itch", "website"] } });
    expect(read("release.md")).toContain("text on screen for every sound that matters");
    expect(read("release.md")).toContain("itch.io, their own website");
    expect(read("release.md")).toContain("never publish, post or send anything for them");
    // Only an engine the app does not list has the line that keeps the engine page's promise.
    const promise = "read the official manual of the installed version";
    await paths.change("r1", { set: { engine: { kind: "listed", id: "godot" } } });
    expect(read("engine.md")).not.toContain(promise);
    await paths.change("r1", { set: { engine: { kind: "other", name: "School Engine" } } });
    expect(read("engine.md")).toContain("- **Engine:** School Engine");
    expect(read("engine.md")).toContain(promise);
    await paths.change("r1", { clear: ["engine"] });
    expect(read("engine.md")).toContain("- **Engine:** _Not answered yet._");
  });

  it("commits the plan alone, and nothing in a folder the person brought", async () => {
    const made = await start();
    writeFileSync(join(made.path, "mine.txt"), "mine");
    git(made.path, "add", "mine.txt");
    await made.paths.change("r1", { leave: true });
    expect(git(made.path, "ls-files", "-s", "--", "mine.txt")).not.toBe("");
    expect(git(made.path, "show", "--name-only", "--format=", "HEAD")).not.toContain("mine.txt");

    const brought = await start("folder");
    const view = await brought.paths.change("r1", { step: { id: "idea", to: "passed" } });
    expect(view.kept).toBe(false);
    expect(() => git(brought.path, "rev-parse", "--verify", "-q", "HEAD")).toThrow();
  });

  it("commits an answer or a play before a merge, and only the game's own files", async () => {
    const { path, paths } = await start();
    await paths.change("r1", { step: { id: "idea", to: "passed" } });
    await paths.change("r1", { played: { step: "prototype", how: "here" } });
    writeFileSync(join(path, "mine.txt"), "mine");
    expect(git(path, "status", "--porcelain")).toContain("game/journey.json");
    await paths.keepBeforeLanding(join(path, "elsewhere"));
    expect(git(path, "status", "--porcelain")).toContain("game/journey.json");
    await paths.keepBeforeLanding(path);
    expect(git(path, "status", "--porcelain")).toBe("?? mine.txt");
  });

  it("leaves a page the person changed alone, and says which", async () => {
    const { paths, read, game } = await start();
    await paths.change("r1", { step: { id: "idea", to: "passed" } });
    writeFileSync(join(game, "setup.md"), "my own words");
    const view = await paths.change("r1", { set: { purpose: "fun" } });
    expect(view.ownPages).toEqual(["setup.md"]);
    expect(read("setup.md")).toBe("my own words");
  });

  it.each([
    ["damaged", "{ not json", "unreadable"],
    ["newer", JSON.stringify({ version: 99 }), "newer"],
  ])("never writes over a %s file", async (_name, text, problem) => {
    const { paths, read, game } = await start();
    writeFileSync(join(game, "journey.json"), text);
    await expect(paths.change("r1", { set: { size: "tiny" } })).rejects.toThrow();
    await expect(paths.start("r1", { name: "New", way: "idea" })).rejects.toThrow();
    await expect(paths.list()).resolves.toMatchObject([{ problem }]);
    expect(read("journey.json")).toBe(text);
  });

  it("refuses to write through a link", async () => {
    const { paths, path } = setUp();
    const outside = scratchDir("game-outside-");
    symlinkSync(outside, join(path, "game"));
    await expect(paths.start("r1", { name: "Moth Post", way: "idea" })).rejects.toThrow(
      m.gameFolderRefused({ path: join(path, "game") }),
    );
    expect(readdirSync(outside)).toEqual([]);
  });

  it("copies a picture under a free name and records whose it is", async () => {
    const { paths, game } = await start();
    const from = scratchDir("game-pictures-");
    writeFileSync(join(from, "My tree!.PNG"), "png");
    await paths.addPicture("r1", join(from, "My tree!.PNG"), true);
    const { journey } = await paths.addPicture("r1", join(from, "My tree!.PNG"), false);
    expect(journey.pictures.map(({ file, mine }) => ({ file, mine }))).toEqual([
      { file: "My-tree.png", mine: true },
      { file: "My-tree-2.png", mine: false },
    ]);
    expect(readdirSync(join(game, "art")).sort()).toEqual(["My-tree-2.png", "My-tree.png"]);
    mkdirSync(join(from, "folder.png"));
    await expect(paths.addPicture("r1", join(from, "folder.png"), true)).rejects.toThrow(
      m.gamePictureGone(),
    );
    writeFileSync(join(from, "My notes.TXT"), "a ferry");
    const { journey: noted } = await paths.addPicture("r1", join(from, "My notes.TXT"), false);
    expect(noted.pictures.at(-1)).toMatchObject({ file: "My-notes.txt", mine: false });
    // A pasted screenshot is in no folder, so it comes whole, and its name leads nowhere.
    const data = Buffer.from("shot").toString("base64");
    const { journey: shot } = await paths.addPicture("r1", { name: "../../shot.png", data }, false);
    expect(shot.pictures.at(-1)).toMatchObject({ file: "shot.png", mine: false });
    expect(readFileSync(join(game, "art", "shot.png"), "utf8")).toBe("shot");
  });

  it("writes the person's own words where a listed answer would stand, and beside a list", async () => {
    const { paths, read } = await start();
    await paths.change("r1", {
      set: { platforms: ["web"], genre: "action2d" },
      own: { purpose: "A gift for my sister", platforms: "The screen in our car" },
    });
    const { journey } = await paths.change("r1", {
      own: { genre: "Letters by moonlight" },
      step: { id: "idea", to: "passed" },
    });
    expect(journey.answers.genre).toBeUndefined();
    expect(journey.answers.platforms).toEqual(["web"]);
    const pages = `${read("setup.md")}\n${read("concept.md")}`;
    for (const words of ["A gift for my sister", "The screen in our car", "Letters by moonlight"])
      expect(pages).toContain(`in their words: ${words}`);
  });

  it("shows an added picture, and takes it away again without touching the person's own file", async () => {
    const { paths } = await start();
    const from = join(scratchDir("game-pictures-"), "map.png");
    writeFileSync(from, "png");
    await paths.addPicture("r1", from, true);
    await expect(paths.picture("r1", "map.png")).resolves.toEqual({
      type: "image/png",
      data: Buffer.from("png").toString("base64"),
    });
    const { journey } = await paths.change("r1", { removePicture: "map.png" });
    expect(journey.pictures).toEqual([]);
    expect(existsSync(from)).toBe(true);
  });

  it("starts with the whole idea the person wrote, however long", async () => {
    const { paths, read } = setUp();
    const pitch = `You steer a small ferry. ${"More about the river. ".repeat(200)}`.trim();
    const { journey } = await paths.start("r1", {
      name: "Little Ferry",
      way: "idea",
      pitch,
      genre: "action2d",
    });
    expect(journey.answers).toMatchObject({ pitch, genre: "action2d", look: "2d" });
    await paths.change("r1", { step: { id: "idea", to: "skipped" } });
    expect(read("concept.md")).toContain(pitch);
  });

  it("goes on to Build when the plan is approved, and only from the Plan step", async () => {
    const { paths } = await start();
    await paths.planApproved("r1");
    expect((await paths.open("r1")).journey.step).toBe("idea");
    for (const id of ["idea", "prototype"] as const)
      await paths.change("r1", { step: { id, to: "skipped" } });
    await paths.planApproved("r1");
    const { journey } = await paths.open("r1");
    expect(journey).toMatchObject({ step: "build", answers: { gamePlan: "yes" } });
    expect(journey.steps.plan?.state).toBe("passed");
    await paths.planApproved("no-game-here");
  });
});
