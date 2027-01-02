import { readFileSync } from "node:fs";
import { type CardNote, MARKED_PICTURES_LINE } from "@shared/cardNotes";
import type { TurnImage } from "@shared/cards";
import { SERVED_WORDS_MARK } from "@shared/servedFrame";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { initOverflowDir } from "../overflow";
import type { InboxRow } from "../storage/inboxStore";
import { TaskEventStore } from "../storage/taskEventStore";
import { renderWake, replyWordsSpan, type WakeFacts } from "./wakes";

/**
 * Intent: the approved detector includes genuine person text from either
 * author route. Drive the real Helper-tab producer, keeping its original
 * input before delivery normalization, while its existing delivery continues.
 * The disposable helper receives ordinary guidance; it does not classify it.
 */
fakeStudioTimersEachTest();

describe("person input from the Helper tab", () => {
  it("retains original input on the accepted row before the author receives its existing guidance", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Review the proposed scope",
      intent: intentOf("Review the proposed scope"),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    const accepted: InboxRow[] = [];
    h.inbox.onEnqueue((row) => {
      if (row.recipient !== taskId || row.facts?.kind !== "helper-tab-line") return;
      expect(helper.steer).not.toHaveBeenCalled();
      accepted.push(row);
    });
    const original = "  For the next 3 reviews, keep the proposed scope unchanged.\n";
    expect(await h.supervisor.steer.steerFromHelperTab(taskId, original)).toEqual({ ok: true });
    expect(accepted).toHaveLength(1);
    expect(accepted[0]?.facts).toEqual({
      kind: "helper-tab-line",
      words: original.trim(),
      personText: original,
    });
    expect(helper.steer).toHaveBeenCalledWith(
      renderWake({ facts: { kind: "helper-tab-line", words: original.trim() } }),
      undefined,
      expect.stringMatching(/^rows:\d+:/),
    );
    const event = h.tasks.timeline(taskId).findLast((row) => row.kind === "steered");
    expect(event).toBeDefined();
    if (!event) throw new Error("The accepted steer has no task event.");
    const source = new TaskEventStore(h.db);
    expect(source.personText(taskId, event.id)).toBe(original);
    expect(source.get(event.id)).not.toHaveProperty("personText");
    expect(source.get(event.id)?.data).not.toHaveProperty("personText");
    // The permanent source belongs to the task record, not a live delivery row.
    h.inbox.ack(accepted.map((row) => row.id));
    expect(source.personText(taskId, event.id)).toBe(original);
    expect(source.personText("another-task", event.id)).toBeUndefined();
    await h.supervisor.sessions.interruptHelper(taskId, "cancel");
    await tick();
  });

  it("records no input when the Helper tab refuses the send", async () => {
    const h = setup(fakeHelper());
    const accepted = vi.fn();
    h.inbox.onEnqueue(accepted);
    expect(
      await h.supervisor.steer.steerFromHelperTab("missing-task", "A correction"),
    ).toMatchObject({
      ok: false,
    });
    expect(await h.supervisor.steer.steerFromHelperTab("missing-task", "   ")).toMatchObject({
      ok: false,
    });
    expect(accepted).not.toHaveBeenCalled();
  });

  /**
   * Intent: the accepted Point at plan - with no card beside a running page, notes on it leave
   * from the helper's message box, with the pictures their marks are drawn on.
   */
  it("carries notes on the task's running page with their marked picture, with or without words", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Build the sign-up page",
      intent: intentOf("Build the sign-up page"),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    const note: CardNote = {
      start: 0,
      key: "page",
      kind: "page",
      excerpt: "Sign up",
      comment: "This should say what happens next",
      line: 1,
      place: { width: 1280, height: 800, box: { x: 40, y: 132, width: 47, height: 18 } },
      page: {
        url: "http://localhost:5173/sign-up",
        title: "Sign up",
        under: { role: "text", name: "Name" },
      },
    };
    // The one-pixel PNG a marked picture stands in as: the host reads its bytes, never its drawing.
    const picture: TurnImage = {
      mimeType: "image/png",
      data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==",
      name: "marked-1.png",
    };
    const pointed = `- page "Sign up" (http://localhost:5173/sign-up), mark 1, box 40,132 47×18 in the 1280×800 picture, on text "Name", the user wrote: ${JSON.stringify(note.comment)}`;

    // Notes alone are a line: the box needs no words beside them.
    expect(
      await h.supervisor.steer.steerFromHelperTab(taskId, "", {
        notes: [note],
        images: [picture],
      }),
    ).toEqual({ ok: true });
    const bare: WakeFacts = { kind: "helper-tab-line", words: "", notes: [note] };
    const alone = renderWake({ facts: bare });
    const said = replyWordsSpan({ facts: bare });
    expect(said && alone.slice(said.from, said.to).split("\n")).toEqual([
      "Pointed at:",
      pointed,
      MARKED_PICTURES_LINE,
    ]);
    expect(alone.slice(said?.to)).toBe(SERVED_WORDS_MARK);
    expect(helper.steer).toHaveBeenLastCalledWith(
      alone,
      [expect.objectContaining({ mimeType: "image/png", data: picture.data })],
      expect.stringMatching(/^rows:\d+:/),
    );

    await h.supervisor.steer.steerFromHelperTab(taskId, " Fix the label too ", { notes: [note] });
    const facts: WakeFacts = {
      kind: "helper-tab-line",
      words: "Fix the label too",
      notes: [note],
    };
    const worded = renderWake({ facts });
    expect(helper.steer).toHaveBeenLastCalledWith(
      worded,
      undefined,
      expect.stringMatching(/^rows:\d+:/),
    );
    // What the record shows as the person's line is the words and the notes, never the lead.
    const span = replyWordsSpan({ facts });
    expect(span && worded.slice(span.from, span.to).split("\n")).toEqual([
      "Fix the label too",
      "Pointed at:",
      pointed,
      MARKED_PICTURES_LINE,
    ]);
    await h.supervisor.sessions.interruptHelper(taskId, "cancel");
    await tick();
  });
  /**
   * Intent: An approved plan, part 2 - the Helper tab's box sends a line of pictures or
   * files with no words, the files as a reply under a card carries them.
   */
  it("takes a line of pictures alone, and one of text files alone that the helper reads whole", async () => {
    const helper = fakeHelper();
    const h = setup(helper);
    const { taskId } = await h.supervisor.intake.commission({
      title: "Add a Theme toggle to Settings",
      intent: intentOf("Add a Theme toggle to Settings"),
    });
    await vi.waitFor(() => expect(helper.promptCalls).toHaveLength(1));
    // Where a sent file's whole text is kept for its reader.
    initOverflowDir(scratchDir("heygm-helper-tab-files-"));
    const accepted: InboxRow[] = [];
    h.inbox.onEnqueue((row) => {
      if (row.recipient === taskId) accepted.push(row);
    });
    // A real PNG of one red pixel.
    const picture: TurnImage = {
      mimeType: "image/png",
      data: "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==",
      name: "settings-dark.png",
    };

    expect(await h.supervisor.steer.steerFromHelperTab(taskId, "", { images: [picture] })).toEqual({
      ok: true,
    });
    // The line keeps its picture's copy around the person's empty words.
    expect(accepted.at(-1)?.facts).toMatchObject({
      kind: "attachments-kept",
      guidance: { kind: "helper-tab-line", words: "", personText: "" },
    });
    expect(helper.steer).toHaveBeenLastCalledWith(
      renderWake({ facts: { kind: "helper-tab-line", words: "" } }),
      [expect.objectContaining({ mimeType: "image/png", data: picture.data })],
      expect.stringMatching(/^rows:\d+:/),
    );
    const steered = h.tasks.timeline(taskId).findLast((event) => event.kind === "steered");
    expect(steered?.data?.pictures).toHaveLength(1);

    const notes = "# Settings, Look and sound\n\n- The Theme row sits under Layout.\n";
    expect(
      await h.supervisor.steer.steerFromHelperTab(taskId, "", {
        files: [{ name: "notes.md", text: notes }],
      }),
    ).toEqual({ ok: true });
    const fileOnly = accepted.at(-1)?.facts as { words?: string; files?: string } | undefined;
    expect(fileOnly?.words).toBe("");
    const files = fileOnly?.files ?? "";
    expect(files.startsWith(`[attached file: notes.md]\n${notes.trimEnd()}\n`)).toBe(true);
    const kept = /full text: (.+)\]$/.exec(files)?.[1];
    expect(kept && readFileSync(kept, "utf8")).toBe(notes);
    expect(helper.steer).toHaveBeenLastCalledWith(
      expect.stringContaining(files),
      undefined,
      expect.stringMatching(/^rows:\d+:/),
    );

    // A file beside typed words: the words the record and overrides cite as the person's hold
    // only what was typed, never the file's text.
    expect(
      await h.supervisor.steer.steerFromHelperTab(taskId, "Match this", {
        files: [{ name: "notes.md", text: notes }],
      }),
    ).toEqual({ ok: true });
    const facts = accepted.at(-1)?.facts;
    const line = facts ? { facts } : "";
    const span = replyWordsSpan(line);
    expect(span && renderWake(line).slice(span.from, span.to)).toBe("Match this");
    expect(renderWake(line)).toContain("[attached file: notes.md]");
    await h.supervisor.sessions.interruptHelper(taskId, "cancel");
    await tick();
  });
});
