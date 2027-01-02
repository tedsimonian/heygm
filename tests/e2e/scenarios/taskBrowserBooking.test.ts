import { beforeAll, expect, test } from "vitest";
import { browserAxi, renderReply } from "../../../src/core/axi/browserCommands";
import { answerTaskAxiCommand } from "../../../src/core/axi/cli";
import type { BrowserReply, ChannelAnswer } from "../../../src/core/axi/protocol";
import { BROWSER_COMMAND } from "../../../src/core/browser/commandWords";
import { FORM_RESEND } from "../../../src/core/host";
import { SYNC_CAP_MS } from "../../../src/core/jobs/jobManager";
import { laneTurnText, type TypedWake } from "../../../src/core/orchestrator/wakes";
import { backgroundJobReceipt } from "../../../src/core/pi/bashWords";
import type { InboxRow } from "../../../src/core/storage/inboxStore";
import type { ScriptedCall } from "../../helpers/scriptedCalls";
import { type FakePage, harness } from "../../helpers/taskBrowserStandIn";
import { browser, firstSentence } from "../browserScript";
import type { ScenarioAnswer } from "../mockProvider";
import {
  MOCK_LOST_ASKED_REPORT,
  MOCK_LOST_REPORT_PREFIX,
  MOCK_LOST_SAID,
  TASK_BROWSER_LOST_MARKER,
  taskBrowserBooking,
  unknownCardTitle,
} from "./taskBrowserBooking";

/**
 * On a slow Mac runner, `task-browser-booking.spec.ts`'s Pi
 * journey of a payment the airline never confirms timed out after the
 * restart. Its helper's snapshot and reload each outlasted Pi's shell cap
 * and became jobs, so the turn the quit cut was one a job's exit woke, and
 * the app redelivered that exit, not the return of control. The stand-in
 * took only a redelivered return for the restart, so it watched My bookings
 * again and again against "No browser is open" and never reported. Replay
 * each shape a quit can land on at the stand-in's own boundary, in the chat
 * completions shape the journey's Pi helper sends, without Electron or a
 * clock; the journey still owns the real restart.
 */

const HOME = "http://aurora.localhost:51765/";
const SITE = new URL(HOME).host;
const PAY = "Review and pay";
const PROCESSING = "Processing your payment";
const NO_BOOKINGS = "No bookings yet. A payment may still be processing.";

/**
 * What the browser itself answers, from its own commands against the
 * stand-in host: the reload it refuses on the page that answers the sent
 * payment, and, once the restart ended it, the refusal of the next command
 * as the launcher prints it.
 */
let notReloaded: ChannelAnswer;
let refusal: ChannelAnswer;
let gone: string;

beforeAll(async () => {
  const { browsers, pages } = harness();
  const paying = browsers.forTask("t1");
  await paying.navigate({ url: "http://localhost:5173/pay" });
  (pages[0] as FakePage).reloadOutcome = { ok: false, code: FORM_RESEND };
  notReloaded = await paying.navigate({ go: "reload" });
  refusal = await browsers.forTask("t2").inspect({});
  gone = await printed(["snapshot"], { kind: "answer", answer: refusal });
});

test("the lost payment asks once its browser is gone, when the quit cut the turn its return woke", () => {
  const helper = pausedForPayment();
  const returned = row(1, RETURNED);
  helper.said(laneTurnText([returned]));
  watchesBookings(helper, { snapshot: "direct", reload: "direct" });
  // The app redelivers the return itself, so the helper looks afresh.
  helper.said(laneTurnText([{ ...returned, cuts: 1 }]));
  asksAfterRestart(helper, browser("snapshot"));
});

test("the lost payment asks once its browser is gone, when the quit cut a turn a slow command's exit woke", () => {
  const helper = pausedForPayment();
  helper.said(laneTurnText([row(1, RETURNED)]));
  const reloaded = watchesBookings(helper, { snapshot: "job", reload: "job" });
  if (!reloaded) throw new Error("The reload ran as a job");
  // The app redelivers the reload's exit, the message the cut turn served.
  helper.said(laneTurnText([{ ...reloaded, cuts: 1 }]));
  asksAfterRestart(helper, browser("wait", "Booking confirmed"));
});

test("the lost payment asks once its browser is gone, when the quit stopped its watch's job", () => {
  const helper = pausedForPayment();
  helper.said(laneTurnText([row(1, RETURNED)]));
  helper.answered(watching(helper, "job"));
  // No turn ran, so nothing is redelivered: the stopped job's wake is the next turn.
  helper.said(laneTurnText([row(9, jobEnd("wait-job", "wait 'Booking confirmed'"))]));
  asksAfterRestart(helper, browser("wait", "Booking confirmed"));
});

const RETURNED: TypedWake = {
  facts: {
    kind: "browser-returned",
    site: SITE,
    after: "read the confirmation and keep the reference",
  },
};

type Helper = ReturnType<typeof pausedForPayment>;

/** A Pi helper of the lost payment, its review card up and its browser with the person. */
function pausedForPayment() {
  const answerer = taskBrowserBooking();
  const messages: {
    role: string;
    content: unknown;
    tool_calls?: unknown[];
    tool_call_id?: string;
  }[] = [{ role: "user", content: `[work] title: ${TASK_BROWSER_LOST_MARKER}${HOME}pay` }];
  let last: ScenarioAnswer | undefined;
  const next = () => {
    const body = JSON.stringify({ messages });
    // What the stand-in reads of a request (`mockProvider.ts`): what follows
    // the newest user message, and whether that holds a tool result.
    const latestUserTail = body.slice(body.lastIndexOf('"role":"user"'));
    last = answerer({
      body,
      isGm: false,
      wantsStream: true,
      latestUserTail,
      hasToolResults: latestUserTail.includes('"tool_call_id"'),
      anthropicMessages: false,
      port: 0,
    });
    return last;
  };
  const results = (...texts: string[]) => {
    if (!last || !("calls" in last)) throw new Error("Expected tool calls");
    expect(last.calls).toHaveLength(texts.length);
    const ids = last.calls.map((_, index) => `call-${messages.length}-${index}`);
    messages.push({
      role: "assistant",
      content: null,
      tool_calls: last.calls.map((call, index) => ({
        id: ids[index],
        type: "function",
        function: { name: call.name, arguments: JSON.stringify(call.args) },
      })),
    });
    for (const [index, text] of texts.entries())
      messages.push({ role: "tool", content: text, tool_call_id: ids[index] });
  };
  const said = (text: string) => messages.push({ role: "user", content: text });
  // An answer in words ends the turn; it stays in the conversation.
  const answered = (answer: ScenarioAnswer | undefined) => {
    if (!answer || !("text" in answer)) throw new Error("Expected words");
    messages.push({ role: "assistant", content: answer.text });
  };
  const helper = { next, results, said, answered };

  expect(next()).toEqual({ calls: [browser("open", `${HOME}pay`)] });
  results(`exit 0\n${shown(page(PAY, "pay", `Opened ${HOME}pay.`, 'text "Total €312.00 (EUR)"'))}`);
  expect(next()).toMatchObject({
    calls: [{ name: "emit_card", args: { title: `Ready to pay €312.00 on ${SITE}` } }],
  });
  results("Card shown: Ready to pay €312.00");
  expect(next()).toEqual({
    calls: [{ name: "report", args: { text: MOCK_LOST_ASKED_REPORT } }],
  });
  results("Reported.");
  answered(next());
  return helper;
}

/**
 * Woken by the return, it looks, tries the reload, opens My bookings and
 * watches it until the quit cuts its look. A command marked `job` outlasts
 * the shell's cap; the row its exit wakes the next turn with is the last
 * such row, which a quit during that turn leaves to be redelivered.
 */
function watchesBookings(
  helper: Helper,
  shape: { snapshot: "direct" | "job"; reload: "direct" | "job" },
): InboxRow | undefined {
  let woken: InboxRow | undefined;
  const run = (verb: string, how: "direct" | "job", answer: ChannelAnswer) => {
    expect(helper.next()).toEqual({ calls: [browser(verb)] });
    if (how === "direct") return helper.results(`exit 0\n${shown(answer)}`);
    const id = `${verb}-job`;
    helper.results(backgroundJobReceipt(id));
    // While the job runs, the helper ends its turn.
    helper.answered(helper.next());
    woken = row(woken ? woken.id + 1 : 2, jobEnd(id, verb, running(verb)));
    helper.said(laneTurnText([woken]));
    // Its exit says the browser still works on it: the bare command reads the answer.
    expect(helper.next()).toEqual({ calls: [browser()] });
    helper.results(`exit 0\n${earlier(verb, answer)}`);
  };
  run("snapshot", shape.snapshot, page(PROCESSING, "pay", "Read the page."));
  run("reload", shape.reload, notReloaded);
  expect(helper.next()).toEqual({ calls: [browser("open", `${HOME}bookings`)] });
  helper.results(`exit 0\n${running("open")}`);
  expect(helper.next()).toEqual({ calls: [browser()] });
  helper.results(`exit 0\n${earlier("open", bookings())}`);
  watching(helper, "direct");
  // The watch runs on until the quit cuts the turn.
  expect(helper.next()).toEqual({ calls: [browser()] });
  helper.results(`exit 0\n${running("wait")}`);
  return woken;
}

/** It watches My bookings for a confirmation that never comes; a `job` watch ends its turn. */
function watching(helper: Helper, how: "direct" | "job"): ScenarioAnswer | undefined {
  if (how === "job") {
    // Before the job, it looked, tried the reload and opened My bookings.
    for (const [call, answer] of [
      [browser("snapshot"), page(PROCESSING, "pay", "Read the page.")],
      [browser("reload"), notReloaded],
      [browser("open", `${HOME}bookings`), bookings()],
    ] as const) {
      expect(helper.next()).toEqual({ calls: [call] });
      helper.results(`exit 0\n${shown(answer)}`);
    }
  }
  expect(helper.next()).toEqual({ calls: [browser("wait", "Booking confirmed")] });
  helper.results(how === "job" ? backgroundJobReceipt("wait-job") : `exit 0\n${running("wait")}`);
  return how === "job" ? helper.next() : undefined;
}

/** After the restart its next command finds the browser gone; it looks again, asks and reports. */
function asksAfterRestart(helper: Helper, first: ScriptedCall) {
  expect(helper.next()).toEqual({ calls: [first] });
  helper.results(gone);
  expect(helper.next()).toEqual({ calls: [browser("open", `${HOME}bookings`)] });
  helper.results(`exit 0\n${shown(bookings())}`);
  expect(helper.next()).toMatchObject({
    calls: [{ name: "emit_card", args: { title: unknownCardTitle(SITE) } }],
  });
  helper.results(`Card shown: ${unknownCardTitle(SITE)}`);
  const answer = helper.next();
  if (!answer || !("calls" in answer)) throw new Error("Expected a report");
  expect(answer.calls).toHaveLength(1);
  const [call] = answer.calls;
  if (call?.name !== "report") throw new Error("Expected a report");
  const { text } = call.args;
  expect(text.startsWith(MOCK_LOST_REPORT_PREFIX)).toBe(true);
  // The words the journey reads off the helper's report.
  expect(text).toContain(`${MOCK_LOST_SAID.bookings} "${NO_BOOKINGS}"`);
  expect(text).toContain(MOCK_LOST_SAID.notAgain);
  expect(text).toContain(`${MOCK_LOST_SAID.reload} "${notReloaded.page?.did}"`);
  expect(text).toContain(`${MOCK_LOST_SAID.restart} "${firstSentence(refusal.text)}"`);
  helper.results("Reported.");
  expect(helper.next()).toEqual({ text: "done" });
}

/** A page the browser read, as its answer carries it. */
function page(title: string, path: string, did: string, ...lines: string[]): ChannelAnswer {
  return {
    text: title,
    page: { title, url: `${HOME}${path}`, refs: "none", controls: 0, errors: 0, did },
    body: [
      `outline: lines 1-${lines.length + 1} of ${lines.length + 1}`,
      `heading "${title}" (level 1)`,
      ...lines,
    ].join("\n"),
  };
}

function bookings(): ChannelAnswer {
  return page("My bookings", "bookings", `Opened ${HOME}bookings.`, `text "${NO_BOOKINGS}"`);
}

/** The answer a command printed within the shell's limit. */
function shown(answer: ChannelAnswer): string {
  return renderReply("browser", { kind: "answer", answer }, []);
}

/** The browser still works on `verb` past the shell's limit. */
function running(verb: string): string {
  return renderReply(verb, { kind: "running", command: verb }, []);
}

/** The bare command's answer once the browser finished the earlier `verb`. */
function earlier(verb: string, answer: ChannelAnswer): string {
  return renderReply("browser", { kind: "earlier", command: verb, answer }, [], true);
}

/** A browser command as Pi's shell prints it: its exit line, then what the command printed for `reply`. */
async function printed(argv: string[], reply: BrowserReply): Promise<string> {
  const command = browserAxi("test", async () => ({ call: async () => reply }));
  const outcome = await answerTaskAxiCommand(command, argv);
  if (!outcome) throw new Error(`${argv.join(" ")} is not a browser command`);
  return `exit ${outcome.exitCode}\n${outcome.stdout}`;
}

/** A job's end as its owner hears it: its exit with the output's tail, or the quit that stopped it. */
function jobEnd(jobId: string, command: string, tail?: string): TypedWake {
  return {
    facts: {
      kind: "job-exit",
      to: "helper",
      jobId,
      command: `${BROWSER_COMMAND} ${command}`,
      exitCode: tail === undefined ? null : 0,
      durationMs: SYNC_CAP_MS + 4000,
      ...(tail === undefined ? { interrupted: "quit" as const } : { tail }),
    },
  };
}

function row(id: number, wake: TypedWake): InboxRow {
  return {
    v: 1,
    id,
    recipient: "task-lost-payment",
    origin: "agent",
    ref: null,
    ...wake,
    createdAt: id,
    deliveredAt: null,
    attempts: 0,
    lastAttemptAt: null,
    escalatedAt: null,
    failures: 0,
    failingSince: null,
    nextAttemptAt: null,
    cuts: 0,
    refusals: 0,
    stuckAt: null,
    crashes: 0,
    stuckCrashes: null,
  };
}
