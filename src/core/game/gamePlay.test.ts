import { mkdir, mkdtemp, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import { GAME_MAP_FILE } from "@shared/factory/gameMap";
import * as m from "@shared/i18n/messages.generated";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { GamePlay, lookAtGame } from "./gamePlay";

let root: string;
beforeEach(async () => {
  root = await mkdtemp(join(tmpdir(), "heygm-play-"));
});
afterEach(() => rm(root, { recursive: true, force: true }));

const put = async (path: string, text = "") => {
  await mkdir(dirname(join(root, path)), { recursive: true });
  await writeFile(join(root, path), text);
};
const map = (start: string) =>
  JSON.stringify({
    version: 1,
    start,
    checks: [{ id: "opens", kind: "play", what: "It opens", run: "true" }],
  });

function player(copies: Record<string, string> = {}) {
  const opened: string[] = [];
  const play = new GamePlay({
    copies: () => Object.values(copies),
    copyOf: (taskId) => copies[taskId] ?? null,
    openExternal: async (url) => void opened.push(url),
    opensWithinMs: 5_000,
  });
  return { play, opened, repo: { id: "ferry", path: join(root, "project") } };
}
const url = (path: string) => pathToFileURL(join(root, path)).href;

describe("playing a game", () => {
  it("opens the page of a merged first version, which stands beside the game's notes", async () => {
    await put("project/game/index.html");
    await put("project/game/vision.md");
    const { play, opened, repo } = player();
    await play.play(repo);
    expect(opened).toEqual([url("project/game/index.html")]);
  });

  it("opens the build that waits for the person before the one they already have", async () => {
    await put("project/index.html");
    await put("copy/index.html");
    const { play, opened, repo } = player({ t1: join(root, "copy") });
    await play.play(repo);
    // Once merged, the task has no copy of its own, and its work is in the project.
    await play.play(repo, "t2");
    expect(opened).toEqual([url("copy/index.html"), url("project/index.html")]);
  });

  it("does not open the older game for a card whose own build has nothing to play", async () => {
    await put("project/index.html");
    await put("copy/notes.md");
    const { play, repo } = player({ t1: join(root, "copy") });
    expect(await play.find(repo, "t1")).toBeNull();
    await expect(play.play(repo, "t1")).rejects.toThrow(m.gamePlayNothing());
  });

  it("leaves a page alone that needs a build first, and opens the built one", async () => {
    await put("project/index.html");
    await put("project/package.json", "{}");
    const { play, opened, repo } = player();
    expect(await play.find(repo)).toBeNull();
    await put("project/dist/index.html");
    await play.play(repo);
    expect(opened).toEqual([url("project/dist/index.html")]);
  });

  it("starts the command of the game's map in the game's folder", async () => {
    await put("project/index.html");
    await put(`project/${GAME_MAP_FILE}`, map(`node -e "require('fs').writeFileSync('ran','')"`));
    const { play, opened, repo } = player();
    await play.play(repo);
    expect(opened).toEqual([]);
    await rm(join(root, "project/ran"));
  });

  it("says so when the game ends at once with an error", async () => {
    await put(`project/${GAME_MAP_FILE}`, map(`node -e "process.exit(3)"`));
    const { play, repo } = player();
    await expect(play.play(repo)).rejects.toThrow(m.gamePlayFailed());
  });
});

describe("looking at a game somebody has", () => {
  it("reads its engine, and says nothing it does not know", async () => {
    await put("moth/project.godot", "config_version=5");
    await put("plain/readme.txt");
    expect(await lookAtGame(join(root, "moth"))).toEqual({ name: "moth", engine: "godot" });
    expect(await lookAtGame(join(root, "plain"))).toEqual({ name: "plain", engine: null });
    await expect(lookAtGame(join(root, "gone"))).rejects.toThrow(m.gameLookFailed());
  });
});
