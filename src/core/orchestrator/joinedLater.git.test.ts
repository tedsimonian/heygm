/**
 * Finished work that waited outside the project reads as joined once another
 * task's merge brings it (docs/task-record.md, "Work that is not in the
 * game"), through the real CrewSupervisor on real git.
 */

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { notJoined } from "@shared/tasks";
import { expect, it, vi } from "vitest";
import {
  endTurn,
  fakeCrewmate,
  fakeCrewTimersEachTest,
  intentOf,
  reportTurn,
  setup,
  tick,
} from "../../../tests/helpers/crewHarness";
import { gitRepo } from "../../../tests/helpers/crewHarnessGit";

// This file chains real git and is not about the utility-QoS clamp, so what
// the product spawns runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeCrewTimersEachTest();

// Integration budget (docs/test-cohorts.md): real git for two tasks and a local merge.
vi.setConfig({ testTimeout: 20_000 });

const git = (dir: string, ...args: string[]) =>
  execFileSync(
    "git",
    ["-C", dir, "-c", "user.name=Test", "-c", "user.email=test@localhost", ...args],
    { encoding: "utf8" },
  ).trim();

function commitFile(dir: string, file: string, text: string) {
  writeFileSync(join(dir, file), text);
  git(dir, "add", file);
  git(dir, "commit", "-q", "-m", `feat: ${file}`);
}

type How = "takes its commit" | "writes it again" | "does something else";

it.each<[How, boolean, boolean]>([
  ["takes its commit", false, true],
  ["writes it again", true, true],
  ["writes it again", false, false],
  ["does something else", true, false],
])("a merge that %s (asked to bring it: %s) joins it: %s", async (how, asked, joined) => {
  const repo = gitRepo();
  try {
    const [first, second] = [fakeCrewmate(), fakeCrewmate()];
    const h = setup(first, { realWorkspace: true, crewmates: [second] });
    const { repo: view } = await h.repos.setup({ kind: "adopt", path: repo.dir, name: repo.name });
    h.repos.configure(view.id, { delivery: "local-only" });
    const start = async (title: string) => {
      const { taskId, started } = await h.supervisor.intake.commission({
        title,
        intent: intentOf(title),
        repoId: view.id,
      });
      await started;
      await tick();
      const copy = h.tasks.get(taskId)?.worktreeDir;
      if (!copy) throw new Error(`${taskId} has no working copy yet.`);
      return { taskId, copy };
    };

    const frog = await start("A bigger frog");
    commitFile(frog.copy, "frog.txt", "big\n");
    const saved = git(frog.copy, "rev-parse", "HEAD");
    await reportTurn(first, frog.taskId, "The frog is bigger.");
    await endTurn(first, frog.taskId, "Done.");
    const closed = await h.supervisor.settling.done.close(frog.taskId, { fromRecord: true });
    expect(closed.ok, closed.text).toBe(true);
    const waits = () => {
      const task = h.tasks.get(frog.taskId);
      return task !== undefined && notJoined(task);
    };
    expect(waits()).toBe(true);

    const bring = await start("Bring the frog in");
    if (asked) {
      h.tasks.capture.openAsk({ id: "add-it", text: "Add it", hintTaskId: frog.taskId });
      h.tasks.capture.attachAsk("add-it", bring.taskId, "tool:spawn_crewmate", true);
    }
    if (how === "takes its commit") git(bring.copy, "merge", "-q", "--no-edit", saved);
    else if (how === "writes it again") commitFile(bring.copy, "frog.txt", "big and green\n");
    else commitFile(bring.copy, "pond.txt", "deep\n");
    await reportTurn(second, bring.taskId, "It is in.");
    await endTurn(second, bring.taskId, "Done.");
    await h.supervisor.settling.settle.settleTask(bring.taskId, "land", undefined, "captain");
    expect(h.tasks.get(bring.taskId)).toMatchObject({ status: "done", closedReason: "landed" });
    expect(waits()).toBe(!joined);
    await h.supervisor.disposeAll();
  } finally {
    repo.dispose();
  }
});
