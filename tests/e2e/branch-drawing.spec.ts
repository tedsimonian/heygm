import { execFileSync } from "node:child_process";
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import * as m from "@shared/i18n/messages.generated";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { scratchDir } from "../helpers/scratchDirs";
import { seedRepo } from "./githubStub";
import { launchApp } from "./launch";
import { seedProject } from "./projectSeed";
import { openAdvancedTab, openRecord } from "./rails";
import { focusOn } from "./windowKeys";

/**
 * The branch drawing in the real window (docs/advanced-information.md, "The
 * branch drawing"): a game with two open copies and one that is gone, read
 * from a real repository.
 */
const LONG = "Light the lamp on the far rocks when the boat comes near and the night is dark";

function seed(userDataDir: string) {
  const { repoDir } = seedRepo(userDataDir);
  let clock = Math.floor(Date.now() / 1000) - 7200;
  const save = (dir: string, ...subjects: string[]) => {
    for (const subject of subjects) {
      clock += 300;
      const date = `${clock} +0000`;
      execFileSync("git", ["-C", dir, "commit", "-q", "--allow-empty", "-m", subject], {
        stdio: "pipe",
        env: { ...process.env, GIT_AUTHOR_DATE: date, GIT_COMMITTER_DATE: date },
      });
    }
  };
  const copies = join(userDataDir, "copies");
  mkdirSync(copies);
  const copy = (id: string) => {
    const dir = join(copies, id);
    execFileSync("git", ["-C", repoDir, "worktree", "add", "-q", "-b", `heygm/${id}`, dir], {
      stdio: "pipe",
    });
    return dir;
  };
  save(repoDir, "Build the first version", "Add the boat");
  const lamp = copy("lamp");
  save(lamp, "Draw the lamp");
  save(repoDir, "Add the sea sound");
  const gulls = copy("gulls");
  save(lamp, "Turn the light", "Make the light warmer", "Dim the light at dawn", LONG);
  save(gulls, "Draw a gull");
  save(repoDir, "Add a title screen");
  const fresh = copy("fresh");

  const db = openDatabase(userDataDir);
  try {
    seedProject(db, { id: "harbor", path: repoDir, name: "Harbor Light" });
    const tasks = new TaskService({ db, strict: true });
    const work = (id: string, title: string, worktreeDir: string) =>
      seedTask(tasks, {
        id,
        title,
        status: "idle",
        repoId: "harbor",
        repoDir,
        worktreeDir,
        branch: `heygm/${id}`,
      }).key;
    return {
      fresh: work("fresh", "Add a fishing rod", fresh),
      gulls: work("gulls", "Add gulls", gulls),
      gone: work("gone", "Add a whale", ""),
      lamp: work("lamp", "Light the harbor lamp", lamp),
    };
  } finally {
    db.close();
  }
}

test("the copy's drawing shows where each branch started, each in its own color", async () => {
  const userDataDir = scratchDir("heygm-branch-drawing-");
  const keys = seed(userDataDir);
  const { app, page } = await launchApp({ userDataDir });
  try {
    await openRecord(page, keys.lamp, "lamp");
    const shown = await openAdvancedTab(page, "copy");
    const row = (words: string) => shown.getByRole("listitem").filter({ hasText: words });
    const starts = (names: string) => m.cardAdvancedBranchStarts({ names });
    const own = m.cardAdvancedCopyOf({ helper: "Random guy" });
    await test.step("the save each copy came from says so", async () => {
      await expect(row("Add the boat")).toContainText(starts(own));
      await expect(row("Add the sea sound")).toContainText(starts("Add gulls"));
      await expect(row("Add a title screen")).toContainText(starts("Add a fishing rod"));
      await expect(row(m.cardAdvancedBranchEmpty())).toContainText("Add a fishing rod");
      await expect(row(m.cardAdvancedBranchMore({ count: 1 }))).toBeVisible();
      await expect(shown.getByText("Turn the light")).toBeHidden();
    });
    await test.step("no two lines share a color", async () => {
      const colors = await shown
        .locator("svg path")
        .evaluateAll((paths) => [
          ...new Set(
            paths.map(
              (path) => `${path.getAttribute("data-line")} ${getComputedStyle(path).stroke}`,
            ),
          ),
        ]);
      expect(colors).toHaveLength(4);
      expect(new Set(colors.map((color) => color.slice(2))).size).toBe(4);
    });
    await test.step("a save's long words show whole on the keyboard's rest", async () => {
      const words = shown.getByText(LONG);
      await expect(words).toHaveAttribute("tabindex", "0");
      await focusOn(words, { focusVisible: true });
      await expect(page.getByText(LONG)).toHaveCount(2);
    });
    await test.step("a copy that is gone is not drawn from a guess", async () => {
      await openRecord(page, keys.gone, "gone");
      const gone = await openAdvancedTab(page, "copy");
      await expect(gone.getByText(m.cardAdvancedBranchGone())).toBeVisible();
      await expect(gone.locator("svg")).toHaveCount(0);
    });
  } finally {
    await app.close();
  }
});
