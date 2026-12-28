import { execFileSync } from "node:child_process";
import { mkdirSync, truncateSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { APP_GIT_IDENTITY } from "../workspace/git";
import { keepWholeGame } from "./gameHistory";

const git = (path: string, ...args: string[]) =>
  execFileSync("git", ["-C", path, ...args], { encoding: "utf8" }).trim();
const ME = ["-c", "user.name=Me", "-c", "user.email=me@example.com"];
const saved = (path: string) => git(path, "-c", "core.quotepath=off", "ls-files").split("\n");

/** A folder as adding a project leaves it: git, and one empty save by the app or by the person. */
function added(files: Record<string, string>, by = APP_GIT_IDENTITY) {
  const path = scratchDir("game-history-");
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(join(path, name, ".."), { recursive: true });
    writeFileSync(join(path, name), text);
  }
  git(path, "init", "-q", "-b", "main");
  git(path, ...by, "commit", "-q", "--allow-empty", "-m", "initialize fleet project");
  return path;
}

describe("keepWholeGame", () => {
  it("saves a game that came without a history, and what changes in it later", async () => {
    const path = added({ "index.html": "ball", "art/red ball ö.png": "png" });
    await keepWholeGame(path);
    expect(saved(path).sort()).toEqual(["art/red ball ö.png", "index.html"]);
    writeFileSync(join(path, "index.html"), "yellow ball");
    await keepWholeGame(path);
    expect(git(path, "status", "--porcelain")).toBe("");
    expect(git(path, "show", "HEAD:index.html")).toBe("yellow ball");
    const before = git(path, "rev-parse", "HEAD");
    await keepWholeGame(path);
    expect(git(path, "rev-parse", "HEAD")).toBe(before);
  });

  it("never touches a history of the person's own", async () => {
    const empty = added({ "index.html": "ball" }, ME);
    await keepWholeGame(empty);
    expect(git(empty, "status", "--porcelain")).toBe("?? index.html");

    const full = added({ "index.html": "ball" });
    git(full, "add", "index.html");
    git(full, ...ME, "commit", "-q", "-m", "mine");
    writeFileSync(join(full, "new.txt"), "new");
    await keepWholeGame(full);
    expect(git(full, "status", "--porcelain")).toBe("?? new.txt");
  });

  it("leaves out keys, what the engine makes again, folders with their own history and huge files", async () => {
    const path = added({
      "ProjectSettings/ProjectVersion.txt": "m_EditorVersion: 6000.0.1f1",
      "Assets/ball.cs": "class Ball {}",
      "Library/cache.bin": "cache",
      ".env": "KEY=1",
      "deploy.pem": "secret",
      "movie [1] #2.mp4": "",
      "other/readme.txt": "theirs",
    });
    truncateSync(join(path, "movie [1] #2.mp4"), 101 * 1024 * 1024);
    git(path, "init", "-q", "other");
    git(join(path, "other"), ...ME, "commit", "-q", "--allow-empty", "-m", "theirs");
    await keepWholeGame(path);
    expect(saved(path).sort()).toEqual(["Assets/ball.cs", "ProjectSettings/ProjectVersion.txt"]);
    expect(git(path, "status", "--porcelain")).toBe("");
  });

  it("keeps an ordinary folder whose name an engine uses for its own files", async () => {
    const path = added({ "index.html": "ball", "Library/books.json": "[]" });
    await keepWholeGame(path);
    expect(saved(path)).toContain("Library/books.json");
  });
});
