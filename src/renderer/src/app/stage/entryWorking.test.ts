import type { TaskView } from "@shared/tasks";
import { describe, expect, it } from "vitest";
import { cardWorkingSign, entryHelperWorking, entryWorking } from "./entryWorking";

/**
 * The docked request's thread shows its helper working while it answers a
 * reply written beside the page, not the line saying it has not
 * answered yet.
 */
describe("entryWorking", () => {
  it("reads a browser view's working from its task's helper", () => {
    const browserView = { author: "host" as const, browserTaskId: "t1" };
    expect(entryWorking(browserView, false, { t1: "running" })).toBe(true);
    expect(entryWorking(browserView, false, { t1: "idle" })).toBe(false);
  });

  it("reads a helper's card from its own task and a GM card from the GM", () => {
    expect(entryWorking({ author: "helper", taskId: "t2" }, false, { t2: "starting" })).toBe(true);
    expect(entryWorking({ author: "gm", taskId: "t2" }, true, { t2: "idle" })).toBe(true);
  });

  /**
   * The person: "this card thread was not showing the "working"
   * state, while i think GM was the one working on it". The app's
   * own card the GM answers reads the GM, not its task.
   */
  it("reads an app card the GM answers from the GM", () => {
    const approval = { author: "host" as const, taskId: "t3", answeredBy: "gm" as const };
    expect(entryWorking(approval, true, { t3: "idle" })).toBe(true);
    expect(entryWorking(approval, false, { t3: "running" })).toBe(false);
  });
});

/**
 * The person's ask ("the selected row in the list view right now has
 * helper working, but it's not clear from the list. let's use an orange dot
 * on the left to indicate that?") and choice 1: a list row lights only while a
 * helper's turn runs on that card's task or held view, never for gm rows.
 */
describe("entryHelperWorking", () => {
  it("lights a helper-answered card while its task is starting or running", () => {
    expect(entryHelperWorking({ author: "helper", taskId: "t1" }, { t1: "starting" })).toBe(true);
    expect(entryHelperWorking({ author: "helper", taskId: "t1" }, { t1: "running" })).toBe(true);
    expect(entryHelperWorking({ author: "helper", taskId: "t1" }, { t1: "idle" })).toBe(false);
    expect(entryHelperWorking({ author: "helper", taskId: "t1" }, {})).toBe(false);
    expect(
      entryHelperWorking({ author: "host", taskId: "t2", answeredBy: "helper" }, { t2: "running" }),
    ).toBe(true);
  });

  it("never lights a gm card or an app card the GM answers", () => {
    expect(entryHelperWorking({ author: "gm", taskId: "t1" }, { t1: "running" })).toBe(false);
    expect(
      entryHelperWorking({ author: "host", taskId: "t1", answeredBy: "gm" }, { t1: "running" }),
    ).toBe(false);
  });

  it("lights a task's held views (browser, helper tab and record) while its helper works", () => {
    expect(entryHelperWorking({ author: "host", browserTaskId: "t1" }, { t1: "running" })).toBe(
      true,
    );
    expect(entryHelperWorking({ author: "host", helperTaskId: "t2" }, { t2: "starting" })).toBe(
      true,
    );
    expect(entryHelperWorking({ author: "host", recordTaskId: "t3" }, { t3: "running" })).toBe(
      true,
    );
    expect(entryHelperWorking({ author: "host", recordTaskId: "t3" }, { t3: "idle" })).toBe(false);
  });
});

/**
 * The person: "the card shows nothing, uh, that tells me the
 * helper is working. Um, because I haven't replied to the card, so there's
 * no thread where we show that spinner". The rule: while a helper's turn
 * runs on a card that helper answers and the person can reply to, the card
 * shows working in exactly one place it can draw; with no turn running it
 * shows none, and a GM card with no thread shows none (the
 * composer's mark says so). Bounded check: every author, answerer, reply
 * mark, task activity, GM state, thread home, fold, message count
 * and replyable state, run through `entryWorking` and `cardWorkingSign`.
 */
describe("cardWorkingSign", () => {
  const authors = ["helper", "gm", "host"] as const;
  const answerers = [undefined, "helper", "gm"] as const;
  const replies = [undefined, false] as const;
  const activities: TaskView["activity"][] = [null, "starting", "running", "idle", "interrupted"];
  const homes = ["none", "beside", "in-place"] as const;

  it("shows a running helper turn once on its card, and nothing otherwise", () => {
    let cases = 0;
    for (const author of authors)
      for (const answeredBy of answerers)
        for (const reply of replies)
          for (const activity of activities)
            for (const gmBusy of [false, true])
              for (const home of homes)
                for (const collapsed of [false, true])
                  for (const messages of [0, 1, 3])
                    for (const replyable of [false, true]) {
                      // A folded thread has no home; an open one is not folded.
                      if (collapsed && home !== "none") continue;
                      cases += 1;
                      const card = {
                        author,
                        taskId: "t1",
                        ...(answeredBy ? { answeredBy } : {}),
                        ...(reply === false ? { replies: false as const } : {}),
                      };
                      const working = entryWorking(card, gmBusy, { t1: activity });
                      const sign = cardWorkingSign(
                        card,
                        { replyable, home, collapsed, messages },
                        working,
                      );
                      const at = JSON.stringify({
                        card,
                        activity,
                        gmBusy,
                        home,
                        collapsed,
                        messages,
                        replyable,
                      });
                      const helperAnswers =
                        reply !== false &&
                        author !== "gm" &&
                        answeredBy !== "gm" &&
                        (author === "helper" || answeredBy === "helper");
                      const studioTurn = activity === "starting" || activity === "running";
                      if (helperAnswers && replyable)
                        expect(sign !== undefined, at).toBe(studioTurn);
                      if (helperAnswers && !studioTurn) expect(sign, at).toBeUndefined();
                      if (!replyable) expect(sign, at).toBeUndefined();
                      if (!helperAnswers && home === "none" && !(collapsed && messages > 0))
                        expect(sign, at).toBeUndefined();
                      // Each sign names a place this card draws now.
                      if (sign === "thread") expect(home, at).not.toBe("none");
                      if (sign === "latest-line") expect(collapsed && messages > 0, at).toBe(true);
                      if (sign === "before-thread")
                        expect(home === "none" && helperAnswers, at).toBe(true);
                    }
    expect(cases).toBe(3 * 3 * 2 * 5 * 2 * (3 * 2 * 3 * 2 - 2 * 3 * 2));
  });
});
