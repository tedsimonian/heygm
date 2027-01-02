import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { settleFeedLine } from "../../src/core/orchestrator/settleReports";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import {
  expandDock,
  noteLines,
  pressRow,
  putInLine,
  recordCard,
  recordFrame,
  showRecordTab,
  taskKey,
} from "./rails";
import { expectNoCard } from "./stack";

/**
 * A finished build merges on a computer whose Git holds no name, as on a
 * beginner's: the project moved on since the task began, so the merge needs a
 * commit of its own, and Git signs none without a name. The real window, the
 * real press on the card and real Git; only the work and its card are seeded.
 */

const TITLE = "Build the ferry";
const CARD = "The ferry is ready";

/** What Git answers a merge under an empty name. */
const GIT_WORDS = "empty ident name";
/** The line the window shows for a merge Git refused. */
const REFUSED = settleFeedLine("land", {
  ok: false,
  text: "",
  problem: `Git did not merge task into main: ${GIT_WORDS}`,
});

/** A project whose main moved on, a finished task beside it, and a Git with no name in it. */
function seedFinishedBuild() {
  const userDataDir = scratchDir("heygm-merge-name-");
  const repoDir = join(userDataDir, "repo");
  const worktreeDir = join(userDataDir, "worktree");
  const config = join(scratchDir("heygm-merge-name-home-"), ".gitconfig");
  // Windows guesses no name; `useConfigOnly` keeps a Linux runner from guessing one.
  const settings = "[user]\n\tuseConfigOnly = true\n";
  writeFileSync(config, settings);
  const git = (dir: string, ...args: string[]) =>
    execFileSync("git", ["-C", dir, "-c", "user.name=T", "-c", "user.email=t@localhost", ...args], {
      stdio: "pipe",
    })
      .toString()
      .trim();
  execFileSync("git", ["init", "-q", "--initial-branch=main", repoDir]);
  git(repoDir, "commit", "--allow-empty", "-m", "init");
  git(repoDir, "worktree", "add", "-q", "-b", "heygm/task-ferry", worktreeDir);
  // e2e-fixture: input -- The project file the finished task made.
  writeFileSync(join(worktreeDir, "ferry.txt"), "A ferry.\n");
  git(worktreeDir, "add", "-A");
  git(worktreeDir, "commit", "-m", "feat: add the ferry");
  git(repoDir, "commit", "--allow-empty", "-m", "docs: update the notebook");

  const db = openDatabase(userDataDir);
  seedTask(new TaskService({ db, strict: true }), {
    id: "ferry",
    title: TITLE,
    status: "idle",
    repoDir,
    worktreeDir,
    branch: "heygm/task-ferry",
  });
  new CardStore(db).upsert({
    id: "card-ferry-1",
    taskId: "ferry",
    author: "helper",
    priority: 30,
    title: CARD,
    meta: "helper 1",
    body: "<p>The ferry crosses the river.</p>",
    status: "ready",
    createdAt: Date.now(),
    actions: [
      {
        id: "merge",
        label: "Add it to the game",
        variant: "primary",
        default: true,
        effect: { kind: "merge", after: "close" },
      },
    ],
  });
  db.close();
  return {
    userDataDir,
    env: { GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: "1" },
    main: () => git(repoDir, "log", "-1", "--format=%an <%ae> | %cn <%ce> | %s", "main"),
    /** Git's settings, the person's and the project's, which no merge may write. */
    settingsLeftAlone: () => {
      expect(readFileSync(config, "utf8")).toBe(settings);
      expect(readFileSync(join(repoDir, ".git", "config"), "utf8")).not.toContain("[user]");
    },
  };
}

test("a finished build merges where Git has no name, signed by HeyGM", async () => {
  const build = seedFinishedBuild();
  const launched = await launchApp({ userDataDir: build.userDataDir, env: build.env });
  try {
    const { page } = launched;
    await expandDock(page, "activity");
    await page.getByRole("button", { name: "Add it to the game", exact: true }).click();
    await expectNoCard(page, CARD);
    await expect(putInLine(page, await taskKey(page, TITLE))).toBeVisible({ timeout: 20_000 });
    expect(build.main()).toBe(
      "HeyGM <heygm@localhost> | HeyGM <heygm@localhost> | integrate task work",
    );
    build.settingsLeftAlone();
  } finally {
    await launched.close();
  }
});

test("a merge Git refuses says so, and shows Git's own reason in the task's Activity tab", async () => {
  const build = seedFinishedBuild();
  const before = build.main();
  const launched = await launchApp({
    userDataDir: build.userDataDir,
    // An empty name in the environment, which Git refuses whatever else names someone.
    env: { ...build.env, GIT_COMMITTER_NAME: "" },
  });
  try {
    const { page } = launched;
    await expandDock(page, "activity");
    await page.getByRole("button", { name: "Add it to the game", exact: true }).click();
    const key = await taskKey(page, TITLE);
    await expect(noteLines(page, key)).toContainText(REFUSED, { timeout: 20_000 });
    // The line sends the person to the task's Activity tab, so Git's words are there.
    await pressRow(page, key);
    await expect(recordCard(page)).toHaveAttribute("data-task-record", "ferry");
    await showRecordTab(page, "activity");
    await expect(recordFrame(page).locator("body")).toContainText(GIT_WORDS);
    expect(build.main()).toBe(before);
    build.settingsLeftAlone();
  } finally {
    await launched.close();
  }
});
