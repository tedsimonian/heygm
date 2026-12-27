import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { plainProblem } from "@shared/plainProblem";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { APP_GIT_EMAIL, APP_GIT_NAME, git } from "./git";
import { landBesideFolder, mergeInFolder } from "./localLand";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

const APP = `${APP_GIT_NAME} <${APP_GIT_EMAIL}>`;

/** The two ways a local merge writes a commit: in the project's folder, and beside it. */
const WAYS = ["in the folder", "beside the folder"] as const;

/**
 * Merges on a computer whose Git holds no name, the way a beginner's does.
 * `useConfigOnly` stands in for a computer where Git cannot guess one, such
 * as Windows, since a Linux runner can.
 */
describe("a local merge's commit name and refusal", () => {
  let config: string;
  let repo: string;

  beforeEach(async () => {
    const home = scratchDir("heygm-land-home-");
    config = join(home, ".gitconfig");
    writeFileSync(config, "[user]\n\tuseConfigOnly = true\n");
    vi.stubEnv("HOME", home);
    vi.stubEnv("GIT_CONFIG_GLOBAL", config);
    vi.stubEnv("GIT_CONFIG_NOSYSTEM", "1");
    for (const who of ["AUTHOR", "COMMITTER"])
      for (const what of ["NAME", "EMAIL"]) vi.stubEnv(`GIT_${who}_${what}`, undefined);
    vi.stubEnv("EMAIL", undefined);
    repo = scratchDir("heygm-land-repo-");
    await git(repo, ["init", "-q", "-b", "main"]);
    await save("README.md", "start\n");
    await git(repo, ["checkout", "-q", "-b", "task"]);
    await save("feature.txt", "done\n");
    await git(repo, ["checkout", "-q", "main"]);
    await save("elsewhere.txt", "moved\n");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
  });

  /** A commit under a name of the test's own, which it leaves nowhere. */
  async function save(file: string, words: string): Promise<void> {
    writeFileSync(join(repo, file), words);
    await git(repo, ["add", "-A"]);
    await git(repo, ["-c", "user.name=T", "-c", "user.email=t@localhost", "commit", "-qm", file]);
  }

  async function land(way: (typeof WAYS)[number]): Promise<void> {
    if (way === "beside the folder") await git(repo, ["checkout", "-q", "-b", "elsewhere"]);
    const input = {
      repoDir: repo,
      branch: "task",
      into: "main",
      target: await git(repo, ["rev-parse", "main"]),
      head: await git(repo, ["rev-parse", "task"]),
      message: "integrate task work",
      check: () => {},
    };
    await (way === "in the folder" ? mergeInFolder(input) : landBesideFolder(input));
  }

  /** Who wrote main's newest commit, and how many parents it has. */
  const signed = () => git(repo, ["log", "-1", "--format=%an <%ae> | %cn <%ce> | %p", "main"]);

  it.each(WAYS)("signs as HeyGM with no name saved, %s, and saves none", async (way) => {
    const files = [config, join(repo, ".git", "config")];
    const before = files.map((file) => readFileSync(file, "utf8"));
    await land(way);
    expect(await signed()).toMatch(new RegExp(`^${APP} \\| ${APP} \\| \\w+ \\w+$`));
    expect(await git(repo, ["show", "main:feature.txt"])).toBe("done");
    expect(files.map((file) => readFileSync(file, "utf8"))).toEqual(before);
  });

  it.each(WAYS)("signs as the person where their name is saved, %s", async (way) => {
    writeFileSync(config, "[user]\n\tname = Sam\n\temail = sam@example.com\n");
    await land(way);
    expect(await signed()).toMatch(/^Sam <sam@example\.com> \| Sam <sam@example\.com> \|/);
  });

  it.each(WAYS)("keeps a saved author and fills only the missing committer, %s", async (way) => {
    writeFileSync(
      config,
      "[user]\n\tuseConfigOnly = true\n[author]\n\tname = Sam\n\temail = sam@example.com\n",
    );
    await land(way);
    expect(await signed()).toMatch(new RegExp(`^Sam <sam@example\\.com> \\| ${APP} \\|`));
  });

  it.each(WAYS)("gives Git's own reason, never a clash, %s, and moves nothing", async (way) => {
    // Git refuses an empty name in its environment, which no `-c` outranks.
    vi.stubEnv("GIT_COMMITTER_NAME", "");
    const before = await git(repo, ["rev-parse", "main"]);
    const failure = await land(way).then(
      () => undefined,
      (caught: Error) => caught,
    );
    expect(failure?.message).toMatch(/^Git did not merge task into main: /);
    expect(failure?.message).toContain("empty ident name");
    expect(failure?.message).not.toContain("conflict");
    expect(plainProblem(failure?.message)).toBe(
      "Git on this computer refused the merge - the task's Activity tab has its reason",
    );
    expect(await git(repo, ["rev-parse", "main"])).toBe(before);
    expect(await git(repo, ["status", "--porcelain"])).toBe("");
    expect(existsSync(join(repo, ".git", "MERGE_HEAD"))).toBe(false);
  });
});
