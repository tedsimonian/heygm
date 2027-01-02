/**
 * An approved plan (question 1: wake), checked across the card
 * buttons below: "Words typed beside a card button reach exactly one reader,
 * once: the card's author when it hears the choice, otherwise the
 * GM." Merge anyway is the one button both are handed, which
 * personOverrides.checks.test.ts checks, since its merge drives real git.
 * A bounded check: each card kind below, by its author and its button's
 * effect, is pressed with each shape of field - the words alone, and the
 * words beside a note, a file, a picture or all three - on a real
 * StudioSupervisor through the studio harness, and the case counts every wake
 * the helper's lane and the GM were handed that holds the words.
 * Who should hear is typed per kind from the plan, never read from the code.
 * Outside it: the open-browser button on a request card whose browser still
 * runs, which docks the card beside the page and leaves the words in the
 * field; a browser that stops between the press and the take.
 */
import type { CardNote } from "@shared/cardNotes";
import { type Card, type CardAction, withAnythingElse } from "@shared/cards";
import { type TaskBrowserFact, USE_SAVED_SIGN_IN_ACTION } from "@shared/taskBrowser";
import type { IntegrationAsk, WriteAsk } from "@shared/writeAsk";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  completionBody,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  SETTLE_DISCARD,
  SETTLE_MERGE,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import { initAttachmentsDir } from "../attachments";
import { initOverflowDir } from "../overflow";
import { BROWSER_SIGN_IN_STEP, EMIT_CARD_TOOL } from "../pi/cardTool";
import { bindTool } from "../session/tools";
import { seedProject } from "../workspace/seedProject";
import { STANDING_YES_ACTION_ID } from "./cardYeses";
import { integrationApprovalCard } from "./integrationApprovalCard";
import type { HelperSpec } from "./studioSession";
import { renderWake } from "./wakes";

fakeStudioTimersEachTest();

// The smallest real PNG: one transparent pixel.
const PIXEL =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HJ3AAAAAC0lEQVR42mNkAAIAAAoAAv/lxKUAAAAASUVORK5CYII=";

const NOTE: CardNote = {
  start: 0,
  key: "p:0",
  kind: "paragraph",
  excerpt: "Keep the current layout",
  comment: "Use the wider column here",
  line: 1,
};

/** What the card's field sends beside the words, as a press carries it. */
const FIELDS = {
  "words alone": {},
  "words and a note": { notes: [NOTE] },
  "words and a file": { files: [{ name: "crash.log", text: "panic: closed early" }] },
  "words and a picture": { images: [{ mimeType: "image/png", data: PIXEL, name: "screen.png" }] },
  "words, a note, a file and a picture": {
    notes: [NOTE],
    files: [{ name: "crash.log", text: "panic: closed early" }],
    images: [{ mimeType: "image/png", data: PIXEL, name: "screen.png" }],
  },
} as const;

type Reader = "helper" | "gm";

/**
 * A helper's task, its session waiting, with the stand-ins a merge and a
 * browser read: `browser` serves a task browser that hands over and takes a
 * saved sign-in while it runs, and refuses both once `stopBrowser` stopped it.
 */
async function studioTask(
  title: string,
  browser?: { saved?: boolean },
  extras: Parameters<typeof setup>[1] = {},
) {
  initAttachmentsDir(scratchDir("words-reader-attachments-"));
  initOverflowDir(scratchDir("words-reader-overflow-"));
  const helper = fakeHelper();
  const stopped: TaskBrowserFact = {
    state: "stopped",
    site: "aurora.example",
    url: "http://aurora.example/signin",
    stopped: "helper",
    at: Date.now(),
    session: "run-1",
    generation: 2,
  };
  const open: TaskBrowserFact = {
    state: "open",
    site: "aurora.example",
    url: "http://aurora.example/signin",
    title: "Sign in",
    session: "run-1",
    generation: 2,
  };
  const shown: { fact: TaskBrowserFact } = { fact: open };
  const browsers = {
    forTask: () => ({}),
    fact: () => shown.fact,
    withPerson: () => false,
    requestHelp: vi.fn(async () => ({
      ok: true as const,
      handle: { session: "run-1", generation: 2 },
    })),
    takeControl: vi.fn(async () =>
      shown.fact.state === "open"
        ? ({ ok: true } as const)
        : ({ ok: false, text: "This browser stopped before you had control." } as const),
    ),
    savedSignInFor: vi.fn(() =>
      browser?.saved
        ? { site: "aurora.example", savedAt: Date.parse("2026-10-02T09:00:00Z") }
        : undefined,
    ),
    markSavedSignInFailed: vi.fn(() => false),
    grantSavedSignIn: vi.fn(async () =>
      shown.fact.state === "open"
        ? ({ ok: true } as const)
        : ({
            ok: false,
            text: "This browser is no longer running, so it cannot use your saved sign-in.",
          } as const),
    ),
  };
  const h = setup(helper, { ...extras, ...(browser ? { browsers: browsers as never } : {}) });
  (h.workspace.taskWorkStatus as ReturnType<typeof vi.fn>).mockResolvedValue({
    dirty: false,
    unlandedCommits: 1,
  });
  const { taskId } = await h.supervisor.intake.commission({
    title,
    intent: intentOf(title.toLowerCase()),
    shape: { rigor_ask: "quick" },
  });
  await tick();
  vi.spyOn(h.supervisor.facts, "taskAutonomy").mockReturnValue(false);
  const emitCard = bindTool(EMIT_CARD_TOOL, h.specs.at(-1) as HelperSpec);
  const endTurn = async () => {
    helper.emit({ type: "turn_end", taskId });
    helper.finishPrompt();
    await tick();
  };
  const open_ = () => h.cardStore.listOpen().find((card) => card.taskId === taskId) as Card;
  /** The task's browser stops after its request card went up, before the press. */
  const stopBrowser = () => {
    shown.fact = stopped;
  };
  return { ...h, helper, taskId, emitCard, endTurn, openCard: open_, stopBrowser };
}

/** A card up and the harness reading who hears its press. */
type Built = {
  supervisor: ReturnType<typeof setup>["supervisor"];
  inbox: ReturnType<typeof setup>["inbox"];
  ops: string[];
  cardId: string;
  actionId: string;
  /** What a press on the app's integration approval card carries beside its choice. */
  gesture?: { id: string; offerId?: string };
};

/** A helper's request card for its browser, the host's saved sign-in on it when `saved`. */
async function browserRequest(browser: { saved?: boolean }) {
  const h = await studioTask("Help me book a flight to Lisbon", browser);
  await h.emitCard.run({
    title: "Sign in to aurora.example to continue the booking",
    body: "<p>Aurora needs your account to hold the fare, so I paused the browser on its sign-in page.</p>",
    browser_handoff: {
      site: "aurora.example",
      reason: "Aurora needs your account to hold the fare",
      after: "fill in the passenger details",
    },
    actions: [
      { id: "leave", label: "Leave waiting" },
      {
        id: "sign-in",
        label: BROWSER_SIGN_IN_STEP,
        default: true,
        effect: { kind: "open", target: "browser" },
      },
    ],
  });
  await h.endTurn();
  return h;
}

const REPLY: WriteAsk = {
  id: "ask-reply",
  kind: "github",
  host: "github.com",
  place: "meter-co/meter",
  via: "project",
  own: true,
  method: "POST",
  path: "/repos/meter-co/meter/issues/141/comments",
  body: '{"body":"Thanks for the report. The fix is in the next alpha."}',
  at: 1,
};

/** A helper's card asking to send its kept reply, with the host's standing yes beside the send. */
async function keptWrite(standing: { covers: string }) {
  const helper = fakeHelper();
  const h = setup(helper, {
    sendWriteAsk: vi.fn(async () => ({
      ok: true as const,
      ask: { ...REPLY, sentAt: 2 },
      call: "POST /repos/meter-co/meter/issues/141/comments",
      place: REPLY.place,
      outcome: { kind: "answered" as const, status: 201, requestId: null },
      answer: "201 Created",
    })),
  });
  seedProject(h.db, {
    id: "meter",
    name: "meter",
    path: scratchDir("words-reader-meter-"),
    origin: "https://github.com/meter-co/meter.git",
    delivery: "direct-pr",
  });
  const { taskId } = await h.supervisor.intake.commission({
    title: "Answer the reporter on issue 141",
    intent: intentOf("answer the reporter on issue 141"),
    repoId: "meter",
  });
  await tick();
  h.tasks.delivery.keepWriteAsk(taskId, REPLY);
  await h.specs[0]?.onCard?.({
    title: "Post the reply on issue 141?",
    body: "<p>You approved the last reply to a reporter, so I offer to make this kind standing.</p>",
    actions: [
      { id: "", label: "", effect: { kind: "request_write", ask: REPLY.id } },
      { id: "not-now", label: "Not now" },
    ],
    standing,
  });
  helper.emit({ type: "turn_end", taskId });
  helper.finishPrompt();
  await tick();
  const card = h.cardStore.listOpen().find((entry) => entry.taskId === taskId) as Card;
  return { ...h, helper, taskId, cardId: card.id };
}

const INTEGRATION_ASK: IntegrationAsk = {
  id: "pulls",
  kind: "integration",
  integration: "github",
  connection: "c-github",
  place: "GitHub",
  action: "write",
  label: "Change something on GitHub",
  description: "POST, PATCH, PUT or DELETE one path through the user's GitHub sign-in.",
  effect: "changes",
  reason: "Open the proof pull request the task asks for.",
  signature: '["POST, PATCH, PUT or DELETE one path","changes"]',
  input: JSON.stringify({ method: "POST", path: "/repos/octo/queue-proof/pulls", body: "{}" }),
  at: 1,
};

const ASK = [
  { id: "two", label: "Two columns", default: true },
  { id: "keep", label: "Keep it" },
] satisfies CardAction[];

/**
 * Every card kind the emit boundary and the host make, by author and the
 * pressed button's effect, with who hears its choice by the plan's words.
 */
const KINDS: { name: string; reader: Reader; build: () => Promise<Built> }[] = [
  {
    name: "a helper's choice with no effect",
    reader: "helper",
    build: async () => {
      const h = await studioTask("Redesign the settings page");
      await h.emitCard.run({ title: "Which layout", body: "<p>Pick one.</p>", actions: ASK });
      await h.endTurn();
      return { ...h, cardId: h.openCard().id, actionId: "two" };
    },
  },
  {
    name: "a helper merge card's Merge",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Ship the settings page");
      h.specs[0]?.onCard?.({
        requiredActions: [],
        title: "The settings page is ready to merge",
        body: completionBody("<p>The settings page uses two columns.</p>"),
        actions: [
          { id: "land", label: "Merge", default: true, effect: SETTLE_MERGE },
          { id: "discard", label: "Discard", danger: true, effect: SETTLE_DISCARD },
        ],
      });
      await h.endTurn();
      return { ...h, cardId: h.openCard().id, actionId: "merge" };
    },
  },
  {
    name: "a helper merge card's Discard",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Ship the settings page");
      h.specs[0]?.onCard?.({
        requiredActions: [],
        title: "The settings page is ready to merge",
        body: completionBody("<p>The settings page uses two columns.</p>"),
        actions: [
          { id: "land", label: "Merge", default: true, effect: SETTLE_MERGE },
          { id: "discard", label: "Discard", danger: true, effect: SETTLE_DISCARD },
        ],
      });
      await h.endTurn();
      return { ...h, cardId: h.openCard().id, actionId: "discard" };
    },
  },
  {
    name: "a helper's button that opens Settings",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Sign in to the forge");
      await h.emitCard.run({
        title: "Sign in to the forge in Settings",
        body: "<p>The forge needs your sign-in.</p>",
        actions: [
          {
            id: "open",
            label: "Open Settings",
            default: true,
            effect: { kind: "open", target: "settings" },
          },
          { id: "later", label: "Later" },
        ],
      });
      await h.endTurn();
      return { ...h, cardId: h.openCard().id, actionId: "open" };
    },
  },
  {
    name: "a helper's open-browser button whose browser is gone",
    reader: "helper",
    build: async () => {
      const h = await browserRequest({});
      h.stopBrowser();
      return { ...h, cardId: h.openCard().id, actionId: "sign-in" };
    },
  },
  {
    name: "a helper's saved sign-in button whose browser runs",
    reader: "gm",
    build: async () => {
      const h = await browserRequest({ saved: true });
      return { ...h, cardId: h.openCard().id, actionId: USE_SAVED_SIGN_IN_ACTION };
    },
  },
  {
    name: "a helper's saved sign-in button whose browser is gone",
    reader: "helper",
    build: async () => {
      const h = await browserRequest({ saved: true });
      h.stopBrowser();
      return { ...h, cardId: h.openCard().id, actionId: USE_SAVED_SIGN_IN_ACTION };
    },
  },
  {
    name: "a helper's kept write's send",
    reader: "gm",
    build: async () => {
      const h = await keptWrite({ covers: "Post replies to reporters on this project's issues" });
      return { ...h, actionId: "send" };
    },
  },
  {
    name: "a helper's kept write's Yes, and make it standing",
    reader: "gm",
    build: async () => {
      const h = await keptWrite({ covers: "Post replies to reporters on this project's issues" });
      return { ...h, actionId: STANDING_YES_ACTION_ID };
    },
  },
  {
    name: "the app's integration approval card for a helper's call",
    reader: "helper",
    build: async () => {
      const h = await studioTask("Open the proof pull request", undefined, {
        sendTakenIntegrationAsk: vi.fn(async (_taskId, taken) => ({
          ok: true as const,
          ask: "ask" in taken ? taken.ask : INTEGRATION_ASK,
          call: INTEGRATION_ASK.action,
          place: INTEGRATION_ASK.place,
          outcome: { kind: "ran" as const },
          answer: '{"opened":"pulls"}',
        })),
      });
      h.tasks.delivery.keepWriteAsk(h.taskId, INTEGRATION_ASK);
      h.supervisor.cards.put(
        integrationApprovalCard(INTEGRATION_ASK, {
          id: h.taskId,
          title: "Open the proof pull request",
        }),
      );
      const cardId = `integration-ask-${INTEGRATION_ASK.id}`;
      return {
        ...h,
        cardId,
        actionId: "once",
        gesture: { id: "gesture-0001", offerId: h.supervisor.cards.get(cardId)?.offerId },
      };
    },
  },
  {
    name: "the GM's choice with no effect",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Redesign the settings page");
      const cardId = h.supervisor.cards.addGmCard({
        id: "gm-layout",
        title: "Pick the settings layout",
        body: "<p>Pick one.</p>",
        actions: ASK,
      });
      h.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
      return { ...h, cardId, actionId: "two" };
    },
  },
  {
    name: "the GM's merge card for a pull request it reviewed",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Ship the settings page");
      vi.spyOn(h.supervisor.settling.kept, "requestMerge").mockResolvedValue(undefined as never);
      h.supervisor.cards.hostCards.raiseHostCard({
        id: "gm-pull-merge",
        taskId: h.taskId,
        title: "Merge the settings page pull request",
        meta: "the GM",
        body: "<p>The review found nothing to fix.</p>",
        actions: [{ id: "merge", label: "Merge", default: true }],
      });
      // The GM's own card, as check_change pull's review shows it.
      h.supervisor.cards.put({
        ...(h.supervisor.cards.get("gm-pull-merge") as Card),
        author: "gm",
        actions: [
          {
            id: "merge",
            label: "Merge",
            default: true,
            effect: { kind: "merge", review: "r-1", after: "continue" },
          },
        ],
      });
      return { ...h, cardId: "gm-pull-merge", actionId: "merge" };
    },
  },
  {
    name: "the GM's button that opens Settings",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Redesign the settings page");
      const cardId = h.supervisor.cards.addGmCard({
        id: "gm-settings",
        title: "Open Settings to sign in again",
        body: "<p>Your sign-in ended.</p>",
        actions: [
          {
            id: "open",
            label: "Open Settings",
            default: true,
            effect: { kind: "open", target: "settings" },
          },
          { id: "later", label: "Later" },
        ],
      });
      h.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
      return { ...h, cardId, actionId: "open" };
    },
  },
  {
    name: "an app card's own button that nobody answers",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Redesign the settings page");
      h.supervisor.hostOps.setPluginConsent({ add: vi.fn(), decline: vi.fn() } as never);
      h.supervisor.cards.hostCards.raiseHostCard({
        id: "card-plugin-weather",
        title: "Add the weather plugin?",
        meta: "the app",
        body: "<p>It asks to read your tasks.</p>",
        actions: [
          {
            id: "decline",
            label: "Not now",
            effect: { kind: "host", op: "decline-plugin", arg: "weather" },
          },
        ],
      });
      return { ...h, cardId: "card-plugin-weather", actionId: "decline" };
    },
  },
  {
    name: "an app card the GM answers, its plain choice",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Redesign the settings page");
      h.supervisor.cards.hostCards.raiseHostCard({
        id: "card-app-gm",
        title: "Your GM paused",
        meta: "the app",
        body: "<p>Pick one.</p>",
        answeredBy: "gm",
        actions: ASK,
      });
      return { ...h, cardId: "card-app-gm", actionId: "two" };
    },
  },
  {
    name: "an app card for a helper's ask, its plain choice",
    reader: "helper",
    build: async () => {
      const h = await studioTask("Wire up the checkout");
      h.supervisor.cards.hostCards.raiseHostCard({
        id: "card-app-asker",
        taskId: h.taskId,
        title: "Keep the Stripe test key",
        meta: "the app",
        body: "<p>Pick one.</p>",
        answeredBy: "helper",
        actions: ASK,
      });
      return { ...h, cardId: "card-app-asker", actionId: "two" };
    },
  },
  {
    name: "an app card for a helper's ask, its own button",
    reader: "helper",
    build: async () => {
      const h = await studioTask("Wire up the checkout");
      h.supervisor.hostOps.setPluginConsent({ add: vi.fn(), decline: vi.fn() } as never);
      h.supervisor.cards.hostCards.raiseHostCard({
        id: "card-app-asker-op",
        taskId: h.taskId,
        title: "Add the weather plugin for this task?",
        meta: "the app",
        body: "<p>It asks to read your tasks.</p>",
        answeredBy: "helper",
        actions: [
          {
            id: "decline",
            label: "Not now",
            effect: { kind: "host", op: "decline-plugin", arg: "weather" },
          },
        ],
      });
      return { ...h, cardId: "card-app-asker-op", actionId: "decline" };
    },
  },
  {
    name: "an app card nobody reads, its plain choice",
    reader: "gm",
    build: async () => {
      const h = await studioTask("Redesign the settings page");
      h.supervisor.cards.hostCards.raiseHostCard({
        id: "card-app-nobody",
        title: "A new version is ready",
        meta: "the app",
        body: "<p>Pick one.</p>",
        actions: ASK,
      });
      return { ...h, cardId: "card-app-nobody", actionId: "two" };
    },
  },
];

const CASES = KINDS.flatMap((kind) =>
  Object.entries(FIELDS).map(([field, carried]) => ({ kind, field, carried })),
);

describe("words typed beside a card button reach exactly one reader, once", () => {
  it.each(CASES)("$kind.name, with $field", async ({ kind, field, carried }) => {
    const h = await kind.build();
    const words = `Words for ${kind.name} with ${field}`;
    const before = h.ops.length;
    const taskId = h.supervisor.cards.get(h.cardId)?.taskId;
    const lane: string[] = [];
    const listening = h.inbox.onEnqueue((row) => {
      if (row.recipient === taskId) lane.push(renderWake(row));
    });
    h.supervisor.cardActions.act(
      h.cardId,
      h.actionId,
      "chrome",
      { answers: withAnythingElse([], words), ...carried },
      h.gesture,
    );
    await tick();
    await tick();
    listening();
    const heard = {
      gm: h.ops.slice(before).filter((line) => line.includes(words)).length,
      helper: lane.filter((text) => text.includes(words)).length,
    };
    expect(heard).toEqual({
      gm: kind.reader === "gm" ? 1 : 0,
      helper: kind.reader === "helper" ? 1 : 0,
    });
  });
});
