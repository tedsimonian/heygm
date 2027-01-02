import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import type { AttachmentRef } from "@shared/attachments";
import { AUTOMATIC_COMPUTER } from "@shared/placement";
import { taskHoldWords } from "@shared/taskHold";
import { describe, expect, it, vi } from "vitest";
import { jpegImage, pngImage } from "../../../tests/helpers/images";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  catalogLessRouter,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { gitRepo } from "../../../tests/helpers/studioHarnessGit";
import { attachmentPath, keepImages } from "../attachments";
import { initOverflowDir, type MessageFile, withPastedFiles } from "../overflow";
import type { KindInput } from "../routing/kindClassifier";
import type { TaskEvent } from "../storage/taskEventStore";
import { seedTask } from "../tasks/seedTask";
import { TaskProtocol } from "../tasks/taskProtocol";
import type { TaskService } from "../tasks/taskService";
import { renderRigorSection } from "./intentBrief";
import type { HelperSpec } from "./studioSession";

// This file chains real git and is not about the utility-QoS clamp, so what
// the product spawns runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

fakeStudioTimersEachTest();

/** A task's record as the window reads it. */
function recordOf(tasks: TaskService): TaskProtocol {
  return new TaskProtocol({
    tasks,
    repos: { get: () => undefined },
    cards: { listOpen: () => [], snapshot: () => [] },
    broadcastEvent: () => {},
    emit: () => {},
  });
}

describe("the reviewed tier (delivery rigor phase 2)", () => {
  it("derives the rigor at dispatch, stamps the shape, and names the tier in the brief - never in the classifier's input", async () => {
    const repo = gitRepo();
    try {
      const helper = fakeHelper();
      const asked: KindInput[] = [];
      const { supervisor, tasks, repos } = setup(helper, {
        routedModel: { provider: "openai-codex", id: "gpt-5.5" },
        classifier: {
          classify: async (input) => {
            asked.push(input);
            return { kind: "implement", source: "classifier:test", version: "kc1" };
          },
        },
      });
      const { repo: view } = await repos.setup({ kind: "adopt", path: repo.dir, name: repo.name });
      repos.configure(view.id, { delivery: "direct-pr" });
      // The person's revised derivation (2026-09-19): standard by
      // default, whatever the routed bucket says - the tier moves models,
      // never ceremony.
      const { taskId } = await supervisor.intake.commission({
        title: "Fix the meter test",
        intent: intentOf("make the meter test stop flaking"),
        repoId: view.id,
      });
      await tick();
      expect(tasks.get(taskId)?.shape).toMatchObject({ kind: "implement", rigor: "standard" });
      const brief = helper.promptCalls[0] ?? "";
      expect(brief).toContain(renderRigorSection("standard"));
      // The rigor is appended at the mint, after the classifier ran on the
      // work's own facts: none of what it saw names a rigor, and the
      // record's stored brief is the template without the section.
      expect(asked).toHaveLength(1);
      expect(JSON.stringify(asked[0])).not.toContain("Care:");
      expect(tasks.get(taskId)?.prompt).not.toContain("Care:");
      expect(supervisor.facts.studioStatus(taskId)[0]).toMatchObject({ rigor: "standard" });
      // Reviewed is only ever asked for - the user's words or the repo's
      // configured rigor - and its brief orders review before the PR.
      const askedFor = await supervisor.intake.commission({
        title: "Careful fix",
        intent: intentOf("review this carefully before it lands"),
        repoId: view.id,
        shape: { rigor_ask: "reviewed" },
      });
      await tick();
      expect(tasks.get(askedFor.taskId)?.shape?.rigor).toBe("reviewed");
      expect(helper.promptCalls[1]).toContain(renderRigorSection("reviewed"));
      expect(supervisor.facts.studioStatus(askedFor.taskId)[0]).toMatchObject({
        rigor: "reviewed",
      });
      expect(supervisor.facts.studioStatus(askedFor.taskId)[0]?.review).toBeUndefined();
    } finally {
      repo.dispose();
    }
  });

  it("reads the person's ask, the repository's standing rigor, then standard, in the person's order", async () => {
    const repo = gitRepo();
    try {
      const builder = fakeHelper();
      const noted = fakeHelper();
      const local = fakeHelper();
      const { supervisor, tasks, repos, sessionSpecs } = setup(builder, {
        routedModel: { provider: "openai-codex", id: "gpt-5.5" },
        helpers: [noted, local],
      });
      const { repo: view } = await repos.setup({ kind: "adopt", path: repo.dir, name: repo.name });
      repos.configure(view.id, { delivery: "direct-pr" });

      const asked = await supervisor.intake.commission({
        title: "Quick fix",
        intent: intentOf("just do it quickly"),
        repoId: view.id,
        shape: { rigor_ask: "quick" },
      });
      await tick();
      expect(tasks.get(asked.taskId)?.shape).toMatchObject({ rigor_ask: "quick", rigor: "quick" });
      expect(builder.promptCalls[0]).toContain(renderRigorSection("quick"));
      expect(sessionSpecs[0]?.thinking).toMatchObject({ level: "xhigh", quick: true });

      // The repository's standing rigor - the column set by talking (phase
      // 3) - beats the default.
      repos.configure(view.id, { rigor: "reviewed" });
      const fromRepo = await supervisor.intake.commission({
        title: "Noted fix",
        intent: intentOf("fix it"),
        repoId: view.id,
      });
      await tick();
      expect(tasks.get(fromRepo.taskId)?.shape?.rigor).toBe("reviewed");
      expect(sessionSpecs[1]?.thinking).toMatchObject({ level: "xhigh" });
      expect(sessionSpecs[1]?.thinking.quick).toBeUndefined();
      expect(noted.promptCalls[0]).toContain(renderRigorSection("reviewed"));
      repos.configure(view.id, { rigor: null });

      // Every repository defaults to standard - the local-only default
      // workspace too (person ruling, 2026-09-19).
      const scratch = await supervisor.intake.commission({
        title: "Scratch",
        intent: intentOf("poke"),
      });
      await tick();
      expect(tasks.get(scratch.taskId)?.shape?.rigor).toBe("standard");
      expect(local.promptCalls[0]).toContain(renderRigorSection("standard"));
    } finally {
      repo.dispose();
    }
  });

  it("starts a helper's follow-up at the repository's rigor, never a legacy quick", async () => {
    const repo = gitRepo();
    try {
      const builder = fakeHelper();
      const followupHelper = fakeHelper();
      const { supervisor, tasks, repos, specs } = setup(builder, {
        routedModel: { provider: "openai-codex", id: "gpt-5.5" },
        classifier: {
          classify: async () => ({ kind: "fix", source: "classifier:test", version: "kc1" }),
        },
        helpers: [followupHelper],
      });
      const { repo: view } = await repos.setup({ kind: "adopt", path: repo.dir, name: repo.name });
      repos.configure(view.id, { delivery: "direct-pr" });
      const { taskId } = await supervisor.intake.commission({
        title: "Investigate the keychain prompt",
        intent: intentOf("find out why the keychain asks"),
        repoId: view.id,
      });
      await tick();
      // The helper files a follow-up; the GM starts it on request
      // with no word on care (the 2026-09-24 an earlier task path).
      (specs[0] as HelperSpec).onFollowup?.({
        title: "Skip keychain settings on install",
        goal: "A routine install never touches the keychain settings",
        why: "every install re-asks for the keychain",
      });
      const followup = tasks.graph.discoveredFrom(taskId)[0];
      expect(followup?.status).toBe("open");
      expect(await supervisor.starts.startQueuedNow(followup?.key ?? "")).toContain("is starting.");
      await tick();
      expect(tasks.get(followup?.id ?? "")?.status).toBe("active");
      expect(tasks.get(followup?.id ?? "")?.shape).toMatchObject({
        kind: "fix",
        rigor: "standard",
      });
      expect(followupHelper.promptCalls[0]).toContain(renderRigorSection("standard"));

      repos.configure(view.id, { rigor: "reviewed" });
      (specs[0] as HelperSpec).onFollowup?.({
        title: "Document the keychain",
        goal: "The docs say when the keychain is touched",
        why: "nobody knew",
      });
      const second = tasks.graph.discoveredFrom(taskId).find((row) => row.id !== followup?.id);
      await supervisor.starts.startQueuedNow(second?.key ?? "");
      await tick();
      expect(tasks.get(second?.id ?? "")?.shape?.rigor).toBe("reviewed");
    } finally {
      repo.dispose();
    }
  });

  it("reads a pre-shape row as the quick work it was, and a shapeless follow-up at the repository's rigor", async () => {
    const legacyHelper = fakeHelper();
    const followupHelper = fakeHelper();
    const { supervisor, tasks } = setup(legacyHelper, {
      routedModel: { provider: "openai-codex", id: "gpt-5.5" },
      helpers: [followupHelper],
    });
    // A row the GM commissioned before the shape existed: its intent
    // and its judged difficulty, no shape.
    seedTask(tasks, {
      id: "t-legacy",
      title: "Queued before the shape",
      prompt: "Goal: tidy the meter",
      intent: intentOf("tidy the meter"),
      difficulty: "low",
      status: "queued",
    });
    // A helper's follow-up as it is filed: no intent, no difficulty, no
    // shape.
    seedTask(tasks, {
      id: "t-followup",
      title: "Filed before the fix",
      prompt: "Goal: unflake the meter test",
      status: "queued",
    });
    await supervisor.starts.startQueuedNow("t-legacy");
    await tick();
    expect(tasks.get("t-legacy")?.shape).toMatchObject({
      kind_source: "legacy-judgment",
      rigor: "quick",
    });
    expect(legacyHelper.promptCalls[0]).toContain(renderRigorSection("quick"));
    await supervisor.starts.startQueuedNow("t-followup");
    await tick();
    expect(tasks.get("t-followup")?.shape?.rigor).toBe("standard");
    expect(followupHelper.promptCalls[0]).toContain(renderRigorSection("standard"));
  });
});

// Review an earlier task, F6: a task's own branch is named in its brief, and its
// own pull request only where the delivery opens one.
describe("the brief of work that goes into its own branch", () => {
  it("names the branch, and its own pull request only when the delivery opens one where the project lives", async () => {
    const repo = gitRepo();
    try {
      execFileSync("git", ["-C", repo.dir, "branch", "hotfix"]);
      const viaPullRequest = fakeHelper();
      const local = fakeHelper();
      const { supervisor, repos } = setup(viaPullRequest, { helpers: [local] });
      const { repo: view } = await repos.setup({ kind: "adopt", path: repo.dir, name: repo.name });
      repos.configure(view.id, {
        origin: "https://github.com/acme/meter.git",
        delivery: "queue-pr",
      });
      await supervisor.intake.commission({
        title: "Patch the export",
        intent: intentOf("patch the export on hotfix"),
        repoId: view.id,
        shape: { into: "hotfix" },
      });
      await tick();
      const named = "Your work goes into `hotfix`, the branch set for this task";
      const ownPullRequest = "Your change opens its own pull request onto it";
      expect(viaPullRequest.promptCalls[0]).toContain(named);
      expect(viaPullRequest.promptCalls[0]).toContain(ownPullRequest);

      repos.configure(view.id, { delivery: "local-only" });
      await supervisor.intake.commission({
        title: "Patch the import",
        intent: intentOf("patch the import on hotfix"),
        repoId: view.id,
        shape: { into: "hotfix" },
      });
      await tick();
      expect(local.promptCalls[0]).toContain(named);
      expect(local.promptCalls[0]).not.toContain(ownPullRequest);
    } finally {
      repo.dispose();
    }
  });
});

describe("StudioSupervisor: the person's pictures ride the helper's brief", () => {
  it("briefs a spawned helper with its message's pictures, by path, and keeps them on the brief's row", async () => {
    vi.useRealTimers();
    const helper = fakeHelper();
    const { supervisor, inbox, tasks } = setup(helper);
    const attachments = keepImages(randomUUID(), [{ ...pngImage, name: "dialog.png" }]);
    const { taskId } = await supervisor.intake.commission({
      title: "Fix the dialog",
      intent: intentOf("fix the dialog in this picture"),
      attachments,
    });
    await vi.waitFor(() => expect(helper.promptCalls.length).toBeGreaterThan(0));
    const brief = helper.promptCalls[0] ?? "";
    expect(brief).toContain(
      "Pictures: the user attached 1 picture to the messages this task came from.",
    );
    // The task owns a readable hand-over copy, even locally.
    const delivered = /^- dialog.png: (.+)$/m.exec(brief)?.[1] ?? "";
    expect(delivered).toContain(`/helpers/${taskId}/temp/handover/`);
    expect(readFileSync(delivered)).toEqual(
      readFileSync(attachmentPath(attachments[0] as AttachmentRef)),
    );
    expect(statSync(delivered).mode & 0o777).toBe(0o600);
    // The section sits under the person's words, before the host's own sections.
    expect(brief.indexOf("Pictures:")).toBeGreaterThan(
      brief.indexOf("fix the dialog in this picture"),
    );
    expect(helper.promptImageCalls[0]).toEqual([pngImage]);
    const [row] = inbox.inFlight(taskId);
    expect(row?.facts).toMatchObject({ kind: "attachments-kept", attachments });
    expect(
      tasks.servedBrief(tasks.timeline(taskId).filter((e) => e.kind === "briefed")[0] as TaskEvent),
    ).toContain("dialog.png");
  });

  // Routing never said a first turn carries the person's
  // pictures, so a task with a screenshot could go to a model that takes
  // text only, whose first prompt refused them and closed the task failed.
  it("routes a task whose brief carries pictures past a model that takes text only, saying why", async () => {
    vi.useRealTimers();
    // Two models OpenRouter serves, each def as its catalog lists it.
    const textOnly = { provider: "openrouter", id: "deepseek/deepseek-v4-pro" };
    const readsPictures = { provider: "openrouter", id: "google/gemini-3.5-flash" };
    const defs = new Map([
      [textOnly.id, { reasoning: true, input: ["text"], contextWindow: 1_048_576 }],
      [readsPictures.id, { reasoning: true, input: ["text", "image"], contextWindow: 1_048_576 }],
    ]);
    const helper = fakeHelper();
    const { supervisor, sessionSpecs, db } = setup(helper, {
      realRouter: (db) =>
        catalogLessRouter(db, [textOnly, readsPictures], {
          capabilityFor: (ref) => defs.get(ref.id),
        }),
    });
    const reasons = (taskId: string) =>
      (
        db.prepare("SELECT reasons_json FROM routing_decisions WHERE task_id = ?").all(taskId) as {
          reasons_json: string;
        }[]
      ).flatMap((row) => JSON.parse(row.reasons_json) as string[]);

    const pictured = await supervisor.intake.commission({
      title: "Fix the dialog",
      intent: intentOf("fix the dialog in this picture"),
      attachments: keepImages(randomUUID(), [{ ...pngImage, name: "dialog.png" }]),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    expect(sessionSpecs[0]?.model).toEqual(readsPictures);
    expect(helper.promptImageCalls[0]).toEqual([pngImage]);
    expect(reasons(pictured.taskId)).toContain(
      "skipped openrouter/deepseek/deepseek-v4-pro: the turn carries images and its def takes text only",
    );

    const words = await supervisor.intake.commission({
      title: "Fix the dialog's wording",
      intent: intentOf("fix the dialog's wording"),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
    expect(sessionSpecs[1]?.model).toEqual(textOnly);
    expect(reasons(words.taskId).join("\n")).not.toContain("carries images");
  });

  // A pictured task whose level holds only models that read text only
  // started a level lower, or waited, saying that level's allowance was spent.
  it("says no model at a pictured task's level reads its pictures when it starts lower or waits", async () => {
    vi.useRealTimers();
    const textOnly = { provider: "openrouter", id: "deepseek/deepseek-v4-pro" };
    const readsPictures = { provider: "openrouter", id: "google/gemini-3.5-flash" };
    const defs = new Map([
      [textOnly.id, { reasoning: true, input: ["text"], contextWindow: 1_048_576 }],
      [readsPictures.id, { reasoning: true, input: ["text", "image"], contextWindow: 1_048_576 }],
    ]);
    const slots = (model: { id: string }) =>
      model.id === textOnly.id ? (["premium", "high"] as const) : (["medium"] as const);
    const helper = fakeHelper();
    const { supervisor, sessionSpecs, events, ops, tasks } = setup(helper, {
      realRouter: (db) =>
        catalogLessRouter(db, [textOnly, readsPictures], {
          capabilityFor: (ref) => defs.get(ref.id),
          slotsFor: slots,
        }),
    });

    await supervisor.intake.commission({
      title: "Fix the dialog",
      intent: intentOf("fix the dialog in this picture"),
      attachments: keepImages(randomUUID(), [{ ...pngImage, name: "dialog.png" }]),
      shape: { intelligence: "high" },
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    expect(sessionSpecs[0]?.model).toEqual(readsPictures);
    expect(events.map((event) => ("text" in event ? event.text : ""))).toContain(
      '"Fix the dialog" is a hard task on a model for normal tasks. None of your models for hard tasks can read the pictures it carries.',
    );

    // On demand is the person's ask, so a lower level waits for the GM.
    const premium = await supervisor.intake.commission({
      title: "Redesign the dialog",
      intent: intentOf("redesign the dialog in this picture"),
      attachments: keepImages(randomUUID(), [{ ...pngImage, name: "dialog.png" }]),
      shape: { premium_ask: true },
    });
    await premium.started;
    expect(helper.promptCalls).toHaveLength(1);
    expect(tasks.get(premium.taskId)).toMatchObject({
      status: "open",
      gate: { kind: "quota-reset", ref: "bucket:premium", cause: "pictures" },
    });
    expect(tasks.timeline(premium.taskId).map((event) => event.text)).toContain(
      "held: none of your on demand models reads pictures",
    );
    await vi.waitFor(() =>
      expect(ops.find((line) => line.includes(`task ${premium.taskId}`))).toContain(
        "none there reads the pictures it carries, so no quota reset will start it",
      ),
    );
    const record = recordOf(tasks).detail(premium.taskId);
    expect(record.hold).toEqual(taskHoldWords({ kind: "premium", cause: "pictures" }));
    expect(record.hold?.text).toContain("none of your on demand models can read the pictures");
    expect(record.queueWait?.line).toContain("Waiting for an on demand model that reads pictures");
    expect(
      [record.hold?.title, record.hold?.text, record.queueWait?.line]
        .concat(record.waits?.map((wait) => wait.label))
        .join(" "),
    ).not.toContain("allowance");
  });

  // A model at the level that reads pictures but has spent its allowance
  // comes back at its reset, so the words still name the allowance.
  it("keeps the allowance words when a pictured task's level has a picture reader whose allowance is spent", async () => {
    vi.useRealTimers();
    const textOnly = { provider: "openrouter", id: "deepseek/deepseek-v4-pro" };
    const spentReader = { provider: "openai-codex", id: "gpt-6.1-sol" };
    const readsPictures = { provider: "openrouter", id: "google/gemini-3.5-flash" };
    const defs = new Map([
      [textOnly.id, { reasoning: true, input: ["text"], contextWindow: 1_048_576 }],
      [spentReader.id, { reasoning: true, input: ["text", "image"], contextWindow: 500_000 }],
      [readsPictures.id, { reasoning: true, input: ["text", "image"], contextWindow: 1_048_576 }],
    ]);
    const helper = fakeHelper();
    const { supervisor, sessionSpecs, events } = setup(helper, {
      realRouter: (db) =>
        catalogLessRouter(db, [textOnly, spentReader, readsPictures], {
          capabilityFor: (ref) => defs.get(ref.id),
          slotsFor: (model) => (model.id === readsPictures.id ? ["medium"] : ["high"]),
          spent: [spentReader],
        }),
    });

    await supervisor.intake.commission({
      title: "Fix the dialog",
      intent: intentOf("fix the dialog in this picture"),
      attachments: keepImages(randomUUID(), [{ ...pngImage, name: "dialog.png" }]),
      shape: { intelligence: "high" },
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    expect(sessionSpecs[0]?.model).toEqual(readsPictures);
    expect(events.map((event) => ("text" in event ? event.text : ""))).toContain(
      '"Fix the dialog" is a hard task on a model for normal tasks. Your models for hard tasks have used up their allowance right now.',
    );
  });

  // An earlier task was spawned on a project that runs on Automatic, and
  // its helper's brief carried no picture, so it answered without seeing
  // the person's screenshot. The message attaches only after the spawn
  // returns, so the start Automatic makes at once must carry it itself.
  it("briefs a helper that Automatic starts at once with its message's pictures and files", async () => {
    vi.useRealTimers();
    initOverflowDir(scratchDir("heygm-automatic-text-"));
    const dir = scratchDir("heygm-automatic-pictures-");
    execFileSync("git", ["-C", dir, "init", "--initial-branch=main"]);
    execFileSync("git", ["-C", dir, "remote", "add", "origin", "https://github.com/o/ledger.git"]);
    const helper = fakeHelper();
    const { supervisor, repos, tasks, inbox } = setup(helper, {
      automatic: {
        choose: async () => ({
          computerId: null,
          routed: { choice: { provider: "gm-mock", id: "mock-1" }, bucket: "high", rule: "R8" },
        }),
      },
    });
    const { repo } = await repos.setup({ kind: "adopt", path: dir, name: "ledger" });
    repos.setRunsOn(repo.id, AUTOMATIC_COMPUTER);
    const attachments = keepImages(randomUUID(), [{ ...pngImage, name: "ring.png" }]);
    const messageFiles: MessageFile[] = [];
    const content = "Helper,Ring\r\n3a9542a5,orphan\r\n".repeat(100);
    withPastedFiles("Read this", [{ name: "ring.csv", text: content }], messageFiles);

    const { taskId } = await supervisor.intake.commission({
      title: "Identify the orphan on the ring",
      intent: intentOf("which helper is the orange one at the bottom of this ring?"),
      repoId: repo.id,
      attachments,
      messageFiles,
    });
    await vi.waitFor(() => expect(helper.promptCalls.length).toBeGreaterThan(0));

    expect(tasks.get(taskId)?.status).toBe("active");
    const brief = helper.promptCalls[0] ?? "";
    expect(brief).toContain(
      "Pictures: the user attached 1 picture to the messages this task came from.\nIt rides with this brief.",
    );
    const delivered = /^- ring\.png: (.+)$/m.exec(brief)?.[1] ?? "";
    expect(delivered).toContain(`/helpers/${taskId}/temp/handover/`);
    expect(readFileSync(delivered)).toEqual(
      readFileSync(attachmentPath(attachments[0] as AttachmentRef)),
    );
    expect(helper.promptImageCalls[0]).toEqual([pngImage]);
    const file = /Attached file ring\.csv: (.+) \(the full copy/.exec(brief)?.[1] ?? "";
    expect(readFileSync(file).equals(Buffer.from(content))).toBe(true);
    // A retried first turn carries the picture again.
    expect(inbox.inFlight(taskId)[0]?.facts).toMatchObject({
      kind: "attachments-kept",
      attachments,
    });
  });

  it("hands a planned task the complete text file from its message, not just its preview", async () => {
    // A complete text attachment follows the started task.
    vi.useRealTimers();
    initOverflowDir(scratchDir("heygm-task-text-"));
    const helper = fakeHelper();
    const { supervisor, tasks } = setup(helper);
    const build = supervisor.intake.plan({
      title: "Read the notes",
      intent: intentOf("Read the notes"),
    });
    const messageFiles: MessageFile[] = [];
    const content = "Date,Observation\r\n2026-10-25,Dialog cannot open\r\n".repeat(100);
    const text = withPastedFiles("Read this", [{ name: "notes.csv", text: content }], messageFiles);
    tasks.capture.openAsk({ id: "text-message", text, messageFiles });
    tasks.capture.attachAsk("text-message", build.id, "tool:create_task");
    await supervisor.starts.startQueuedNow(build.key);
    await vi.waitFor(() => expect(helper.promptCalls.length).toBeGreaterThan(0));
    const brief = helper.promptCalls[0] ?? "";
    const delivered = /Attached file notes.csv: (.+) \(the full copy/.exec(brief)?.[1] ?? "";
    expect(delivered).toContain(`/helpers/${build.id}/temp/handover/`);
    expect(readFileSync(delivered).equals(Buffer.from(content))).toBe(true);
    expect(statSync(delivered).mode & 0o777).toBe(0o600);
    expect(readFileSync(messageFiles[0]?.path ?? "", "utf8")).toBe(content);
  });

  it("refuses a changed text attachment before starting the model", async () => {
    // Never pass off a truncated or changed file as the attachment.
    vi.useRealTimers();
    initOverflowDir(scratchDir("heygm-task-text-"));
    const helper = fakeHelper();
    const { supervisor, ops, tasks } = setup(helper);
    const messageFiles: MessageFile[] = [];
    withPastedFiles(
      "Read this",
      [{ name: "notes.txt", text: "Dialog cannot open." }],
      messageFiles,
    );
    writeFileSync(messageFiles[0]?.path ?? "", "Changed after acceptance.");
    // The answer comes before the start; the start refuses and
    // the GM hears why.
    const { taskId, started } = await supervisor.intake.commission({
      title: "Read the notes",
      intent: intentOf("Read the notes"),
      messageFiles,
    });
    await started;
    expect(ops.find((line) => line.includes(`task ${taskId} "Read the notes"`))).toContain(
      "could not start",
    );
    expect(ops.find((line) => line.includes(`task ${taskId} "Read the notes"`))).toContain(
      "notes.txt changed",
    );
    expect(tasks.get(taskId)?.status).not.toBe("active");
    expect(helper.promptCalls).toEqual([]);
  });

  it("briefs a planned builder with the pictures of its own messages and its plan's, counting a copy that is gone", async () => {
    vi.useRealTimers();
    const helper = fakeHelper();
    const { supervisor, tasks } = setup(helper);
    const plan = supervisor.intake.plan({ title: "Plan the panel", intent: intentOf("plan it") });
    const build = supervisor.intake.plan({
      title: "Build the panel",
      intent: intentOf("build it"),
      shape: { basis: plan.key },
    });
    const message = (
      id: string,
      images: { mimeType: "image/png" | "image/jpeg"; data: string; name: string }[],
    ) => tasks.capture.openAsk({ id, text: id, attachments: keepImages(randomUUID(), images) });
    message("on-plan", [{ ...pngImage, name: "before.png" }]);
    message("on-build", [
      { ...jpegImage, name: "mock.jpg" },
      { ...pngImage, name: "before-again.png" },
    ]);
    message("gone", [
      {
        ...jpegImage,
        name: "lost.jpg",
        data: Buffer.from([0xff, 0xd8, 0xff, 1]).toString("base64"),
      },
    ]);
    tasks.capture.attachAsk("on-plan", plan.id, "tool:create_task");
    tasks.capture.attachAsk("on-build", build.id, "tool:update_task");
    tasks.capture.attachAsk("gone", build.id, "tool:update_task");
    rmSync(attachmentPath(tasks.capture.getAsk("gone")?.attachments[0] as AttachmentRef));

    await supervisor.starts.startQueuedNow(build.key);
    await vi.waitFor(() => expect(helper.promptCalls.length).toBeGreaterThan(0));
    const brief = helper.promptCalls[0] ?? "";
    // Its own messages first, then its plan's; the same picture sent twice rides once.
    expect(brief).toContain(
      "Pictures: the user attached 3 pictures to the messages this task came from.\n2 pictures ride with this brief.\n1 picture could not be found among the app's copies.",
    );
    expect(brief).toMatch(/- mock\.jpg: .+\n- before-again\.png: .+$/m);
    expect(brief).not.toContain("before.png:");
    expect(helper.promptImageCalls[0]).toEqual([jpegImage, pngImage]);
  });

  // A review: a brief splits its pictures as a steer does, the first four riding and
  // the rest named by path, and a copy that is gone on either side is counted, never named.
  it("splits a brief's six pictures as a steer does, counting a gone copy on each side", async () => {
    vi.useRealTimers();
    const helper = fakeHelper();
    const { supervisor, tasks } = setup(helper);
    const build = supervisor.intake.plan({ title: "Build the panel", intent: intentOf("build") });
    // Six screenshots, each its own bytes.
    const shots = Array.from({ length: 6 }, (_, i) => ({
      mimeType: "image/png" as const,
      data: Buffer.concat([Buffer.from("89504e470d0a1a0a", "hex"), randomBytes(64)]).toString(
        "base64",
      ),
      name: `screen-${i + 1}.png`,
    }));
    tasks.capture.openAsk({ id: "six", text: "six", attachments: keepImages(randomUUID(), shots) });
    tasks.capture.attachAsk("six", build.id, "tool:update_task");
    const kept = tasks.capture.getAsk("six")?.attachments ?? [];
    for (const gone of [kept[1], kept[5]]) rmSync(attachmentPath(gone as AttachmentRef));

    await supervisor.starts.startQueuedNow(build.key);
    await vi.waitFor(() => expect(helper.promptCalls.length).toBeGreaterThan(0));
    const brief = helper.promptCalls[0] ?? "";
    expect(brief).toContain(
      "Pictures: the user attached 6 pictures to the messages this task came from.\nThe first 3 pictures ride with this brief; 1 more did not fit in one turn.\n2 pictures could not be found among the app's copies.",
    );
    expect(helper.promptImageCalls[0]).toEqual(
      [shots[0], shots[2], shots[3]].map((shot) => ({
        mimeType: shot?.mimeType,
        data: shot?.data,
      })),
    );
    for (const shot of [shots[0], shots[2], shots[3], shots[4]])
      expect(brief).toMatch(new RegExp(`^- ${shot?.name.replace(".", "\\.")}: .+$`, "m"));
    for (const shot of [shots[1], shots[5]]) expect(brief).not.toContain(`- ${shot?.name}:`);
  });
});
