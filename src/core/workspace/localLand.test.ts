import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { APP_GIT_EMAIL, APP_GIT_NAME } from "./git";
import { landBesideFolder, mergeInFolder } from "./localLand";

/** A game folder whose `main` moved on after the task's branch left it, with no saved name. */
function movedOnRepo() {
  const dir = scratchDir("heygm-local-land-");
  const run = (...args: string[]) =>
    execFileSync("git", args, {
      cwd: dir,
      encoding: "utf8",
      env: {
        ...process.env,
        GIT_CONFIG_GLOBAL: "/dev/null",
        GIT_CONFIG_NOSYSTEM: "1",
        GIT_AUTHOR_NAME: "Seed",
        GIT_AUTHOR_EMAIL: "seed@example.com",
        GIT_COMMITTER_NAME: "Seed",
        GIT_COMMITTER_EMAIL: "seed@example.com",
      },
    }).trim();
  const commit = (file: string) => {
    writeFileSync(join(dir, file), file);
    run("add", file);
    run("commit", "-qm", file);
    return run("rev-parse", "HEAD");
  };
  run("init", "-q", "-b", "main");
  // Empty names win over whatever this computer saved, as on one that saved none.
  run("config", "user.name", "");
  run("config", "user.email", "");
  run("config", "user.useConfigOnly", "true");
  commit("start.txt");
  run("switch", "-qc", "task");
  const head = commit("ferry.txt");
  run("switch", "-q", "main");
  const target = commit("harbor.txt");
  return { dir, run, merge: { repoDir: dir, branch: "task", into: "main", target, head } };
}

const landedBy = (run: (...args: string[]) => string) =>
  run("log", "-1", "--format=%an <%ae>|%cn <%ce>", "main");
const APP = `${APP_GIT_NAME} <${APP_GIT_EMAIL}>`;

test("work lands in a game folder on a computer where git has no name", async () => {
  const { run, merge } = movedOnRepo();
  await mergeInFolder({ ...merge, message: "Add the ferry" });
  expect(landedBy(run)).toBe(`${APP}|${APP}`);
  expect(run("ls-files").split("\n")).toEqual(["ferry.txt", "harbor.txt", "start.txt"]);
});

test("work lands beside a folder on another branch where git has no name", async () => {
  const { run, merge } = movedOnRepo();
  run("switch", "-qc", "elsewhere");
  await landBesideFolder({ ...merge, message: "Add the ferry", check: () => {} });
  expect(landedBy(run)).toBe(`${APP}|${APP}`);
});
