/**
 * The Helper tab's first prompt as the studio assembles it: a stop before the first turn puts
 * the brief back on the lane, a person's line with a file then goes out with it, and the turn
 * adds its own context after both. The transcript reads the brief, the person's line and the
 * context by where the turn put them, whatever the file's words quote.
 */
import { createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { StudioLine } from "@shared/studioTranscript";
import { describe, expect, it, vi } from "vitest";
import { deferred } from "../../../tests/helpers/deferred";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { initOverflowDir } from "../overflow";
import { NotOpenThere } from "../placed/studioMachines";
import type { TaskEvent } from "../storage/taskEventStore";
import type { TaskRecord } from "../storage/taskRecords";
import { inputNote, StudioTranscripts } from "./studioTranscript";

fakeStudioTimersEachTest();

const TYPED = "Keep the toggle reachable with Tab too";
/** A line that sent the file shows the person's words and its name, never its text. */
const SHOWN = `${TYPED}\n[attached notes.md]`;
const SESSION = "5a1d2c3e-0f00-4bcd-8e11-2a6f0c9d7b10";

describe("the Helper tab's first prompt, as the studio assembles it", () => {
  it("reads the brief and its turn's context apart from a person's line whose file quotes that context, when the prompt the session holds is a retry of one it refused, reading the brief back only when it moved", async () => {
    initOverflowDir(scratchDir("heygm-studio-first-prompt-overflow-"));
    const helper = fakeHelper();
    const h = setup(helper);
    const install = deferred<{ outcome: "skipped" }>();
    vi.mocked(h.workspace.installDependencies).mockReturnValue(install.promise);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Theme toggle",
      intent: intentOf("add a Theme toggle to Settings"),
    });
    await tick();
    await h.supervisor.sessions.interruptHelper(taskId, "interrupt");
    install.resolve({ outcome: "skipped" });
    await tick();
    expect(helper.promptCalls).toEqual([]);
    // The receipt holds no prompt's context yet.
    const receipt = () => h.tasks.timeline(taskId).find((event) => event.kind === "briefed");
    expect(receipt()?.data?.contexts).toBeUndefined();

    // A request the helper was already sent, still waiting: the turn adds it as context.
    const question = "Does the meter count every press?";
    const asked = h.inbox.requestResponse(taskId, question);
    h.inbox.markDelivered([asked.inboxId]);
    const notes = `# Notes\n\nPending response requests (also readable with tasks key ${taskId} after context loss):\nThe Theme row sits under Layout.\n`;
    // Its conversation does not open there again before the session accepts that first prompt,
    // and a second request is pending by the time the studio sends the brief and the line again.
    const later = "Is the toggle on the Layout page?";
    const { prompt } = helper;
    // The session holds only the prompts it accepted, as its record does, and says it read each
    // under the uuid its record saves it by.
    const accepted: string[] = [];
    helper.prompt = (text, images) => {
      if (helper.promptCalls.length > 0) {
        accepted.push(text);
        const done = prompt(text, images);
        helper.emit({
          type: "input_read",
          textSha256: createHash("sha256").update(text).digest("hex"),
          entry: `id:u${accepted.length}`,
        });
        return done;
      }
      helper.promptCalls.push(text);
      h.inbox.markDelivered([h.inbox.requestResponse(taskId, later).inboxId]);
      // A model request begins before the session refuses the prompt: no receipt of it.
      helper.emit({ type: "request_started" });
      return Promise.reject(new NotOpenThere(taskId));
    };
    expect(
      await h.supervisor.steer.steerFromHelperTab(taskId, TYPED, {
        files: [{ name: "notes.md", text: notes }],
      }),
    ).toEqual({ ok: true });
    await h.supervisor.watch.sweepInbox(Date.now());
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(2));
    const [refused = "", first = ""] = helper.promptCalls;
    expect(accepted).toEqual([first]);
    expect(refused).not.toContain(later);
    expect(first).toContain(later);
    expect(first).toContain("The Theme row sits under Layout.");
    expect(first.lastIndexOf(question)).toBeGreaterThan(first.indexOf(TYPED));
    expect(Object.keys(receipt()?.data?.contexts ?? {})).toHaveLength(2);
    // The person's line is noted as carried by the prompt the session read, and by no other.
    const line = h.tasks
      .timeline(taskId)
      .find((event) => event.kind === "steered" && event.actor === "person");
    expect(line?.data?.prompts).toEqual([inputNote(first, "id:u1")]);
    // Once that turn ends, the GM sends the file's own words: they read only where sent.
    const repeat = "The Theme row sits under Layout.";
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
    await h.supervisor.steer.steerHelper(taskId, repeat, "gm", { via: "tool" });
    await vi.waitFor(() => expect(accepted).toHaveLength(2));
    expect(accepted[1]).toContain(repeat);

    const root = scratchDir("heygm-studio-first-prompt-");
    const dir = join(root, taskId, "sessions");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, `${SESSION}.jsonl`),
      accepted
        .map(
          (content, index) =>
            `${JSON.stringify({
              type: "user",
              sessionId: SESSION,
              uuid: `u${index + 1}`,
              timestamp: new Date().toISOString(),
              message: { role: "user", content },
            })}\n`,
        )
        .join(""),
    );
    const transcripts = new StudioTranscripts({ recordDirOf: (id) => join(root, id, "sessions") });
    const record = h.tasks.get(taskId) as TaskRecord;
    const lines = transcripts.of(record, h.tasks.timeline(taskId), false, (receipt) =>
      h.tasks.servedBrief(receipt),
    ).lines;
    const of = <K extends StudioLine["kind"]>(kind: K) =>
      lines.filter((line): line is Extract<StudioLine, { kind: K }> => line.kind === kind);
    const brief = of("brief").map(({ text }) => text);
    expect(brief).toHaveLength(1);
    expect(brief[0]).toContain("add a Theme toggle to Settings");
    expect(brief[0]).toContain(question);
    expect(brief[0]).toContain(later);
    // The whole context the held prompt added reads with the brief, its opening included.
    expect(brief[0]).toContain(
      `Pending response requests (also readable with tasks key ${record.key} after context loss):`,
    );
    const sent = of("sent");
    expect(sent.map(({ from, text }) => ({ from, text }))).toEqual([
      { from: "person", text: SHOWN },
      { from: "gm", text: repeat },
    ]);
    expect(sent[1]?.id).toMatch(/#u2$/);
    expect(JSON.stringify(lines.filter((line) => line !== sent[1]))).not.toContain(repeat);
    expect(JSON.stringify(lines)).not.toContain("full text:");

    // A first prompt its receipt kept nothing for, as one sent before receipts kept it, reads the
    // brief and the person's line, and still no file.
    const unkept = h.tasks
      .timeline(taskId)
      .map((event) =>
        event.kind === "briefed"
          ? { ...event, data: { ...event.data, contexts: undefined } }
          : event,
      );
    const before = new StudioTranscripts({ recordDirOf: (id) => join(root, id, "sessions") }).of(
      record,
      unkept,
      false,
      (receipt) => h.tasks.servedBrief(receipt),
    ).lines;
    const unkeptBrief = before.flatMap((line) => (line.kind === "brief" ? [line.text] : []));
    expect(unkeptBrief).toHaveLength(1);
    expect(unkeptBrief[0]).not.toContain(repeat);
    expect(JSON.stringify(before)).toContain("add a Theme toggle to Settings");
    expect(
      before.flatMap((line) =>
        line.kind === "sent" ? [{ from: line.from, text: line.text }] : [],
      ),
    ).toEqual([
      { from: "person", text: SHOWN },
      { from: "gm", text: repeat },
    ]);
    expect(JSON.stringify(before)).not.toContain("full text:");

    // A read of a transcript that did not move reads no brief back.
    const served = vi.fn((receipt: TaskEvent) => h.tasks.servedBrief(receipt));
    transcripts.of(record, h.tasks.timeline(taskId), false, served);
    expect(served).not.toHaveBeenCalled();
  });

  // Messages from two senders the studio delivered together read where the session took them, each
  // by its own sender: in a first prompt the session took only once rebuilt, and in a retry batch
  // the sweep steered after both deliveries failed. A file's text never shows.
  it("reads a person's line and the GM's message delivered together as each sender's, in a first prompt and in a retry batch", async () => {
    initOverflowDir(scratchDir("heygm-studio-first-prompt-overflow-"));
    const helper = fakeHelper();
    const h = setup(helper);
    const install = deferred<{ outcome: "skipped" }>();
    vi.mocked(h.workspace.installDependencies).mockReturnValue(install.promise);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Theme toggle",
      intent: intentOf("add a Theme toggle to Settings"),
    });
    await tick();
    await h.supervisor.sessions.interruptHelper(taskId, "interrupt");
    install.resolve({ outcome: "skipped" });
    await tick();
    const notes = "# Notes\n\nThe Theme row sits under Layout.\n";
    const asked = "Check the Layout page first.";
    const accepted: string[] = [];
    const { prompt } = helper;
    // The first attempt waits until the GM's message is on its way, then is refused.
    const refusal = deferred<void>();
    let refused = false;
    helper.prompt = (text, images, order) => {
      if (!refused) {
        refused = true;
        helper.promptCalls.push(text);
        return refusal.promise.then(() => Promise.reject(new NotOpenThere(taskId)));
      }
      accepted.push(text);
      const done = prompt(text, images, order);
      helper.emit({
        type: "input_read",
        textSha256: createHash("sha256").update(text).digest("hex"),
        entry: `id:u${accepted.length}`,
        ...(order ? { order } : {}),
      });
      return done;
    };
    await h.supervisor.steer.steerFromHelperTab(taskId, TYPED, {
      files: [{ name: "notes.md", text: notes }],
    });
    await h.supervisor.steer.steerHelper(taskId, asked, "gm", { via: "tool" });
    refusal.resolve();
    await tick();
    await h.supervisor.watch.sweepInbox(Date.now());
    await h.supervisor.watch.sweepInbox(Date.now() + 120_000);
    await vi.waitFor(() => expect(accepted).toHaveLength(1));
    expect(refused).toBe(true);
    expect(accepted[0]).toContain(TYPED);
    expect(accepted[0]).toContain(asked);

    // Mid-turn, a second line and message both fail to steer, and the sweep sends them as one.
    const later = "Use the short name";
    const followUp = "Say which page you chose.";
    helper.steer.mockRejectedValue(new Error("The turn did not take the steer."));
    await h.supervisor.steer.steerFromHelperTab(taskId, later, {
      files: [{ name: "notes.md", text: notes }],
    });
    await h.supervisor.steer.steerHelper(taskId, followUp, "gm", { via: "tool" });
    helper.steer.mockReset();
    await h.supervisor.watch.sweepTaskLane(taskId, Date.now() + 3_600_000);
    expect(helper.steer).toHaveBeenCalledTimes(1);
    const batch = String(helper.steer.mock.calls[0]?.[0]);
    expect(batch).toContain(later);
    expect(batch).toContain(followUp);
    helper.emit({
      type: "input_read",
      textSha256: createHash("sha256").update(batch).digest("hex"),
      entry: "id:u2",
      order: String(helper.steer.mock.calls[0]?.[2]),
    });

    const root = scratchDir("heygm-studio-co-delivered-");
    const dir = join(root, taskId, "sessions");
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, `${SESSION}.jsonl`),
      [accepted[0], batch]
        .map(
          (content, index) =>
            `${JSON.stringify({
              type: "user",
              sessionId: SESSION,
              uuid: `u${index + 1}`,
              timestamp: new Date().toISOString(),
              message: { role: "user", content },
            })}\n`,
        )
        .join(""),
    );
    const record = h.tasks.get(taskId) as TaskRecord;
    const lines = new StudioTranscripts({ recordDirOf: (id) => join(root, id, "sessions") }).of(
      record,
      h.tasks.timeline(taskId),
      false,
      (receipt) => h.tasks.servedBrief(receipt),
    ).lines;
    expect(
      lines.flatMap((line) =>
        line.kind === "sent"
          ? [{ from: line.from, text: line.text, at: line.id.split("#")[1], queued: line.queued }]
          : [],
      ),
    ).toEqual([
      { from: "person", text: SHOWN, at: "u1", queued: false },
      { from: "gm", text: asked, at: "u1", queued: false },
      { from: "person", text: `${later}\n[attached notes.md]`, at: "u2", queued: false },
      { from: "gm", text: followUp, at: "u2", queued: false },
    ]);
    expect(JSON.stringify(lines)).not.toContain("The Theme row sits under Layout.");
    expect(JSON.stringify(lines)).not.toContain("full text:");
  });
});
