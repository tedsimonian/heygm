/**
 * An approved plan: the person asked that when a file is cut, the
 * copy the GM sees hints that "it needs to pass to a helper if full
 * read is needed". The GM reads a cut file on three paths - the main
 * message box, a reply on its own card and the files a choice on its own card
 * carries - and each gets the hint under the pointer. A helper, which can
 * open the file, gets none. On a helper's card the files go where the
 * choice goes: a choice the app carries out tells the GM. A builder
 * grounded on such a task reads the helper's copy in its brief. Each case
 * drives the real composer or a real StudioSupervisor through the studio harness.
 */
import type { Card } from "@shared/cards";
import { withAnythingElse } from "@shared/cards";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { initAttachmentsDir } from "../attachments";
import { prepareComposerTurn } from "../composerTurn";
import { CUT_FILE_GM_HINT, initOverflowDir } from "../overflow";
import { EMIT_CARD_TOOL } from "../pi/cardTool";
import { bindTool } from "../session/tools";
import { GM_RECIPIENT } from "../storage/inboxStore";
import type { HelperSpec } from "./studioSession";
import { renderWake } from "./wakes";

fakeStudioTimersEachTest();

/** A build log of about 4,700 characters, past the 2,000 a reader gets inline. */
const LOG = Array.from(
  { length: 60 },
  (_, i) =>
    `2026-11-29 12:${String(i).padStart(2, "0")}:07 vite: transformed module src/renderer/page${i}.tsx in ${40 + i} ms`,
).join("\n");

/** The pointer line and the hint after it, as one reader receives them. */
const POINTER_THEN_HINT = new RegExp(
  `\\[truncated \\d+ more characters; full text: \\S+\\.txt\\]\\n${CUT_FILE_GM_HINT.replace(/[[\].?]/g, "\\$&")}`,
);

function prepared() {
  initAttachmentsDir(scratchDir("cut-hint-attachments-"));
  initOverflowDir(scratchDir("cut-hint-overflow-"));
}

function gmCard(h: ReturnType<typeof setup>): string {
  const id = h.supervisor.cards.addGmCard({
    id: "gm-build",
    title: "Why did the build slow down",
    body: "<p>Paste the build log and I will look.</p>",
    actions: [
      { id: "look", label: "Look into it", default: true },
      { id: "skip", label: "Skip it" },
    ],
  });
  h.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
  return id;
}

type Action = { id: string; label: string; default?: boolean; effect?: unknown };

const LOOK_OR_SKIP: Action[] = [
  { id: "look", label: "Look into it", default: true },
  { id: "skip", label: "Skip it" },
];

async function helperCard(actions: Action[] = LOOK_OR_SKIP) {
  prepared();
  const helper = fakeHelper();
  const h = setup(helper);
  const { taskId } = await h.supervisor.intake.commission({
    title: "Speed up the build",
    intent: intentOf("speed up the build"),
  });
  await tick();
  const emitCard = bindTool(EMIT_CARD_TOOL, h.specs.at(-1) as HelperSpec);
  await emitCard.run({
    title: "Which module should I look at first",
    body: "<p>Paste the build log and I will pick.</p>",
    actions,
  });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await tick();
  const card = h.cardStore.listOpen().find((entry) => entry.taskId === taskId) as Card;
  return { ...h, helper, card };
}

/** An answer task's helper, and a builder grounded on that task once it closes. */
function answerAndBuilder() {
  prepared();
  const answerStudio = fakeHelper();
  const builderStudio = fakeHelper();
  const h = setup(answerStudio, {
    helpers: [builderStudio],
    classifier: {
      classify: async (input) =>
        input.title.startsWith("Why")
          ? ({ kind: "research", source: "classifier:test", version: "kc1" } as const)
          : ({ kind: "implement", source: "classifier:test", version: "kc1" } as const),
    },
  });
  return {
    ...h,
    answer: async () => {
      const { taskId } = await h.supervisor.intake.commission({
        title: "Why did the build slow down",
        intent: { ...intentOf("why is the build slow?"), constraints: [{ kind: "read-only" }] },
      });
      await tick();
      return taskId;
    },
    build: async (basis: string) => {
      await h.supervisor.intake.commission({
        title: "Speed up page41",
        intent: intentOf("fix it then"),
        shape: { basis: h.tasks.get(basis)?.key ?? basis },
      });
      await tick();
      return builderStudio.promptCalls[0] ?? "";
    },
  };
}

function lastHeard(helper: ReturnType<typeof fakeHelper>): string {
  return helper.steer.mock.calls.at(-1)?.[0] ?? helper.promptCalls.at(-1) ?? "";
}

describe("a cut file's hint goes to the GM only", () => {
  it("follows the pointer in a message from the main box", () => {
    prepared();
    const turn = prepareComposerTurn({
      text: "Why is the build slow?",
      files: [{ name: "build.log", text: LOG }],
    });
    expect(turn.text).toMatch(POINTER_THEN_HINT);
  });

  it("follows the pointer in a reply on a GM card", () => {
    prepared();
    const h = setup(fakeHelper());
    const id = gmCard(h);
    const converse = vi.fn();
    h.supervisor.setGmHooks({
      notifyOp: vi.fn(),
      retryConverse: vi.fn(),
      converseAboutCard: converse,
    });
    h.supervisor.cardActions.replyToCard(id, "Here it is", undefined, undefined, undefined, [
      { name: "build.log", text: LOG },
    ]);
    expect(converse).toHaveBeenCalledTimes(1);
    expect(converse.mock.calls[0]?.[1]).toMatch(POINTER_THEN_HINT);
  });

  it("follows the pointer in the files a choice on a GM card carries", () => {
    prepared();
    const h = setup(fakeHelper());
    const id = gmCard(h);
    const before = h.ops.length;
    h.supervisor.cardActions.act(id, "look", "chrome", {
      answers: withAnythingElse([], "Here it is"),
      files: [{ name: "build.log", text: LOG }],
    });
    const told = h.ops.slice(before);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatch(POINTER_THEN_HINT);
  });

  it("is not in a reply a helper hears", async () => {
    const h = await helperCard();
    h.supervisor.cardActions.replyToCard(h.card.id, "Here it is", undefined, undefined, undefined, [
      { name: "build.log", text: LOG },
    ]);
    await tick();
    const heard = lastHeard(h.helper);
    expect(heard).toContain("[truncated ");
    expect(heard).not.toContain(CUT_FILE_GM_HINT);
  });

  it("is not in a choice's files a helper hears", async () => {
    const h = await helperCard();
    h.supervisor.cardActions.act(h.card.id, "look", "chrome", {
      answers: withAnythingElse([], "Here it is"),
      files: [{ name: "build.log", text: LOG }],
    });
    await tick();
    const heard = lastHeard(h.helper);
    expect(heard).toContain("[truncated ");
    expect(heard).not.toContain(CUT_FILE_GM_HINT);
  });

  it("follows the pointer when a helper card's choice the app carries out tells the GM", async () => {
    const h = await helperCard([
      {
        id: "settings",
        label: "Open settings",
        default: true,
        effect: { kind: "open", target: "settings" },
      },
      { id: "skip", label: "Skip it" },
    ]);
    const steers = h.helper.steer.mock.calls.length;
    const before = h.ops.length;
    h.supervisor.cardActions.act(h.card.id, "settings", "chrome", {
      answers: withAnythingElse([], "Here it is"),
      files: [{ name: "build.log", text: LOG }],
    });
    await tick();
    const told = h.ops.slice(before);
    expect(told).toHaveLength(1);
    expect(told[0]).toMatch(POINTER_THEN_HINT);
    expect(h.helper.steer.mock.calls.length).toBe(steers);
  });

  it("is not in the brief of a builder grounded on an answer task whose closing choice carried a cut file", async () => {
    const h = answerAndBuilder();
    const answer = await h.answer();
    h.specs[0]?.onCard?.({
      title: "The slow module is page41",
      body: "<p>Paste the build log if you want me to check more.</p>",
      actions: [
        { id: "noted", label: "Got it", default: true },
        { id: "dig", label: "Dig further" },
      ],
    });
    await tick();
    const card = h.cardStore.listOpen().find((entry) => entry.taskId === answer) as Card;
    h.specs[0]?.onReport?.("The answer is ready.");
    h.supervisor.cardActions.act(card.id, "noted", "chrome", {
      answers: withAnythingElse([], "Here is the log"),
      files: [{ name: "build.log", text: LOG }],
    });
    await tick();
    expect(h.tasks.get(answer)).toMatchObject({ status: "done", closedReason: "answered" });
    // The answer-closed notice is where the GM reads the files.
    const closed = h.inbox.pending(GM_RECIPIENT).map((wake) => renderWake(wake));
    expect(closed.join("\n")).toMatch(POINTER_THEN_HINT);
    const brief = await h.build(answer);
    expect(brief).toMatch(/\[truncated \d+ more characters; full text: /);
    expect(brief).not.toContain(CUT_FILE_GM_HINT);
  });

  it("is not in the brief of a builder grounded on an answer task whose closed card took a cut file", async () => {
    const h = answerAndBuilder();
    const answer = await h.answer();
    h.specs[0]?.onCard?.({
      title: "The slow module is page41",
      body: "<p>Paste the build log if you want me to check more.</p>",
      actions: [],
    });
    await tick();
    const card = h.cardStore.listOpen().find((entry) => entry.taskId === answer) as Card;
    h.tasks.close(answer, { status: "done", reason: "answered", actor: "person" });
    await tick();
    // The closed task's card is the GM's to answer.
    const converse = vi.fn();
    h.supervisor.setGmHooks({
      notifyOp: vi.fn(),
      retryConverse: vi.fn(),
      converseAboutCard: converse,
    });
    h.supervisor.cardActions.replyToCard(
      card.id,
      "Here is the log",
      undefined,
      undefined,
      undefined,
      [{ name: "build.log", text: LOG }],
    );
    expect(converse.mock.calls[0]?.[1]).toMatch(POINTER_THEN_HINT);
    const brief = await h.build(answer);
    expect(brief).toMatch(/\[truncated \d+ more characters; full text: /);
    expect(brief).not.toContain(CUT_FILE_GM_HINT);
  });
});
