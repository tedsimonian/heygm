import { HOST_OPS } from "@shared/cardEffects";
import type { Card, CardAction } from "@shared/cards";
import { describe, expect, it } from "vitest";
import type { TaskRecord } from "../storage/taskRecords";
import { gmSettleRefusal, helperSettleRefusal } from "./cardSignOff";

/**
 * The rule, from the person's pick on an earlier task ("Marked settled by your
 * reply, your words kept as its answer") and its brief: an author's line
 * may end its own decision as settled by the person's reply only when the
 * line is not an interim line, carries no signs_off, names what was decided
 * and the person's message the card waits on, the card is the author's own
 * (a helper's on its still-open task) and offers choices, and nothing on
 * it is answered only by the person's click: no merge, settle, kept write
 * or host action, no browser hand-off, no marked yes or validation question.
 *
 * A bounded check: every combination of those facts below, run on the real
 * refusal functions, with the expected answer worked out from the rule.
 */

const EXTRA_EFFECTS = {
  none: undefined,
  open: { kind: "open", target: "settings" },
  merge: { kind: "merge", after: "close" },
  settle: { kind: "settle", mode: "discard" },
  request_write: { kind: "request_write", ask: "ask-1" },
  host: { kind: "host", op: HOST_OPS[0] },
} as const;
type Extra = keyof typeof EXTRA_EFFECTS;
const CLICK_ONLY: readonly Extra[] = ["merge", "settle", "request_write", "host"];

const TASK = "t1";
const WAITING = 7;

function cardOf(c: {
  owner: "own" | "other-task" | "gm" | "host";
  choices: boolean;
  extra: Extra;
  handoff: boolean;
  asking: boolean;
  continues: boolean;
}): Card {
  const id = {
    own: `card-${TASK}-1`,
    "other-task": "card-t2-1",
    gm: "card-gm-1",
    host: "card-host-1",
  }[c.owner];
  const effect = EXTRA_EFFECTS[c.extra];
  const actions: CardAction[] = c.choices
    ? [
        { id: "csv", label: "Use CSV", default: true },
        { id: "json", label: "Use JSON", ...(effect ? { effect } : {}) } as CardAction,
      ]
    : [];
  return {
    id,
    taskId: c.owner === "other-task" ? "t2" : TASK,
    author: c.owner === "gm" ? "gm" : c.owner === "host" ? "host" : "helper",
    title: "Which export format should the report use?",
    body: "<p>I recommend CSV.</p>",
    actions,
    ...(c.asking ? { asking: true } : {}),
    ...(c.continues ? { continues: true } : {}),
    ...(c.handoff
      ? {
          attachment: {
            kind: "browser",
            label: "Open",
            taskId: TASK,
            session: "s",
            generation: 1,
            handoff: true,
          },
        }
      : {}),
  } as Card;
}

function* cases() {
  for (const owner of ["own", "other-task", "gm", "host"] as const)
    for (const choices of [true, false])
      for (const extra of Object.keys(EXTRA_EFFECTS) as Extra[])
        for (const handoff of [false, true])
          for (const consent of [false, true])
            for (const interim of [false, true])
              for (const signsOff of [false, true])
                for (const reason of ["the report exports JSON", " "])
                  for (const answersMessage of [WAITING, 3, undefined])
                    for (const waitingOn of [WAITING, undefined])
                      for (const active of [true, false])
                        for (const asking of [false, true])
                          for (const continues of [false, true])
                            yield {
                              owner,
                              choices,
                              extra,
                              handoff,
                              consent,
                              interim,
                              signsOff,
                              reason,
                              answersMessage,
                              waitingOn,
                              active,
                              asking,
                              continues,
                            };
}

describe("when the host accepts a settles mark (bounded check)", () => {
  it("accepts exactly the lines the rule allows, for every combination", () => {
    let count = 0;
    let accepted = 0;
    for (const c of cases()) {
      count += 1;
      const card = cardOf(c);
      const facts = {
        card,
        answersMessage: c.answersMessage,
        interim: c.interim,
        waitingOn: c.waitingOn,
        reason: c.reason,
        signsOff: c.signsOff,
        consent: c.consent,
      };
      const lineOk =
        !c.interim &&
        !c.signsOff &&
        c.reason.trim() !== "" &&
        c.answersMessage !== undefined &&
        c.answersMessage === c.waitingOn;
      const cardOk = c.choices && !CLICK_ONLY.includes(c.extra) && !c.handoff && !c.consent;
      const record = {
        id: TASK,
        kind: "work",
        status: c.active ? "active" : "done",
      } as TaskRecord;
      const helper = helperSettleRefusal({ ...facts, taskId: TASK, record });
      const gm = gmSettleRefusal(facts);
      const label = JSON.stringify(c);
      expect(helper === undefined, `helper ${label}`).toBe(
        lineOk && cardOk && c.owner === "own" && c.active,
      );
      expect(gm === undefined, `GM ${label}`).toBe(lineOk && cardOk && c.owner === "gm");
      if (helper === undefined) accepted += 1;
    }
    expect(count).toBe(4 * 2 * 6 * 2 * 2 * 2 * 2 * 2 * 3 * 2 * 2 * 2 * 2);
    expect(accepted).toBeGreaterThan(0);
  });
});
