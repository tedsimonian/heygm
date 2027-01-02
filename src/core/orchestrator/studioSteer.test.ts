/**
 * How the studio steers a helper (`StudioSteer`) and hands it files (the
 * hand-over doors of `StudioSessions`; docs/inbox.md, docs/integrations.md
 * "Google"): the steers it refuses before anything reaches the
 * task's lane, a steer kept on the lane while the helper's computer is out
 * of reach or its resume failed, and files handed on from another task's
 * report or saved from outside, here or on a computer that runs work. These
 * cases pin the behaviour no other test reaches. Each drives a public door of
 * those owners and reads its answer, the lane and the record.
 */

import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileSizeWords } from "@shared/attachments";
import { placedEventSchema } from "@shared/work";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { standingApproval } from "../../../tests/helpers/settleHarness";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  reboot,
  setup,
  tick,
  workComputer,
} from "../../../tests/helpers/studioHarness";
import { seedDelivery } from "../../../tests/helpers/taskDelivery";
import { CLAUDE_CONTROL_PROFILE } from "../claude/claudeQueryCore";
import { initOverflowDir } from "../overflow";
import { helperHandoverDir } from "../paths";
import { PlacedSession, type PlacedSessionLink } from "../placed/placedSession";
import { sendSourceFile } from "../placed/sourceFiles";
import type { WorkDevices } from "../placed/workDevices";
import { GM_RECIPIENT, InboxStore } from "../storage/inboxStore";
import { HANDOVER_IN_DIR_NAME, handoverFileName, keepHandoverFiles } from "../tasks/handoverFiles";
import { seedTask } from "../tasks/seedTask";
import { inputNote } from "../tasks/studioTranscript";
import { TaskService } from "../tasks/taskService";
import { PlacedTasks } from "../workMode/placedTasks";
import {
  coveredNextStep,
  declareMergeGuidance,
  keptApprovalLine,
  outstandingGuidance,
} from "./mergeAuthorization";
import { BACKLOG_STEER_LINE } from "./studioTurns";
import {
  FILES_LEFT_OUT,
  FILES_NOT_ARRIVED,
  GUIDANCE_MARK_WORDS,
  guidanceMarkOf,
  PERSON_FILES_MISSING,
  renderWake,
} from "./wakes";

const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HJ3AAAAAC0lEQVR42mNkAAIAAAoAAv/lxKUAAAAASUVORK5CYII=";

fakeStudioTimersEachTest();

const MINI = "mini-device";

/** A helper in its first turn, on a supervisor whose computer that runs work answers `fields`. */
async function running(fields: Parameters<typeof workComputer>[2] = {}) {
  const helper = fakeHelper();
  const h = setup(helper, { machines: workComputer(MINI, "Studio Mac mini", fields) });
  const { taskId } = await h.supervisor.intake.commission({
    title: "Count presses",
    intent: intentOf("make the meter count every press"),
  });
  await tick();
  return { ...h, helper, taskId };
}

function steers(h: Pick<ReturnType<typeof setup>, "tasks">, taskId: string) {
  return h.tasks
    .timeline(taskId)
    .filter((event) => event.kind === "steered")
    .map((event) => event.data?.outcome);
}

function prompts(h: Pick<ReturnType<typeof setup>, "tasks">, taskId: string) {
  return h.tasks
    .timeline(taskId)
    .filter((event) => event.kind === "steered")
    .map((event) => event.data?.prompts as string[] | undefined);
}

describe("a helper's steer, as StudioSteer delivers it", () => {
  it("refuses a steer it cannot carry before anything reaches the task's lane", async () => {
    let takesResponses = true;
    const h = await running({ takesResponses: () => takesResponses });
    const lane = () => h.inbox.allFor(h.taskId).length;
    const before = lane();

    await expect(
      h.supervisor.steer.steerHelper(h.taskId, "check the meter", "person", {
        response: { mode: "expected" },
      }),
    ).rejects.toThrow("Only a GM message creates or cancels its response expectations.");

    const answered = h.inbox.requestResponse(h.taskId, "Does the meter count?");
    h.inbox.submitResponse(
      { requestId: answered.request.id, responseId: "r-1", status: "answered" },
      { task: h.taskId, session: null },
      "It counts every press.",
    );
    await expect(
      h.supervisor.steer.steerHelper(h.taskId, "never mind", "gm", {
        response: { mode: "guidance-only", cancel: [answered.request.id] },
      }),
    ).rejects.toThrow("An answered request cannot be cancelled. Nothing was sent.");

    seedTask(h.tasks, { id: "t-other", title: "Fix the nav", status: "idle" });
    const foreign = h.inbox.requestResponse("t-other", "Is the nav fixed?");
    await expect(
      h.supervisor.steer.steerHelper(h.taskId, "never mind", "gm", {
        response: { mode: "guidance-only", cancel: [foreign.request.id] },
      }),
    ).rejects.toThrow(
      `Response request ${foreign.request.id} does not belong to this task. Nothing was sent.`,
    );

    // On a computer whose HeyGM predates tracked responses, one is never asked of it.
    h.tasks.placement.setDevice(h.taskId, MINI);
    takesResponses = false;
    await expect(
      h.supervisor.steer.steerHelper(h.taskId, "does it count?", "gm", {
        response: { mode: "expected" },
      }),
    ).rejects.toThrow(
      "Update HeyGM on the work computer before requesting a tracked response. Nothing was sent.",
    );

    // The two requests written above are the only rows: no refused steer reached the lane.
    expect(lane()).toBe(before + 1);
    expect(h.inbox.responseRequest(foreign.request.id)?.state).toBe("pending");
    expect(steers(h, h.taskId)).toEqual([]);
    expect(h.helper.steer).not.toHaveBeenCalled();
  });

  it("keeps a steer on the lane while the helper's computer is out of reach, and one whose resume failed", async () => {
    let ready = true;
    const h = await running({ ready: () => ready, folders: () => undefined });
    h.tasks.placement.setDevice(h.taskId, MINI);
    ready = false;

    expect(await h.supervisor.steer.steerHelper(h.taskId, "count the long presses too")).toBe(
      "recorded-held",
    );
    expect(h.helper.steer).not.toHaveBeenCalled();
    expect(steers(h, h.taskId)).toEqual(["recorded-held"]);
    expect(h.inbox.pending(h.taskId).map(renderWake)).toContain("count the long presses too");

    // A task whose conversation is held on a computer that cannot give its folders back.
    seedTask(h.tasks, {
      id: "t-there",
      title: "Fix the nav",
      branch: "heygm/task-t-there",
      worktreeDir: "/work/t-there",
      sessionFile: "/sessions/t-there.jsonl",
      deviceId: MINI,
      status: "idle",
    });
    ready = true;
    expect(await h.supervisor.steer.steerHelper("t-there", "use the new icons")).toBe(
      "recorded-retrying",
    );
    expect(steers(h, "t-there")).toEqual(["recorded-retrying"]);
    expect(h.inbox.pending("t-there").map(renderWake)).toEqual(["use the new icons"]);
    expect(h.supervisor.sessions.conversationHeld("t-there")).toBe(false);
  });

  // The GM's reply to the person waited on steers that
  // were still being delivered, once for 72 seconds handing files over.
  it("answers the GM's steer once it is recorded, while its delivery into the turn still runs", async () => {
    const h = await running();
    let delivered!: () => void;
    h.helper.steer.mockImplementationOnce(
      () =>
        new Promise<void>((resolve) => {
          delivered = resolve;
        }),
    );

    expect(
      await h.supervisor.steer.steerHelper(h.taskId, "count the long presses too", "gm", {
        behind: true,
      }),
    ).toBe("recorded-sending");
    expect(h.helper.steer.mock.calls[0]?.[0]).toBe("count the long presses too");
    expect(steers(h, h.taskId)).toEqual([]);

    // The session reads it before its delivery answers: the row is noted once its steer is recorded.
    h.helper.emit({
      type: "input_read",
      textSha256: sha256("count the long presses too"),
      entry: "id:u7",
    });
    delivered();
    await tick();
    expect(steers(h, h.taskId)).toEqual(["mid-turn"]);
    // The transcript reads the steer as sent where the session holds it, by its row.
    expect(prompts(h, h.taskId)).toEqual([[inputNote("count the long presses too", "id:u7")]]);
  });

  it("answers a GM steer with files before they cross, and wakes it when they cannot", async () => {
    let copied!: (path: string) => void;
    let refused!: (error: Error) => void;
    const sourceFile = vi.fn(
      () =>
        new Promise<string>((resolve, reject) => {
          copied = resolve;
          refused = reject;
        }),
    );
    const h = await running({ sourceFile, takesHandover: () => true });
    h.tasks.placement.setDevice(h.taskId, MINI);
    seedTask(h.tasks, { id: "t-finder", title: "Find the screenshot", status: "idle" });
    const picture = join(scratchDir("heygm-handed-"), "clipped card.png");
    writeFileSync(picture, "a picture of the clipped card");
    await keepHandoverFiles([picture], helperHandoverDir(h.paths, "t-finder"));
    const source = { response: { mode: "guidance-only" as const } };

    // A refusal the checks know still comes back at once, and sends nothing.
    await expect(
      h.supervisor.steer.steerAfterFiles("t-none", h.taskId, "look at it", source),
    ).rejects.toThrow("There is no task t-none to hand files from.");

    const finder = h.tasks.get("t-finder")?.key ?? "";
    const missing = `Files from ${finder} were to come with the message below, but they did not arrive. If you need them, say so in your report.`;
    const lane = () => h.inbox.pending(h.taskId).map((row) => row.text);
    await h.supervisor.steer.steerAfterFiles("t-finder", h.taskId, "look at it", source);
    expect(sourceFile).toHaveBeenCalledTimes(1);
    expect(h.helper.steer).not.toHaveBeenCalled();
    // Recorded on the lane as it was sent, so a quit loses nothing; until
    // the files arrive, its line says what is true if they never do (the
    // person's answer on a review of an earlier task).
    expect(lane()).toEqual([missing, "look at it"]);
    copied(`/mini/temp/${h.taskId}/clipped card.png`);
    await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(1));
    const [handed] = h.helper.steer.mock.calls[0]?.[0].split("\n\n") ?? [];
    expect(handed).toMatch(new RegExp(`^Files handed to you from ${finder}`));
    expect(h.helper.steer.mock.calls[0]?.[0]).toBe(`${handed}\n\nlook at it`);

    await h.supervisor.steer.steerAfterFiles("t-finder", h.taskId, "and this one", source);
    refused(new Error("Studio Mac mini is out of reach."));
    // The message still reaches the helper, saying its files did not arrive.
    await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(2));
    expect(h.helper.steer.mock.calls[1]?.[0]).toBe(`${missing}\n\nand this one`);
    expect(h.ops).toContain(
      renderWake({
        facts: {
          kind: "handover-failed",
          task: { id: h.taskId, title: "Count presses" },
          from: h.tasks.get("t-finder")?.key ?? "",
          error: "Studio Mac mini is out of reach.",
          arrived: 0,
          files: 1,
        },
      }),
    );
  });

  // A review of an earlier task: a steer with files answered before the
  // copy must keep the GM's order and refuse before copying.
  it("keeps a later message behind a hand-over still copying, and refuses a dropped task before copying", async () => {
    let copied!: (path: string) => void;
    const sourceFile = vi.fn(
      () =>
        new Promise<string>((resolve) => {
          copied = resolve;
        }),
    );
    const h = await running({ sourceFile, takesHandover: () => true });
    h.tasks.placement.setDevice(h.taskId, MINI);
    seedTask(h.tasks, { id: "t-finder", title: "Find the screenshot", status: "idle" });
    const picture = join(scratchDir("heygm-handed-"), "clipped card.png");
    writeFileSync(picture, "a picture of the clipped card");
    await keepHandoverFiles([picture], helperHandoverDir(h.paths, "t-finder"));
    const source = { response: { mode: "guidance-only" as const } };

    await h.supervisor.steer.steerAfterFiles("t-finder", h.taskId, "look at it", source);
    expect(
      await h.supervisor.steer.steerHelper(h.taskId, "then fix the clipping", "gm", source),
    ).toBe("after-files");
    expect(h.helper.steer).not.toHaveBeenCalled();
    // Both are on the lane already, held until the files arrive.
    expect(
      h.inbox
        .pending(h.taskId)
        .map((row) => row.text)
        .slice(1),
    ).toEqual(["look at it", "then fix the clipping"]);
    copied(`/mini/temp/${h.taskId}/clipped card.png`);
    await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(1));
    expect(h.helper.steer.mock.calls[0]?.[0]).toMatch(
      /^Files handed to you from [^\n]+\n\nlook at it\n\nthen fix the clipping$/,
    );

    seedTask(h.tasks, { id: "t-done", title: "Ship the icons", status: "cancelled" });
    await expect(
      h.supervisor.steer.steerAfterFiles("t-finder", "t-done", "look at it", source),
    ).rejects.toThrow("no longer steerable");
    expect(sourceFile).toHaveBeenCalledTimes(1);
  });

  // A review of an earlier task: a spawn whose start failed stays open for
  // start_now (the person's answer), so a message to it, with or without
  // files, waits on its lane for that retry instead of being refused.
  it("keeps a message, and one with files, to a task whose start failed for its retry", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    vi.mocked(h.sessions.open).mockRejectedValueOnce(new Error("Claude is not signed in here."));
    const { taskId, started } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await started;
    expect(h.tasks.get(taskId)).toMatchObject({ status: "open", startPolicy: "on-request" });
    seedTask(h.tasks, { id: "t-finder", title: "Find the screenshot", status: "idle" });
    const picture = join(scratchDir("heygm-handed-"), "clipped card.png");
    writeFileSync(picture, "a picture of the clipped card");
    await keepHandoverFiles([picture], helperHandoverDir(h.paths, "t-finder"));
    const source = { response: { mode: "guidance-only" as const } };

    expect(
      await h.supervisor.steer.steerHelper(taskId, "count long presses too", "gm", source),
    ).toBe("recorded-queued");
    await h.supervisor.steer.steerAfterFiles("t-finder", taskId, "look at it", source);
    const finder = h.tasks.get("t-finder")?.key ?? "";
    expect(h.inbox.pending(taskId).map((row) => row.text)).toEqual([
      "count long presses too",
      `Files from ${finder} were to come with the message below, but they did not arrive. If you need them, say so in your report.`,
      "look at it",
    ]);
    expect(h.ops.filter((op) => op.includes("were not handed over"))).toEqual([]);

    await h.supervisor.starts.startQueuedNow(taskId);
    // Its helper reads both once it has started, the files where they now are.
    const read = () =>
      [...helper.promptCalls, ...helper.steer.mock.calls.map(([text]) => text)].join("\n\n");
    await vi.waitFor(() =>
      expect(read()).toMatch(new RegExp(`Files handed to you from ${finder}[^\n]*\n\nlook at it`)),
    );
    expect(read()).toContain("count long presses too");
    expect(h.ops.filter((op) => op.includes("were not handed over"))).toEqual([]);
  });

  // The person answered a helper's card on a task that had not
  // run yet, at the moment its start had claimed it but its helper's
  // conversation was still opening, and the choice was refused as "starting"
  // and lost. It waits on the lane like one clicked a moment earlier or later.
  it("keeps a card choice clicked while its task's helper is still opening, for the turn after its brief", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Reply on issue #801",
      intent: intentOf("reply on issue #801 with the words the user gives"),
      startAfter: { at: Date.now() - 1 },
    });
    const title = "What should the reply on issue #801 say?";
    const cardId = h.supervisor.cards.emitHelperCard(
      taskId,
      {
        id: "reply-801",
        title,
        body: '<p>Issue #801 asks why the meter resets.</p><label>Reply text <textarea name="note"></textarea></label>',
        actions: [
          { id: "post", label: "Post it", default: true },
          { id: "hold", label: "Hold it", declines: true },
        ],
      },
      "Reply on issue #801",
      "Scripted model",
      undefined,
      false,
    );
    h.supervisor.cards.closeOut({ kind: "helper", taskId }, "idle");
    let opened = () => {};
    const opening = new Promise<void>((resolve) => {
      opened = resolve;
    });
    h.sessions.open.mockImplementationOnce(async () => {
      await opening;
      return helper;
    });

    const started = h.supervisor.starts.dispatchQueuedTask(taskId);
    await vi.waitFor(() => expect(h.sessions.open).toHaveBeenCalledTimes(1));
    expect(h.tasks.get(taskId)).toMatchObject({
      status: "active",
      activity: "starting",
      sessionFile: null,
    });
    const reply = "It resets at midnight; the fix ships next week.";
    h.supervisor.cardActions.act(cardId, "post", "chrome", {
      answers: [{ name: "note", values: [reply], changed: true }],
    });
    await vi.waitFor(() => expect(steers(h, taskId)).toEqual(["recorded-queued"]));
    opened();
    await started;
    await tick();
    expect(helper.promptCalls).toHaveLength(1);
    await endTurn(helper, taskId, "Waiting on the user's words.");

    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
    expect(helper.promptCalls[1]).toContain(`Card "${title}": the user chose "Post it" (post).`);
    expect(helper.promptCalls[1]).toContain(reply);
    expect(h.inbox.pending(taskId)).toEqual([]);
    expect(
      h.events.filter((event) => event.type === "gm_note" && event.text.includes("card choice")),
    ).toEqual([]);
  });

  // A review of an earlier task: a started task in the backlog takes a
  // GM message by resuming its helper (docs/inbox.md), and one
  // that waited on files is a GM message too.
  it("resumes a started task in the backlog for a message whose files have crossed", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await tick();
    await endTurn(helper, taskId, "The meter counts every press.");
    h.supervisor.hostOps.moveToBacklog(taskId, { actor: "gm", via: "tool", decision: null });
    await tick();
    expect(await h.supervisor.sessions.releaseConversation(taskId)).toBe(true);
    seedTask(h.tasks, { id: "t-finder", title: "Find the screenshot", status: "idle" });
    const picture = join(scratchDir("heygm-handed-"), "clipped card.png");
    writeFileSync(picture, "a picture of the clipped card");
    await keepHandoverFiles([picture], helperHandoverDir(h.paths, "t-finder"));
    const opened = h.sessions.open.mock.calls.length;

    await h.supervisor.steer.steerAfterFiles("t-finder", taskId, "look at it", {
      response: { mode: "guidance-only" as const },
    });
    const finder = h.tasks.get("t-finder")?.key ?? "";
    await vi.waitFor(() =>
      expect(helper.promptCalls.at(-1)).toMatch(
        new RegExp(`Files handed to you from ${finder}[^\n]*\n\nlook at it`),
      ),
    );
    expect(h.sessions.open.mock.calls.length).toBe(opened + 1);
    expect(helper.promptCalls.at(-1)?.startsWith(BACKLOG_STEER_LINE)).toBe(true);
  });

  // The person's answer on a review of an earlier task: a message with
  // files is saved on the task when it is sent, so a quit loses nothing.
  it("keeps a message whose files were still crossing when the app quit, for the next launch", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Count presses",
      intent: intentOf("make the meter count every press"),
    });
    await tick();
    await endTurn(helper, taskId, "The meter counts every press.");
    seedTask(h.tasks, { id: "t-finder", title: "Find the screenshot", status: "idle" });
    const picture = join(scratchDir("heygm-handed-"), "clipped card.png");
    writeFileSync(picture, "a picture of the clipped card");
    await keepHandoverFiles([picture], helperHandoverDir(h.paths, "t-finder"));
    // The copy to the task's folder is still going when the app quits.
    vi.spyOn(h.supervisor.sessions, "prepareHandFiles").mockResolvedValue({
      files: 1,
      copy: () => new Promise<string>(() => {}),
    });

    await h.supervisor.steer.steerAfterFiles("t-finder", taskId, "look at it", {
      response: { mode: "guidance-only" as const },
    });
    expect(helper.steer).not.toHaveBeenCalled();
    await h.supervisor.disposeAll();
    h.inbox.resetInFlight();

    const resumed = fakeHelper();
    const fresh = reboot(
      h,
      vi.fn(async () => resumed),
      { tasks: new TaskService({ db: h.db, repos: h.repos, strict: true }) },
    );
    await fresh.watch.sweepInbox(Date.now() + 100_000);
    await tick();
    const finder = h.tasks.get("t-finder")?.key ?? "";
    expect(resumed.promptCalls).toEqual([
      expect.stringContaining(
        `Files from ${finder} were to come with the message below, but they did not arrive. If you need them, say so in your report.\n\nlook at it`,
      ),
    ]);
    expect(resumed.promptCalls[0]?.split("look at it")).toHaveLength(2);
    await fresh.disposeAll();
  });

  it("hands another task's reported files on, refusing what it cannot deliver", async () => {
    const sourceFile = vi.fn(async (_machine: string, taskId: string, file: string) =>
      join("/mini/temp", taskId, file),
    );
    let takesHandover = false;
    const h = await running({ sourceFile, takesHandover: () => takesHandover });
    seedTask(h.tasks, { id: "t-finder", title: "Find the screenshot", status: "idle" });
    seedTask(h.tasks, { id: "t-empty", title: "Find nothing", status: "idle" });
    seedTask(h.tasks, { id: "t-later", title: "Fix the clipped card", status: "queued" });
    const picture = join(scratchDir("heygm-handed-"), "clipped card.png");
    writeFileSync(picture, "a picture of the clipped card");
    const handover = helperHandoverDir(h.paths, "t-finder");
    const [kept] = await keepHandoverFiles([picture], handover);
    if (!kept) throw new Error("the picture was not kept");
    const key = (id: string) => h.tasks.get(id)?.key;

    await expect(h.supervisor.sessions.handFiles("t-none", h.taskId)).rejects.toThrow(
      "There is no task t-none to hand files from.",
    );
    await expect(h.supervisor.sessions.handFiles("t-finder", "t-none")).rejects.toThrow(
      "There is no task t-none to hand files to.",
    );
    await expect(h.supervisor.sessions.handFiles("t-empty", h.taskId)).rejects.toThrow(
      `${key("t-empty")} has no reported files to hand on: its helper passes them in report files.`,
    );
    await expect(h.supervisor.sessions.handFiles("t-finder", "t-later")).rejects.toThrow(
      `${key("t-later")} has not started, so there is no folder to hand files into yet.`,
    );
    h.tasks.placement.setDevice(h.taskId, MINI);
    await expect(h.supervisor.sessions.handFiles("t-finder", h.taskId)).rejects.toThrow(
      `${key(h.taskId)} runs on Studio Mac mini, which needs an update to HeyGM before it can take handed files.`,
    );
    expect(sourceFile).not.toHaveBeenCalled();

    takesHandover = true;
    const guidance = await h.supervisor.sessions.handFiles("t-finder", h.taskId);
    expect(sourceFile.mock.calls).toEqual([
      [MINI, h.taskId, kept.file, join(handover, kept.file), "handover"],
    ]);
    expect(guidance).toBe(
      `Files handed to you from ${key("t-finder")}, verified byte for byte, in your hand-over folder: /mini/temp/${h.taskId}/${kept.file} (${fileSizeWords(kept.size)}). They may hold secrets: never print, quote or paste their content anywhere, and read only what your work needs. They are removed when this task closes.`,
    );
  });

  it("saves a file from outside into a task's folder on its computer, once that computer takes one", async () => {
    const sourceFile = vi.fn(async (_machine: string, taskId: string, file: string) =>
      join("/mini/temp", taskId, file),
    );
    let takesOutsideFiles = false;
    const h = await running({ sourceFile, takesOutsideFiles: () => takesOutsideFiles });
    seedTask(h.tasks, { id: "t-later", title: "Fix the clipped card", status: "queued" });
    const bytes = Buffer.from("the invoice");

    expect(h.supervisor.sessions.outsideFileRefusal("t-later")).toBe(
      "this task is not running, so it has no hand-over folder to save into.",
    );
    expect(h.supervisor.sessions.outsideFileRefusal(h.taskId)).toBeUndefined();
    h.tasks.placement.setDevice(h.taskId, MINI);
    const refusal =
      "update HeyGM on Studio Mac mini before a file from outside can be saved into this task's folder there.";
    expect(h.supervisor.sessions.outsideFileRefusal(h.taskId)).toBe(refusal);
    await expect(
      h.supervisor.sessions.saveOutsideFile(h.taskId, "invoice.pdf", bytes),
    ).rejects.toThrow(refusal);
    expect(sourceFile).not.toHaveBeenCalled();

    takesOutsideFiles = true;
    expect(h.supervisor.sessions.outsideFileRefusal(h.taskId)).toBeUndefined();
    const sha256 = createHash("sha256").update(bytes).digest("hex");
    const file = handoverFileName("invoice.pdf", sha256);
    expect(await h.supervisor.sessions.saveOutsideFile(h.taskId, "invoice.pdf", bytes)).toEqual({
      file,
      path: `/mini/temp/${h.taskId}/${file}`,
    });
    expect(sourceFile.mock.calls).toEqual([
      // Verified there against the digest the file was named by.
      [MINI, h.taskId, file, expect.stringContaining("heygm-outside-"), "handover", sha256],
    ]);
  });

  // A person line steered into the turn ahead of an
  // older one waiting out its retry would carry a newer guidance mark the helper could declare
  // before reading the older line; the lane is read in the order it was written.
  it("keeps a newer guidance mark behind an older one waiting out its retry, and steers both in order", async () => {
    const h = await running();
    // The person's kept merge approval stands, so each line takes the next guidance mark.
    seedDelivery(h.tasks, h.taskId, { mergeAuthorization: standingApproval() });
    h.helper.steer.mockRejectedValueOnce(new Error("The turn did not take the steer."));
    expect(await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this")).toEqual({
      ok: true,
    });
    await vi.waitFor(() => expect(steers(h, h.taskId)).toEqual(["recorded-retrying"]));
    expect(await h.supervisor.steer.steerFromHelperTab(h.taskId, "Merge it")).toEqual({
      ok: true,
    });
    await tick();
    expect(steers(h, h.taskId)).toEqual(["recorded-retrying", "recorded-retrying"]);
    expect(h.helper.steer).toHaveBeenCalledTimes(1);

    await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 3_600_000);
    expect(h.helper.steer).toHaveBeenCalledTimes(2);
    const told = String(h.helper.steer.mock.calls[1]?.[0]);
    expect(told.indexOf("Like this")).toBeGreaterThanOrEqual(0);
    expect(told.indexOf("Like this")).toBeLessThan(told.indexOf(`${GUIDANCE_MARK_WORDS} 1 `));
    expect(told.indexOf(`${GUIDANCE_MARK_WORDS} 1 `)).toBeLessThan(told.indexOf("Merge it"));
    expect(told.indexOf("Merge it")).toBeLessThan(told.indexOf(`${GUIDANCE_MARK_WORDS} 2 `));
    // Both rows are noted as carried by the one steer that delivered them, once the session read
    // it; the refused attempt before it claims nothing.
    expect(prompts(h, h.taskId)).toEqual([[], []]);
    h.helper.emit({ type: "input_read", textSha256: sha256(told), entry: "id:u9" });
    expect(prompts(h, h.taskId)).toEqual([[inputNote(told, "id:u9")], [inputNote(told, "id:u9")]]);
  });

  // Two Helper-tab lines of the same words, the first handed to a session that never takes it,
  // as a work computer whose turn had not started answers. The read of the second names the order
  // it was handed with, so its entry is the second's alone, never the older undelivered one's.
  it("notes a read on the send whose order it names, never an older undelivered one with its words", async () => {
    const h = await running();
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await tick();
    expect(steers(h, h.taskId)).toEqual(["mid-turn", "mid-turn"]);
    const [first, second] = h.helper.steer.mock.calls;
    expect(String(first?.[0])).toBe(String(second?.[0]));
    const told = String(second?.[0]);
    // A read with no order cannot say which of the two it took, so it claims neither.
    h.helper.emit({ type: "input_read", textSha256: sha256(told), entry: "id:u20" });
    expect(prompts(h, h.taskId)).toEqual([[], []]);
    // The read as a computer that runs work sends it home, through the link's own shape.
    const read = placedEventSchema.parse(
      JSON.parse(
        JSON.stringify({
          type: "input_read",
          textSha256: sha256(told),
          entry: "id:u21",
          order: String(second?.[2]),
        }),
      ),
    );
    if (read.type !== "input_read") throw new Error("not a read");
    h.helper.emit(read);
    expect(prompts(h, h.taskId)).toEqual([[], [inputNote(told, "id:u21")]]);
  });

  // Two pictures under one name, each its own line of no words: the first the computer that runs
  // the work answered undelivered, the second the session read. The turn's end hands back only
  // the first, by its picture.
  it("hands back the unread one of two same-text picture lines at the turn's end, never the one read", async () => {
    const h = await running();
    const picture = (data: string) => ({
      mimeType: "image/png" as const,
      data,
      name: "screen.png",
    });
    const before = picture(PIXEL);
    const after = picture(`${PIXEL.slice(0, -4)}AAA=`);
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "", { images: [before] });
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "", { images: [after] });
    await tick();
    expect(steers(h, h.taskId)).toEqual(["mid-turn", "mid-turn"]);
    const [first, second] = h.helper.steer.mock.calls;
    const told = String(second?.[0]);
    expect(String(first?.[0])).toBe(told);
    h.helper.emit({
      type: "input_read",
      textSha256: sha256(told),
      entry: "id:u21",
      order: String(second?.[2]),
    });
    let left = [told];
    h.helper.takeUndeliveredSteers = () => {
      const taken = left;
      left = [];
      return taken;
    };

    const handed = h.helper.promptCalls.length;
    h.helper.finishPrompt();
    await vi.waitFor(() => expect(h.helper.promptCalls).toHaveLength(handed + 1));
    expect(h.helper.promptImageCalls.at(-1)?.map((image) => image.data)).toEqual([before.data]);
    h.helper.emit({
      type: "input_read",
      textSha256: sha256(String(h.helper.promptCalls.at(-1))),
      entry: "id:u31",
      order: h.helper.promptOrders.at(-1),
    });
    expect(prompts(h, h.taskId).map((notes) => notes?.map((note) => note.split("@")[1]))).toEqual([
      ["id:u31"],
      ["id:u21"],
    ]);
  });

  // From an older computer that names no send, a read cannot say which of the two it took: both
  // go back, so the helper may see one twice but never misses one.
  it("hands back both same-text picture lines at the turn's end when no read named either", async () => {
    const h = await running();
    const picture = (data: string) => ({
      mimeType: "image/png" as const,
      data,
      name: "screen.png",
    });
    const before = picture(PIXEL);
    const after = picture(`${PIXEL.slice(0, -4)}AAA=`);
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "", { images: [before] });
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "", { images: [after] });
    await tick();
    const told = String(h.helper.steer.mock.calls[1]?.[0]);
    h.helper.emit({ type: "input_read", textSha256: sha256(told), entry: "id:u21" });
    let left = [told];
    h.helper.takeUndeliveredSteers = () => {
      const taken = left;
      left = [];
      return taken;
    };

    const handed = h.helper.promptCalls.length;
    h.helper.finishPrompt();
    await vi.waitFor(() => expect(h.helper.promptCalls).toHaveLength(handed + 1));
    expect(h.helper.promptImageCalls.at(-1)?.map((image) => image.data)).toEqual([
      before.data,
      after.data,
    ]);
  });

  // A session can say it read a turn's prompt once the next turn began: the read still notes the
  // rows that prompt carried, by the order it names, never the newer prompt of the same words.
  it("notes a prompt's late read on its own rows once the next prompt was handed", async () => {
    const h = await running();
    h.helper.finishPrompt();
    await tick();
    const handed = () => h.helper.promptCalls.length;
    const before = handed();
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await vi.waitFor(() => expect(handed()).toBe(before + 1));
    h.helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await vi.waitFor(() => expect(handed()).toBe(before + 2));
    const [earlier, later] = h.helper.promptCalls.slice(before);
    expect(earlier).toBe(later);
    h.helper.emit({
      type: "input_read",
      textSha256: sha256(String(earlier)),
      entry: "id:u5",
      order: h.helper.promptOrders[before],
    });
    expect(prompts(h, h.taskId)).toEqual([[inputNote(String(earlier), "id:u5")], []]);
  });

  // Two Helper-tab lines of the same words: the first the turn refused, the second it took.
  // Each is noted by the session entry its read named, so the later read of the first, once
  // retried, never stands for the second's.
  it("notes each same-text line by the session's read that carried it, and none for a refused attempt", async () => {
    const h = await running();
    h.helper.steer.mockRejectedValueOnce(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await vi.waitFor(() => expect(steers(h, h.taskId)).toEqual(["recorded-retrying"]));
    expect(prompts(h, h.taskId)).toEqual([[]]);

    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await tick();
    expect(steers(h, h.taskId)).toEqual(["recorded-retrying", "mid-turn"]);
    const told = String(h.helper.steer.mock.calls[1]?.[0]);
    expect(h.helper.steer.mock.calls[0]?.[0]).toBe(told);
    h.helper.emit({ type: "input_read", textSha256: sha256(told), entry: "id:u21" });
    expect(prompts(h, h.taskId)).toEqual([[], [inputNote(told, "id:u21")]]);

    await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 3_600_000);
    expect(h.helper.steer).toHaveBeenCalledTimes(3);
    expect(String(h.helper.steer.mock.calls[2]?.[0])).toBe(told);
    h.helper.emit({ type: "input_read", textSha256: sha256(told), entry: "id:u31" });
    expect(prompts(h, h.taskId)).toEqual([
      [inputNote(told, "id:u31")],
      [inputNote(told, "id:u21")],
    ]);
  });

  // The GM's steer on the person's turn wraps
  // its mark in a tracked answer's request or cancellation, and a sweep's claim on a retry is not
  // the conversation taking it. A newer mark waits until the older one is taken, and the kept
  // merge stays held for both meanwhile.
  it("keeps a newer marked answer request behind an older one a retry still carries, and steers both in order", async () => {
    const h = await running();
    seedDelivery(h.tasks, h.taskId, { mergeAuthorization: standingApproval() });
    const guidance = () => h.tasks.get(h.taskId)?.delivery?.mergeAuthorization?.guidance;
    const holding = () => {
      const auth = h.tasks.get(h.taskId)?.delivery?.mergeAuthorization;
      if (!auth) throw new Error("no approval on the task");
      return outstandingGuidance(auth);
    };
    h.helper.steer.mockRejectedValueOnce(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerHelper(h.taskId, "Use the Layout section", "gm", {
      personWords: true,
      response: { mode: "expected" },
    });
    await vi.waitFor(() => expect(steers(h, h.taskId)).toEqual(["recorded-retrying"]));
    const requested = h.inbox.allFor(h.taskId)[0]?.facts;
    if (requested?.kind !== "response-request") throw new Error("no tracked answer on the lane");

    let refuse = (_caught: Error) => {};
    h.helper.steer.mockImplementationOnce(
      () =>
        new Promise<void>((_resolve, reject) => {
          refuse = reject;
        }),
    );
    const sweeping = h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 3_600_000);
    await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(2));
    await h.supervisor.steer.steerHelper(h.taskId, "Merge it as it is", "gm", {
      personWords: true,
      response: { mode: "guidance-only", cancel: [requested.requestId] },
    });
    await tick();
    expect(steers(h, h.taskId)).toEqual(["recorded-retrying", "recorded-retrying"]);
    expect(h.helper.steer).toHaveBeenCalledTimes(2);
    expect(holding()).toBe(2);

    refuse(new Error("The work computer did not take the steer."));
    await sweeping;
    expect(guidance()).toMatchObject({ latest: 2, declared: 0 });
    await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 7_200_000);
    expect(h.helper.steer).toHaveBeenCalledTimes(3);
    const told = String(h.helper.steer.mock.calls[2]?.[0]);
    expect(told.indexOf("Use the Layout section")).toBeGreaterThanOrEqual(0);
    expect(told.indexOf("Use the Layout section")).toBeLessThan(
      told.indexOf(`${GUIDANCE_MARK_WORDS} 1 `),
    );
    expect(told.indexOf(`${GUIDANCE_MARK_WORDS} 1 `)).toBeLessThan(
      told.indexOf("Merge it as it is"),
    );
    expect(told.indexOf("Merge it as it is")).toBeLessThan(
      told.indexOf(`${GUIDANCE_MARK_WORDS} 2 `),
    );
    expect(guidance()).toMatchObject({ latest: 2, declared: 0 });
    expect(holding()).toBe(2);
  });

  // The person chose to hold a kept approval while the GM recovers guidance its lane set
  // aside, rather than end it: each set-aside row holds the merge across a restart, a later mark of
  // the person's cannot lift it, another task's approval is untouched, and the helper is never
  // asked to declare a mark it was not sent. The GM's next message, whatever it says, puts
  // the rows themselves back on the lane under new marks, and only their declarations lift the hold.
  it("holds the kept merge on each set-aside row until the GM puts it back on the lane and it is declared", async () => {
    const h = await running();
    seedDelivery(h.tasks, h.taskId, { mergeAuthorization: standingApproval() });
    seedTask(h.tasks, { id: "t-other", title: "Fix the nav", status: "idle" });
    seedDelivery(h.tasks, "t-other", {
      mergeAuthorization: standingApproval({
        id: "approval-other",
        guidance: { latest: 1, declared: 0, at: 1 },
      }),
    });
    const other = h.tasks.get("t-other")?.delivery?.mergeAuthorization;
    const approval = (tasks: TaskService = h.tasks) => {
      const auth = tasks.get(h.taskId)?.delivery?.mergeAuthorization;
      if (!auth) throw new Error("no approval on the task");
      return auth;
    };
    const holding = (tasks: TaskService = h.tasks) => outstandingGuidance(approval(tasks));
    const declare = (mark: number) =>
      declareMergeGuidance(
        h.tasks,
        h.taskId,
        { mark, impact: "none", evidence: "Read it." },
        Date.now(),
      );
    const setAside = async (from: number) => {
      for (let hour = from; hour < from + 6; hour += 1)
        await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + hour * 3_600_000);
    };

    // The GM's wakes go to its own lane, as the app's GM takes them.
    h.supervisor.setGmHooks({
      notifyOp: (wake, origin, ref) => {
        h.inbox.enqueueWake(GM_RECIPIENT, wake, origin, ref);
      },
      notifyPersonChoice: vi.fn(),
      retryConverse: vi.fn(),
    });
    const setAsideWakes = (inbox: InboxStore = h.inbox) =>
      inbox
        .allFor(GM_RECIPIENT)
        .filter((row) => row.facts?.kind === "guidance-set-aside")
        .map(renderWake);

    h.helper.steer.mockRejectedValue(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Keep it narrow");
    await vi.waitFor(() =>
      expect(steers(h, h.taskId)).toEqual(["recorded-retrying", "recorded-retrying"]),
    );
    const [first, second] = h.inbox.allFor(h.taskId).map((row) => row.id);

    // A stop just after the GM's wake is written sets nothing aside, holds nothing extra
    // and leaves no wake.
    const enqueueWake = h.inbox.enqueueWake.bind(h.inbox);
    vi.spyOn(h.inbox, "enqueueWake").mockImplementationOnce((...args) => {
      enqueueWake(...args);
      throw new Error("The app stopped.");
    });
    await expect(setAside(1)).rejects.toThrow("The app stopped.");
    expect(h.inbox.allFor(h.taskId).every((row) => row.escalatedAt === null)).toBe(true);
    expect(approval().guidance?.stranded).toBeUndefined();
    expect(setAsideWakes()).toEqual([]);
    await setAside(7);
    expect(h.inbox.allFor(h.taskId).every((row) => row.escalatedAt !== null)).toBe(true);
    expect(approval()).toMatchObject({
      status: "standing",
      guidance: {
        latest: 2,
        declared: 0,
        scope: "approval-1",
        stranded: [
          { row: first, mark: 1 },
          { row: second, mark: 2 },
        ],
      },
    });
    expect(holding()).toBe(2);
    expect(keptApprovalLine(approval())).not.toContain("until you declare its impact");
    expect(coveredNextStep(approval(), "checks")).toContain("mark 2 never reached you");
    expect(declare(1).read).toBe(false);

    h.helper.steer.mockReset();
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "And keep the label");
    await tick();
    const third = h.helper.steer.mock.calls[0];
    expect(String(third?.[0])).toContain(`${GUIDANCE_MARK_WORDS} 3 `);
    h.helper.emit({
      type: "input_read",
      textSha256: sha256(String(third?.[0])),
      entry: "id:u3",
      order: String(third?.[2]),
    });
    expect(keptApprovalLine(approval())).toContain("through mark 3 holds the merge");
    expect(declare(3).read).toBe(true);
    expect(approval().guidance).toMatchObject({ latest: 3, declared: 3 });
    expect(holding()).toBe(2);

    // After a restart the hold stands and the GM's lane still tells it what recovers it.
    const restarted = new TaskService({ db: h.db, strict: true });
    expect(approval(restarted).guidance?.stranded).toHaveLength(2);
    expect(holding(restarted)).toBe(2);
    const wakes = setAsideWakes(new InboxStore(h.db));
    expect(wakes).toHaveLength(2);
    expect(wakes[0]).toContain("Like this");
    expect(wakes[1]).toContain("Keep it narrow");
    for (const wake of wakes)
      expect(wake).toContain(
        "your next steer_helper message to this task puts back on its lane, ahead of your message, those its computer can take by the time it goes",
      );
    expect(h.tasks.get("t-other")?.delivery?.mergeAuthorization).toEqual(other);

    // A newer line still waiting out its retry keeps its lower mark first.
    h.helper.steer.mockRejectedValueOnce(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Use the short name");
    await vi.waitFor(() => expect(steers(h, h.taskId).at(-1)).toBe("recorded-retrying"));
    const waiting = h.inbox.allFor(h.taskId).at(-1);
    expect(guidanceMarkOf(waiting?.facts)).toBe(4);

    // A stop while the GM's message puts the rows back leaves them set aside and held.
    const putBack = h.inbox.putBack.bind(h.inbox);
    vi.spyOn(h.inbox, "putBack")
      .mockImplementationOnce(putBack)
      .mockImplementationOnce(() => {
        throw new Error("The app stopped.");
      });
    await expect(
      h.supervisor.steer.steerHelper(h.taskId, "How is it going?", "gm"),
    ).rejects.toThrow("The app stopped.");
    expect(h.inbox.allFor(h.taskId).map((row) => row.escalatedAt !== null)).toEqual([
      true,
      true,
      false,
    ]);
    expect(approval().guidance).toMatchObject({ latest: 4, stranded: [{}, {}] });

    const steered = h.helper.steer.mock.calls.length;
    await h.supervisor.steer.steerHelper(h.taskId, "How is it going?", "gm");
    await tick();
    const lane = h.inbox.allFor(h.taskId);
    expect(lane.map((row) => [row.id, row.escalatedAt, guidanceMarkOf(row.facts)])).toEqual([
      [first, null, 5],
      [second, null, 6],
      [waiting?.id, null, 4],
      [expect.any(Number), null, undefined],
    ]);
    // Mark 4 is unread, so neither the put-back rows nor the GM's message behind them go.
    expect(h.helper.steer.mock.calls.length).toBe(steered);
    expect(approval().guidance?.stranded).toBeUndefined();
    expect(holding()).toBe(6);
    // With mark 5 also waiting, the lowest unread mark still holds: mark 4, recorded after it.
    if (first === undefined) throw new Error("no first row on the lane");
    h.inbox.markDelivered([first]);
    h.inbox.release([first]);
    expect(h.supervisor.facts.deliverableRows(h.taskId, Date.now())).toEqual([]);

    await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 20 * 3_600_000);
    expect(h.helper.steer.mock.calls.length).toBe(steered + 1);
    const resent = String(h.helper.steer.mock.lastCall?.[0]);
    // Marks 4, 5 and 6, each line before its mark, then the GM's message.
    const places = [
      "Use the short name",
      `${GUIDANCE_MARK_WORDS} 4 `,
      "Like this",
      `${GUIDANCE_MARK_WORDS} 5 `,
      "Keep it narrow",
      `${GUIDANCE_MARK_WORDS} 6 `,
      "How is it going?",
    ].map((words) => resent.indexOf(words));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
    expect(declare(5).read).toBe(true);
    expect(holding()).toBe(6);
    expect(declare(6).read).toBe(true);
    expect(holding()).toBeUndefined();
  });

  it("sends the GM's message behind the guidance it puts back on the lane", async () => {
    const h = await running();
    seedDelivery(h.tasks, h.taskId, { mergeAuthorization: standingApproval() });
    h.helper.steer.mockRejectedValue(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await vi.waitFor(() => expect(steers(h, h.taskId)).toEqual(["recorded-retrying"]));
    for (let hour = 1; hour < 7; hour += 1)
      await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + hour * 3_600_000);
    expect(h.inbox.allFor(h.taskId).every((row) => row.escalatedAt !== null)).toBe(true);

    h.helper.steer.mockReset();
    await h.supervisor.steer.steerHelper(h.taskId, "How is it going?", "gm");
    await tick();
    expect(h.helper.steer).toHaveBeenCalledTimes(1);
    const sent = String(h.helper.steer.mock.lastCall?.[0]);
    expect(sent).toContain(`${GUIDANCE_MARK_WORDS} 2 `);
    expect(sent.indexOf("Like this")).toBeGreaterThanOrEqual(0);
    expect(sent.indexOf("Like this")).toBeLessThan(sent.indexOf("How is it going?"));
  });

  // The computer that runs the work answers a steer undelivered when no turn runs there yet, and
  // its words go back only at the turn's end here. The later line's mark waits for them, so the
  // helper never reads mark 2 while mark 1 is still to come.
  it("keeps a newer mark behind one a computer that runs work answered undelivered, until the turn's end sends both", async () => {
    const h = await running();
    seedDelivery(h.tasks, h.taskId, { mergeAuthorization: standingApproval() });
    const answers = [false, true];
    const steered: string[] = [];
    const link: PlacedSessionLink = {
      task: h.taskId,
      backend: "claude",
      recordDir: "/tmp/placed-record",
      callbacks: undefined,
      order: async (channel, args) => {
        if (channel !== "gm:session:steer") throw new Error(`no ${channel} here`);
        steered.push(String((args as [{ text: string }])[0].text));
        return { delivered: answers.shift() ?? true } as never;
      },
      inReach: () => true,
      takesIdleLetGo: () => false,
      takesFirstSteer: () => false,
      takesBackgroundCommands: () => false,
      copy: async () => {},
      interrupted: () => "",
      unheard: () => "",
      released: () => {},
    };
    const placed = new PlacedSession(link, CLAUDE_CONTROL_PROFILE, {
      sessionId: "0f3a2c1e-5b6d-4e7f-8a9b-0c1d2e3f4a5b",
      backend: "claude",
      controlProfile: CLAUDE_CONTROL_PROFILE,
      streaming: false,
    });
    h.helper.steer.mockImplementation((text, images, order) => placed.steer(text, images, order));
    h.helper.takeUndeliveredSteers = () => placed.takeUndeliveredSteers();

    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Merge it");
    await tick();
    expect(steers(h, h.taskId)).toEqual(["mid-turn", "recorded-retrying"]);
    await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 3_600_000);
    expect(steered).toHaveLength(1);
    expect(steered[0]).toContain(`${GUIDANCE_MARK_WORDS} 1 `);
    expect(
      outstandingGuidance(h.tasks.get(h.taskId)?.delivery?.mergeAuthorization ?? never()),
    ).toBe(2);

    const handed = h.helper.promptCalls.length;
    h.helper.finishPrompt();
    await vi.waitFor(() => expect(h.helper.promptCalls).toHaveLength(handed + 1));
    const next = String(h.helper.promptCalls.at(-1));
    const places = [
      "Like this",
      `${GUIDANCE_MARK_WORDS} 1 `,
      "Merge it",
      `${GUIDANCE_MARK_WORDS} 2 `,
    ].map((words) => next.indexOf(words));
    expect(places.every((place) => place >= 0)).toBe(true);
    expect(places).toEqual([...places].sort((a, b) => a - b));
  });

  // A read can name a steer from the turn before after its rows went back and rode a new steer
  // beside another line. It counts for the hand-off it names alone: the new steer, which the
  // session never took, goes back whole at the turn's end, the other line with it.
  it("hands back a retried steer at the turn's end when a late read names only the earlier hand-off of its row", async () => {
    const h = await running();
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Line A.");
    await tick();
    const [earlier, , earlierOrder] = h.helper.steer.mock.calls[0] ?? [];
    // A provider failure ends the turn: Line A goes back on the lane, waiting out its retry.
    h.helper.emit({
      type: "turn_failed",
      taskId: h.taskId,
      error: "Error Code null: Internal error during token generation",
    });
    h.helper.emit({ type: "turn_end", taskId: h.taskId });
    h.helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Line C.");
    await vi.waitFor(() => expect(String(h.helper.promptCalls.at(-1))).toContain("Line C."));
    expect(String(h.helper.promptCalls.at(-1))).not.toContain("Line A.");
    h.helper.steer.mockRejectedValueOnce(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Line B.", {
      images: [{ mimeType: "image/png" as const, data: PIXEL, name: "line-b.png" }],
    });
    await vi.waitFor(() => expect(steers(h, h.taskId).at(-1)).toBe("recorded-retrying"));

    await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + 20 * 3_600_000);
    const retried = String(h.helper.steer.mock.lastCall?.[0]);
    expect(h.helper.steer.mock.lastCall?.[1]).toHaveLength(1);
    expect(retried).toContain("Line A.");
    expect(retried).toContain("Line B.");
    h.helper.emit({
      type: "input_read",
      textSha256: sha256(String(earlier)),
      entry: "id:u4",
      order: String(earlierOrder),
    });
    let left = [retried];
    h.helper.takeUndeliveredSteers = () => {
      const taken = left;
      left = [];
      return taken;
    };

    const handed = h.helper.promptCalls.length;
    h.helper.finishPrompt();
    await vi.waitFor(() => expect(h.helper.promptCalls).toHaveLength(handed + 1));
    expect(String(h.helper.promptCalls.at(-1))).toContain("Line B.");
    expect(h.helper.promptImageCalls.at(-1)).toEqual([
      expect.objectContaining({ mimeType: "image/png", data: PIXEL }),
    ]);
  });

  // An approval saved without the marks before it, as one from an older version is, numbers from 1
  // again: a row the lane still held from the approval before carries that approval's scope, and
  // setting it aside holds nothing of the new one's.
  it("holds a kept merge only on set-aside rows numbered under its own approval", async () => {
    const h = await running();
    seedDelivery(h.tasks, h.taskId, { mergeAuthorization: standingApproval() });
    h.helper.steer.mockRejectedValue(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Like this");
    await vi.waitFor(() => expect(steers(h, h.taskId)).toEqual(["recorded-retrying"]));
    seedDelivery(h.tasks, h.taskId, {
      mergeAuthorization: standingApproval({ id: "approval-2" }),
    });
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Keep it narrow");
    await vi.waitFor(() =>
      expect(steers(h, h.taskId)).toEqual(["recorded-retrying", "recorded-retrying"]),
    );
    const [older, newer] = h.inbox.allFor(h.taskId);
    expect([guidanceMarkOf(older?.facts), guidanceMarkOf(newer?.facts)]).toEqual([1, 1]);

    for (let hour = 1; hour <= 6; hour += 1)
      await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + hour * 3_600_000);
    expect(h.inbox.allFor(h.taskId).every((row) => row.escalatedAt !== null)).toBe(true);
    expect(h.tasks.get(h.taskId)?.delivery?.mergeAuthorization?.guidance).toMatchObject({
      scope: "approval-2",
      stranded: [{ row: newer?.id, mark: 1 }],
    });
  });

  // A line with a file that never reaches
  // its helper is quoted on the task's record, and to the GM once set aside, with the
  // person's words and that a file rode them, never the file's start or where its full copy is.
  it("quotes a line with a file outside its lane without the file's text or path", async () => {
    const h = await running();
    initOverflowDir(scratchDir("heygm-studio-steer-undelivered-"));
    h.helper.steer.mockRejectedValue(new Error("The turn did not take the steer."));
    const notes = "# Settings, Look and sound\n\n- The Theme row sits under Layout.\n";
    await h.supervisor.steer.steerFromHelperTab(h.taskId, "Keep the toggle reachable", {
      files: [{ name: "notes.md", text: notes }],
    });
    await vi.waitFor(() => expect(steers(h, h.taskId)).toEqual(["recorded-retrying"]));
    const rows = h.inbox.allFor(h.taskId);
    expect(renderWake(rows[0] ?? "")).toContain("The Theme row sits under Layout.");

    h.supervisor.watch.recordUndeliveredGuidance(
      h.taskId,
      "Theme toggle",
      "the task closed first",
      rows,
    );
    const note = h.tasks.timeline(h.taskId).find((event) => event.text.includes("never delivered"));
    expect(note?.text).toContain("Keep the toggle reachable");
    expect(note?.text).toContain("the task closed first");
    expect(note?.text).not.toContain("The Theme row sits under Layout.");
    expect(note?.text).not.toContain("full text:");
    expect(note?.text).toContain(FILES_LEFT_OUT);

    // Its retries spent, the line is set aside: the GM hears it without the file either,
    // and the file stays on the line's own row.
    for (let hour = 1; hour <= 4; hour += 1)
      await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + hour * 3_600_000);
    const setAside = h.ops.find((line) => line.includes("Keep the toggle reachable"));
    expect(setAside).toBeDefined();
    expect(setAside).toContain(FILES_LEFT_OUT);
    expect(setAside).not.toContain("The Theme row sits under Layout.");
    expect(setAside).not.toContain("full text:");
    expect(renderWake(h.inbox.allFor(h.taskId)[0] ?? "")).toContain(
      "The Theme row sits under Layout.",
    );
  });

  // A file given in the Helper tab's box or a card reply
  // reaches a helper on a computer that runs work whole, through that computer's own receiving
  // door (`PlacedTasks.sourceFile`, here in a scratch folder), before the helper reads it.
  describe("a person's text file for a task on a work computer", () => {
    const notes = "# Settings, Look and sound\n\n- The Theme row sits under Layout.\n";
    const file = handoverFileName("notes.md", createHash("sha256").update(notes).digest("hex"));

    async function placed() {
      const receiver = new PlacedTasks(scratchDir("heygm-studio-steer-receiver-"));
      let takesHandover = false;
      let hold: Promise<void> | undefined;
      let broken = false;
      const devices = {
        ask: async (_machine: string, _channel: string, args: unknown[]) => {
          await hold;
          if (broken) throw new Error("The work computer went out of reach.");
          return receiver.sourceFile(args[0] as Parameters<PlacedTasks["sourceFile"]>[0]);
        },
      } as unknown as WorkDevices;
      const h = await running({
        sourceFile: (
          machine: string,
          taskId: string,
          name: string,
          path: string,
          into?: "handover",
        ) => sendSourceFile(devices, machine, taskId, name, path, into),
        takesHandover: () => takesHandover,
      });
      h.tasks.placement.setDevice(h.taskId, MINI);
      initOverflowDir(scratchDir("heygm-studio-steer-files-"));
      const there = join(receiver.folders(h.taskId).temp, HANDOVER_IN_DIR_NAME, file);
      let release = () => {};
      return {
        ...h,
        there,
        takes: () => {
          takesHandover = true;
        },
        holdOnce: () => {
          hold = new Promise<void>((resolve) => {
            release = () => {
              hold = undefined;
              resolve();
            };
          });
        },
        release: () => release(),
        breakLink: () => {
          broken = true;
        },
      };
    }

    it("sends a Helper tab line only once its file has arrived there, and keeps the line when it cannot", async () => {
      const h = await placed();
      const line = { files: [{ name: "notes.md", text: notes }] };
      const update =
        "Update HeyGM on the work computer before it can receive this message’s attachments.";
      expect(await h.supervisor.steer.steerFromHelperTab(h.taskId, "", line)).toEqual({
        ok: false,
        text: update,
      });

      h.takes();
      h.breakLink();
      expect(await h.supervisor.steer.steerFromHelperTab(h.taskId, "", line)).toEqual({
        ok: false,
        text: "The work computer went out of reach.",
      });
      expect(steers(h, h.taskId)).toEqual([]);
      expect(h.helper.steer).not.toHaveBeenCalled();
    });

    it("delivers the Helper tab line after its whole file is on the work computer", async () => {
      const h = await placed();
      h.takes();
      h.holdOnce();
      const sent = h.supervisor.steer.steerFromHelperTab(h.taskId, "", {
        files: [{ name: "notes.md", text: notes }],
      });
      await tick();
      expect(steers(h, h.taskId)).toEqual([]);
      expect(h.helper.steer).not.toHaveBeenCalled();

      h.release();
      expect(await sent).toEqual({ ok: true });
      expect(readFileSync(h.there, "utf8")).toBe(notes);
      await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(1));
      expect(String(h.helper.steer.mock.calls[0]?.[0])).toContain(`full text: ${h.there}]`);
    });

    it("keeps a card reply on the lane while its file crosses, and refuses one the computer cannot take before it is accepted", async () => {
      const h = await placed();
      const cardId = h.supervisor.cards.emitHelperCard(
        h.taskId,
        {
          id: "theme-row",
          title: "Where should the Theme row go?",
          body: "<p>The Theme row can sit under Layout or under Colors.</p>",
          actions: [],
        },
        "Count presses",
        "Scripted model",
        undefined,
        false,
      );
      const personLines = () =>
        h.supervisor.cards.messages(cardId).filter((message) => message.who === "person");
      const files = [{ name: "notes.md", text: notes }];
      expect(() =>
        h.supervisor.cardActions.replyToCard(
          cardId,
          "Like this",
          undefined,
          undefined,
          undefined,
          files,
        ),
      ).toThrow("Update HeyGM on the work computer");
      // Got it with the same files is refused before it closes the note, which stays up.
      expect(() => h.supervisor.pressNote(cardId, undefined, { answers: [], files })).toThrow(
        "Update HeyGM on the work computer",
      );
      expect(h.supervisor.cards.shown(cardId)?.id).toBe(cardId);
      expect(personLines()).toEqual([]);

      h.takes();
      h.holdOnce();
      h.supervisor.cardActions.replyToCard(
        cardId,
        "Like this",
        undefined,
        undefined,
        undefined,
        files,
      );
      await tick();
      expect(personLines()).toHaveLength(1);
      expect(steers(h, h.taskId)).toEqual(["recorded-held"]);
      expect(h.supervisor.steer.handingOver(h.taskId)).toBe(true);
      expect(h.helper.steer).not.toHaveBeenCalled();
      // A later line waits behind the reply: steered into the turn first, its newer guidance mark
      // could be declared before the reply's was read.
      expect(await h.supervisor.steer.steerFromHelperTab(h.taskId, "Merge it")).toEqual({
        ok: true,
      });
      expect(steers(h, h.taskId)).toEqual(["recorded-held", "recorded-held"]);
      expect(h.helper.steer).not.toHaveBeenCalled();

      h.release();
      await vi.waitFor(() => expect(h.supervisor.steer.handingOver(h.taskId)).toBe(false));
      expect(readFileSync(h.there, "utf8")).toBe(notes);
      await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(1));
      const told = String(h.helper.steer.mock.calls[0]?.[0]);
      // The reply's own row carries its files, after its words and before the later line.
      expect(told.indexOf("Like this")).toBeGreaterThanOrEqual(0);
      expect(told.indexOf("Like this")).toBeLessThan(told.indexOf(`full text: ${h.there}]`));
      expect(told.indexOf(`full text: ${h.there}]`)).toBeLessThan(told.indexOf("Merge it"));
      expect(told).not.toContain("did not arrive");
    });

    it("quotes a reply whose file never crossed as not having reached the helper's computer, outside its lane", async () => {
      const h = await placed();
      const cardId = h.supervisor.cards.emitHelperCard(
        h.taskId,
        {
          id: "theme-lost",
          title: "Where should the Theme row go?",
          body: "<p>Say.</p>",
          actions: [],
        },
        "Count presses",
        "Scripted model",
        undefined,
        false,
      );
      h.helper.steer.mockRejectedValue(new Error("The turn did not take the steer."));
      h.takes();
      h.breakLink();
      h.supervisor.cardActions.replyToCard(
        cardId,
        "Under Layout",
        undefined,
        undefined,
        undefined,
        [{ name: "notes.md", text: notes }],
      );
      await vi.waitFor(() => expect(h.supervisor.steer.handingOver(h.taskId)).toBe(false));
      const rows = h.inbox.allFor(h.taskId);
      expect(renderWake(rows[0] ?? "")).toContain(PERSON_FILES_MISSING);

      h.supervisor.watch.recordUndeliveredGuidance(
        h.taskId,
        "Theme toggle",
        "the task closed first",
        rows,
      );
      const note = h.tasks
        .timeline(h.taskId)
        .find((event) => event.text.includes("never delivered"));
      // The close's note and, its retries spent, the GM's notice say the files did not
      // reach the helper's computer, never the helper's own instruction or a copy it has.
      for (let hour = 1; hour <= 4; hour += 1)
        await h.supervisor.watch.sweepTaskLane(h.taskId, Date.now() + hour * 3_600_000);
      const setAside = h.ops.find((line) => line.includes("Under Layout"));
      for (const quoted of [note?.text, setAside]) {
        expect(quoted).toContain("Under Layout");
        expect(quoted).toContain(FILES_NOT_ARRIVED);
        expect(quoted).not.toContain(PERSON_FILES_MISSING);
        expect(quoted).not.toContain(FILES_LEFT_OUT);
      }
    });

    it("puts a reply's arrived files only in its files, never in words that match their notice", async () => {
      const h = await placed();
      const cardId = h.supervisor.cards.emitHelperCard(
        h.taskId,
        { id: "theme-notice", title: "Did the notes arrive?", body: "<p>Say.</p>", actions: [] },
        "Count presses",
        "Scripted model",
        undefined,
        false,
      );
      const notice =
        "The user sent text files with this message, but they did not arrive on this computer. If you need them, say so in your report.";
      h.takes();
      h.supervisor.cardActions.replyToCard(cardId, notice, undefined, undefined, undefined, [
        { name: "notes.md", text: notes },
      ]);
      await vi.waitFor(() => expect(h.helper.steer).toHaveBeenCalledTimes(1));
      const told = String(h.helper.steer.mock.calls[0]?.[0]);
      expect(told.split(notice)).toHaveLength(2);
      expect(told.indexOf(notice)).toBeLessThan(told.indexOf(`full text: ${h.there}]`));
    });
  });
});

function never(): never {
  throw new Error("no approval on the task");
}

function sha256(text: string): string {
  return createHash("sha256").update(text).digest("hex");
}
