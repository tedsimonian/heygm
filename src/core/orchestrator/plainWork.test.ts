/**
 * A plain job's end (docs/orchestrator-contract.md, "A small job goes to a
 * plain model"): its helper only works and says what it did, and the app
 * commits, writes the story and puts the merge card up. Real git; the story
 * steps are a stand-in, as in helperCards.localRework.test.ts.
 */

import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { mergeEffectOf } from "@shared/cards";
import type { ChangePresentation, StagedChangePresentation } from "@shared/changePresentation";
import { RISK_DIMENSIONS } from "@shared/risk";
import { splitSettleFacts } from "@shared/settleFacts";
import { describe, expect, it, vi } from "vitest";
import {
  bundledRunbooks,
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  type SetupExtras,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { gitRepo } from "../../../tests/helpers/studioHarnessGit";
import { presentationCardBody, presentationContentHash } from "../forge";
import { GAME_NOTEBOOK_TOOL_NAME, renderBriefGameNotebook } from "../game/gameNotebookTool";
import { smallChangeTask } from "../game/smallChange";
import { renderBriefStory, STORY_TOOL_NAME } from "../story/storyTool";
import { closingLines } from "./plainWork";

vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);
vi.mock("../workspace/gitProcess", async (importOriginal) =>
  (await import("../../../tests/helpers/trackedGit")).trackedGitProcess(importOriginal),
);

vi.setConfig({ testTimeout: 10_000 });
fakeStudioTimersEachTest();

const WORDS = "The jump is too low. Make it higher.";

async function started(
  stop?: string,
  commands = true,
  storyPages?: number,
  notebook?: string[],
  /** More than the person's words makes it a small job, which ends in one command of its helper's. */
  constraint?: string,
) {
  const helper = fakeHelper();
  const stories: StagedChangePresentation[] = [];
  let repoId = "";
  const running = { jobs: false };
  const h = setup(helper, {
    realWorkspace: true,
    hasRunningJobs: () => running.jobs,
    ...(notebook
      ? {
          gameNotebook: {
            isGame: () => true,
            look: async () => {},
            areas: async () => notebook,
            answer: async () => "Page",
          } as unknown as NonNullable<SetupExtras["gameNotebook"]>,
        }
      : {}),
    ...(storyPages === undefined
      ? {}
      : {
          story: {
            approvedCount: () => storyPages,
            answer: async () => "Page",
          } as unknown as NonNullable<SetupExtras["story"]>,
        }),
    runbooks: bundledRunbooks(),
    appToolCommands: () => commands,
    taskCommands: {
      grant: (taskId: string) => ({ env: { HEYGM_AXI_KEY: `/channel/${taskId}.key` }, path: [] }),
      grantAppTools: (taskId: string) => ({
        env: { HEYGM_AXI_KEY: `/channel/${taskId}.key` },
        path: ["/app/axi-bin"],
      }),
    },
    completionPresentation: async (_taskId: string, revision: number) => {
      const story = stories.at(-1);
      if (!story) throw new Error("No story yet");
      return {
        title: story.title,
        body: presentationCardBody({ ...story, revision } as never),
        riskDeclaration: story.risk,
        requiredActions: [],
        pictures: [],
        revision,
      };
    },
    prepareChange: async () => "Prepared.",
    openChange: async () => "Opened.",
    checkChange: async () => "Checked.",
    mergeCardSteps: async (taskId, story) => {
      if (!story) throw new Error("No story given");
      if (stop) return { did: [], stop: { step: "checks", missing: stop, by: "helper" } };
      stories.push(story);
      const revision = stories.length;
      const saved: ChangePresentation = {
        ...story,
        taskId,
        revision,
        destination: { kind: "local", project: repoId },
      };
      h.tasks.delivery.updateChangePresentation(taskId, (current) => ({
        ...(current ?? {}),
        revisions: [...(current?.revisions ?? []), saved],
        receipts: current?.receipts ?? [],
        completion: {
          revision,
          head: story.head,
          contentHash: presentationContentHash(saved),
        },
      }));
      return { did: [], ready: { revision, title: story.title, head: story.head } };
    },
  });
  const project = gitRepo("jumper");
  const { repo } = await h.repos.setup({ kind: "adopt", path: project.dir, name: "jumper" });
  repoId = repo.id;
  h.repos.configure(repo.id, { delivery: "local-only", rigor: "standard" });
  const { taskId, started: opened } = await h.supervisor.intake.commission({
    ...smallChangeTask(WORDS),
    // Any plain job, as the GM asks one; the small change box adds a line of its own.
    intent: {
      goal: WORDS,
      userWords: WORDS,
      ...(constraint ? { constraints: [{ kind: "free" as const, text: constraint }] } : {}),
    },
    repoId: repo.id,
  });
  await opened;
  await tick();
  const worktree = h.tasks.get(taskId)?.worktreeDir;
  if (!worktree) throw new Error("no working copy");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", worktree, ...args], { encoding: "utf8" }).trim();
  const merges = () =>
    h.cards().filter((card) => card.actions?.some((action) => mergeEffectOf(action) !== undefined));
  return { h, helper, taskId, worktree, git, stories, merges, running };
}

describe("a plain job", () => {
  it.each([true, false])("hears the person's words alone, with commands %s", async (commands) => {
    const { helper, h } = await started(undefined, commands);
    expect(helper.promptCalls[0]?.trim()).toBe(WORDS);
    const [spec] = h.sessionSpecs;
    expect(spec?.instructions?.base).not.toContain("GM");
    expect([
      ...(spec?.tools ?? []),
      ...(spec?.appCommands ?? []),
      ...(spec?.shellCommands ?? []),
    ]).toEqual([]);
  });

  it.each([true, false])(
    "reads an approved story with its tool, with commands %s",
    async (commands) => {
      const { helper, h } = await started(undefined, commands, 2);
      expect(helper.promptCalls[0]).toContain(renderBriefStory(2));
      expect(h.sessionSpecs[0]?.tools.map(({ name }) => name)).toEqual([STORY_TOOL_NAME]);
      expect(h.sessionSpecs[0]?.appCommands ?? []).toEqual([]);
      expect(h.sessionSpecs[0]?.shellCommands ?? []).toEqual([]);
    },
  );

  it("holds its game's notebook once that has a page, and hears of it only then", async () => {
    const paged = await started(undefined, true, undefined, ["combat"]);
    expect(paged.helper.promptCalls[0]).toContain(renderBriefGameNotebook(["combat"]));
    expect(paged.h.sessionSpecs[0]?.tools.map(({ name }) => name)).toEqual([
      GAME_NOTEBOOK_TOOL_NAME,
    ]);
    const empty = await started(undefined, true, undefined, []);
    expect(empty.helper.promptCalls[0]?.trim()).toBe(WORDS);
    expect(empty.h.sessionSpecs[0]?.tools).toEqual([]);
  });

  it("keeps its card's words when a turn the app started moved nothing", async () => {
    const t = await started();
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    await endTurn(t.helper, t.taskId, "The jump is higher.");
    await vi.waitFor(() => expect(t.merges()).toHaveLength(1));
    // The strip of facts under the words fills in by itself, such as with the count of changed lines.
    const words = () => splitSettleFacts(t.merges()[0]?.body ?? "")?.body;
    const before = words();
    expect(before).toContain("The jump is higher.");
    await t.h.supervisor.steer.steerHelper(t.taskId, "The notebook changed.", "gm");
    await tick();
    await endTurn(t.helper, t.taskId, "Nothing to change.");
    // The report is sorted once the offer is decided.
    await vi.waitFor(() => expect(t.h.sorts).toHaveLength(2));
    expect(t.stories).toHaveLength(1);
    expect(words()).toBe(before);
  });

  it("holds no story tool while no page is approved", async () => {
    const { helper, h } = await started(undefined, true, 0);
    expect(helper.promptCalls[0]?.trim()).toBe(WORDS);
    expect(h.sessionSpecs[0]?.tools).toEqual([]);
  });

  it("commits what its helper left and shows the card with no turn of the GM's", async () => {
    const t = await started();
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    await endTurn(t.helper, t.taskId, "**The jump is higher.**\n\n- It was 8, now it is 12.");
    await vi.waitFor(() => expect(t.merges()).toHaveLength(1));
    await tick();
    expect(t.git("status", "--porcelain")).toBe("");
    expect(t.stories[0]).toMatchObject({
      title: WORDS,
      head: t.git("rev-parse", "HEAD"),
      why: [WORDS],
      whatChanged: ["The jump is higher.", "It was 8, now it is 12."],
    });
    expect(t.h.ops).toEqual([]);
  });

  it("revises the same card after a follow-up", async () => {
    const t = await started();
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    await endTurn(t.helper, t.taskId, "The jump is higher.");
    await vi.waitFor(() => expect(t.merges()).toHaveLength(1));
    const id = t.merges()[0]?.id as string;
    t.h.supervisor.cardActions.replyToCard(id, "A little higher still.");
    await tick();
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 14;\n");
    await endTurn(t.helper, t.taskId, "It is 14 now.");
    await vi.waitFor(() => expect(t.stories).toHaveLength(2));
    await vi.waitFor(() => expect(t.merges().map((card) => card.id)).toEqual([id]));
    expect(t.stories[1]?.whatChanged).toEqual(["It is 14 now."]);
    // Its words answer the message on the card, which is the person's to press again.
    expect(t.merges()[0]?.awaiting).toBeUndefined();
    expect(t.h.supervisor.cards.answerOwed(id)).toBe(false);
  });

  it("tells the GM why a change got no card", async () => {
    const t = await started("The game check failed: the moth fell.");
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    await endTurn(t.helper, t.taskId, "The jump is higher.");
    await vi.waitFor(() => expect(t.h.ops.join("\n")).toContain("the moth fell"));
    expect(t.merges()).toEqual([]);
  });

  it("waits while a command still runs beside uncommitted work", async () => {
    const t = await started();
    t.running.jobs = true;
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    await endTurn(t.helper, t.taskId, "The tests are still running.");
    await tick();
    expect(t.stories).toEqual([]);
    expect(t.git("status", "--porcelain")).not.toBe("");
    t.running.jobs = false;
    await endTurn(t.helper, t.taskId, "The jump is higher.");
    await vi.waitFor(() => expect(t.merges()).toHaveLength(1));
  });

  it("leaves words with no change to the GM", async () => {
    const t = await started();
    await endTurn(t.helper, t.taskId, "Which jump do you mean?");
    await vi.waitFor(() => expect(t.h.ops.join("\n")).toContain("Which jump do you mean?"));
    expect(t.stories).toEqual([]);
    expect(t.merges()).toEqual([]);
  });
});

describe("closingLines", () => {
  it("keeps at most five lines and drops none of the words", () => {
    expect(closingLines("# A\n1. b\n- c\n`d`\ne\nf")).toEqual(["A", "b", "c", "d", "e f"]);
  });
});

describe("a small job that ends in one command", () => {
  const risk = Object.fromEntries(
    RISK_DIMENSIONS.map((dimension) => [dimension, { level: "low", why: "Small." }]),
  );
  const done = {
    title: "A higher jump",
    why: "The jump was too low.",
    changed: ["The jump is higher."],
    before: "The moth could not reach the lamp.",
    after: "The moth reaches the lamp.",
    pictures: [],
    noPicture: "A jump shows in no single picture.",
    checked: [{ check: "Jumped to the lamp", result: "Reached it" }],
    risk,
    unfinished: [],
    report: "The jump is higher.",
    summary: "Higher jump",
  };

  async function small(stop?: string) {
    const t = await started(stop, true, undefined, undefined, "Keep the moth slow.");
    const tool = t.h.sessionSpecs[0]?.appCommands?.find(({ name }) => name === "show_merge_card");
    if (!tool) throw new Error("no merge card command");
    const finish = async (more: object = {}) =>
      (await tool.run({ id: "higher-jump", finish: { ...done, ...more } } as never)).text;
    return { ...t, finish };
  }

  it("commits, shows the card with its facts and sends the report", async () => {
    const t = await small();
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    expect(await t.finish()).toMatch(/Showed the merge card[\s\S]*Reported\./);
    expect(t.git("status", "--porcelain")).toBe("");
    expect(t.git("log", "-1", "--format=%s")).toBe("A higher jump");
    expect(t.stories[0]).toMatchObject({
      base: t.git("rev-parse", "HEAD~1"),
      head: t.git("rev-parse", "HEAD"),
      whatChanged: ["The jump is higher."],
      views: [],
    });
    await endTurn(t.helper, t.taskId, "Done.");
    await vi.waitFor(() => expect(t.merges()).toHaveLength(1));
    await vi.waitFor(() =>
      expect(JSON.stringify(t.h.tasks.timeline(t.taskId))).toContain(done.report),
    );
  });

  it("does nothing for a picture that is not there, or with nothing changed", async () => {
    const t = await small();
    await expect(t.finish()).rejects.toThrow("Nothing changed since your task began");
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    const pictures = [{ name: "lamp", shows: "The moth at the lamp", faults: [] }];
    await expect(t.finish({ pictures, noPicture: undefined })).rejects.toThrow(
      "No picture lamp.png",
    );
    expect(t.git("status", "--porcelain")).not.toBe("");
    t.running.jobs = true;
    await expect(t.finish()).rejects.toThrow("still runs");
  });

  it("keeps the report back while a check stops the card", async () => {
    const t = await small("The game check failed: the moth fell.");
    writeFileSync(join(t.worktree, "jump.js"), "export const jump = 12;\n");
    const answer = await t.finish();
    expect(answer).toContain("the moth fell");
    expect(answer).toContain("Your report was not sent");
    expect(t.merges()).toEqual([]);
  });
});
