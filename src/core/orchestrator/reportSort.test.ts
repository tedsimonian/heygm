import { describe, expect, it } from "vitest";
import {
  type IdleTurn,
  idleTurn,
  type ReportSortFacts,
  type ReportSortRule,
  sortReport,
  type Witnesses,
} from "./reportSort";

/**
 * The whose-turn rule as a table (S7c, R4.8's restated rule). Every branch,
 * and the order between them: the order IS the rule, so each case names the
 * facts that would have answered differently one step later.
 */

const NOTHING: ReportSortFacts = {
  threadAwaitingAuthor: false,
  decisionCardOpen: false,
  personGateOwed: false,
  filedFollowups: false,
  jobsRunning: false,
  deliverable: false,
  pendingSettle: false,
  timedWait: false,
  checksWatched: false,
  accountHeld: false,
  waitsOnUnstarted: false,
  workObservable: false,
};

const facts = (over: Partial<ReportSortFacts> = {}): ReportSortFacts => ({ ...NOTHING, ...over });

describe("sortReport", () => {
  // An earlier task keeps a saved answer the person's turn while idle; an earlier task's
  // chosen fix lets its GM read the report that saved it.
  it("a saved answer wakes its GM on the report and stays the person’s turn while idle, without a live card", () => {
    const waiting = facts({
      answerReady: true,
      finished: true,
      finishedNoCard: true,
      personGateOwed: true,
    });
    expect(sortReport(waiting)).toMatchObject({
      rule: "answer-up",
      verdict: "person",
      wake: true,
    });
    expect(idleTurn(waiting)).toBe("person");
    // A decision card beside it keeps the person's turn, with no wake.
    expect(sortReport({ ...waiting, decisionCardOpen: true })).toMatchObject({
      rule: "person-card",
      wake: false,
    });
    expect(sortReport({ ...waiting, threadAwaitingAuthor: true }).rule).toBe("thread-unanswered");
  });
  it.each([false, true])(
    "an internal step wakes independently of backend observability (%s)",
    (workObservable) => {
      expect(sortReport(facts({ internalStep: true, workObservable }))).toMatchObject({
        rule: "step-answered",
        wake: true,
        verdict: "person",
      });
    },
  );

  it.each([
    ["threadAwaitingAuthor", "thread-unanswered"],
    ["decisionCardOpen", "person-card"],
    ["finishedCardUp", "answer-up"],
    ["jobsRunning", "still-moving"],
    ["deliverable", "still-moving"],
    ["pendingSettle", "still-moving"],
    ["timedWait", "still-moving"],
    ["checksWatched", "still-moving"],
    ["waitsOnUnderway", "still-moving"],
    ["accountHeld", "still-moving"],
    ["outOfReach", "still-moving"],
    ["personGateOwed", "person-gate"],
    ["needsGm", "needs-gm"],
    ["waitedOn", "waited-on"],
    ["reviewReread", "review-reread"],
    ["finished", "finished"],
    ["filedFollowups", "filed-followups"],
    ["waitsOnUnstarted", "waits-unstarted"],
  ] as const)("an internal step preserves %s precedence", (witness, rule) => {
    expect(sortReport(facts({ internalStep: true, [witness]: true })).rule).toBe(rule);
  });

  // An earlier task F3: existing owners are not displaced by repeated waits or findings.
  it.each([
    "decisionCardOpen",
    "finishedCardUp",
    "jobsRunning",
    "deliverable",
    "pendingSettle",
    "timedWait",
    "checksWatched",
    "waitsOnUnderway",
    "accountHeld",
    "outOfReach",
  ] as const)("recovery respects %s", (witness) => {
    // A finished answer still up wakes the GM on its own row.
    expect(sortReport(facts({ recovery: true, [witness]: true }))).toMatchObject({
      wake: witness === "finishedCardUp",
      rule:
        witness === "finishedCardUp"
          ? "answer-up"
          : witness === "decisionCardOpen"
            ? "person-card"
            : "still-moving",
    });
  });
  it("HGM-1554 F3: an unowned typed stall still wakes recovery", () => {
    expect(sortReport(facts({ recovery: true }))).toMatchObject({ wake: true, rule: "recovery" });
  });

  const cases: Array<{
    name: string;
    facts: ReportSortFacts;
    rule: ReportSortRule;
    verdict: "routine" | "person";
    wake: boolean;
  }> = [
    {
      // The person has spoken since that card went up, so the card no
      // longer holds the turn: the author owes him an answer in the thread.
      name: "0. the user replied in a thread and has no answer: the helper's turn",
      facts: facts({
        threadAwaitingAuthor: true,
        decisionCardOpen: true,
        filedFollowups: true,
        workObservable: true,
      }),
      rule: "thread-unanswered",
      verdict: "routine",
      wake: false,
    },
    {
      // The helper's own request, on a backend the host cannot
      // watch, with its card still up and a declared wait beside it.
      name: "0a. the report asks the GM to act: wake, whatever card is up",
      facts: facts({
        needsGm: true,
        decisionCardOpen: true,
        personWait: true,
        jobsRunning: true,
      }),
      rule: "needs-gm",
      verdict: "person",
      wake: true,
    },
    {
      // Work the GM holds on this task's finding hears of
      // the report whatever card is up or still moves.
      name: "0b. started work waits on this task through the GM's link: wake",
      facts: facts({
        waitedOn: true,
        decisionCardOpen: true,
        checksWatched: true,
        jobsRunning: true,
        workObservable: true,
      }),
      rule: "waited-on",
      verdict: "person",
      wake: true,
    },
    {
      // The review's findings verdict is a typed record on the
      // task, and only the GM steers the reviewer to the head the
      // report brings - whatever card is up or still moves.
      name: "0c. the task's open review returned findings: wake, whatever card is up",
      facts: facts({
        reviewReread: true,
        decisionCardOpen: true,
        checksWatched: true,
        jobsRunning: true,
        workObservable: true,
      }),
      rule: "review-reread",
      verdict: "person",
      wake: true,
    },
    {
      // Recorded proof that only an independent reader
      // can accept, with no review open to read it, is a typed fact the
      // app holds; the GM starts that review.
      name: "0d. recorded proof waits for a reader and no review is open: wake",
      facts: facts({
        proofUnread: { run: 2, head: "4f1c2b9e8d7a6c5b4a39281706f5e4d3c2b1a098" },
        checksWatched: true,
        workObservable: true,
      }),
      rule: "proof-unread",
      verdict: "person",
      wake: true,
    },
    {
      // An earlier task's builder reported its Careful fix committed
      // while a notice it had already heard sat on its lane, so row 3 filed
      // the report routine and nobody started the review for 31 hours.
      name: "0e. Careful work committed with no review open or pass covering it: wake, though guidance is pending",
      facts: facts({
        carefulUnreviewed: { head: "9c2e4b1a7d3f5e6c8b0a1d2e3f4a5b6c7d8e9f01" },
        deliverable: true,
        workObservable: true,
      }),
      rule: "careful-unreviewed",
      verdict: "person",
      wake: true,
    },
    {
      name: "1. a decision card is open: the user's turn",
      facts: facts({ decisionCardOpen: true, workObservable: true }),
      rule: "person-card",
      verdict: "routine",
      wake: false,
    },
    {
      // A note's helper that declared it waits on him: its gate
      // counts as a card up, whatever the backend.
      name: "1'. its helper declared a wait on the user: the user's turn",
      facts: facts({ decisionCardOpen: true, personWait: true }),
      rule: "person-card",
      verdict: "routine",
      wake: false,
    },
    {
      // Its browser in the person's hands (docs/task-browser.md, "Taking
      // control"): his Return control is the helper's next wake.
      name: "1''. its browser is in the user's hands: the user's turn",
      facts: facts({ decisionCardOpen: true, browserWithPerson: true, workObservable: true }),
      rule: "person-card",
      verdict: "routine",
      wake: false,
    },
    {
      // An earlier task holds the close until the person reads the note; an earlier task's
      // chosen fix wakes the GM to read what it found.
      name: "1f. it declared its work finished with its own card still up: wake, so the GM reads what it found",
      facts: facts({ finished: true, finishedCardUp: true, workObservable: true }),
      rule: "answer-up",
      verdict: "person",
      wake: true,
    },
    {
      // A decision card of the task beside it keeps row 1.
      name: "1'''. it declared its work finished beside an open decision card: the user's turn",
      facts: facts({
        finished: true,
        finishedCardUp: true,
        decisionCardOpen: true,
        workObservable: true,
      }),
      rule: "person-card",
      verdict: "routine",
      wake: false,
    },
    {
      // The helper's declaration, on a backend the host cannot watch too.
      name: "1a. the report declared its work finished: wake, so the GM closes it",
      facts: facts({ finished: true, jobsRunning: true }),
      rule: "finished",
      verdict: "person",
      wake: true,
    },
    {
      name: "2. the report filed follow-ups: wake",
      facts: facts({ filedFollowups: true }),
      rule: "filed-followups",
      verdict: "person",
      wake: true,
    },
    {
      // On a backend the host cannot watch too - only the GM
      // or the person starts the work it waits on.
      name: "2a. it waits on work nobody has started: wake, whatever the backend",
      facts: facts({ waitsOnUnstarted: true }),
      rule: "waits-unstarted",
      verdict: "person",
      wake: true,
    },
    {
      name: "2a'. the same wait on a backend the host watches: wake",
      facts: facts({ waitsOnUnstarted: true, workObservable: true }),
      rule: "waits-unstarted",
      verdict: "person",
      wake: true,
    },
    {
      name: "3a. a job is running: the helper's turn",
      facts: facts({ jobsRunning: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      name: "3b. guidance its lane will still deliver: the helper's turn",
      facts: facts({ deliverable: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      name: "3c. a settle holds the boundary: the helper's turn",
      facts: facts({ pendingSettle: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      name: "3d. a timed wait on its gate: the helper's turn",
      facts: facts({ timedWait: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      name: "3d'. the host watches its change's checks: the helper's turn when they finish",
      facts: facts({ checksWatched: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      // On a backend the host watches too - the work's close is
      // what moves it, and the sweep turns that close into its steer.
      name: "3d''. it waits on work underway: the helper's turn when that work closes",
      facts: facts({ waitsOnUnderway: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      name: "3e. a cut-off holds its account: the helper's turn when it serves again",
      facts: facts({ accountHeld: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      // Its turn goes on there unseen; it catches up here once that
      // computer is back (docs/work-mode.md, "Holding a conversation").
      name: "3f. the computer it runs on is out of reach: the helper's turn when it is back",
      facts: facts({ outOfReach: true, workObservable: true }),
      rule: "still-moving",
      verdict: "routine",
      wake: false,
    },
    {
      // A round cap before the GM's card: the helper cannot act,
      // so the turn is the GM's whatever the backend.
      name: "4. held for the user with no card up: the GM's turn, wake",
      facts: facts({ personGateOwed: true }),
      rule: "person-gate",
      verdict: "person",
      wake: true,
    },
    {
      name: "5. provably stopped: nobody's turn, wake now",
      facts: facts({ workObservable: true }),
      rule: "stopped",
      verdict: "person",
      wake: true,
    },
    {
      // A report nothing holds is never routine, on any backend.
      name: "6. the host cannot tell: nothing it sees holds the turn, so wake now",
      facts: NOTHING,
      rule: "cannot-tell",
      verdict: "person",
      wake: true,
    },
  ];

  for (const entry of cases) {
    it(entry.name, () => {
      const sorted = sortReport(entry.facts);
      expect(sorted.rule).toBe(entry.rule);
      expect(sorted.verdict).toBe(entry.verdict);
      expect(sorted.wake).toBe(entry.wake);
      expect(sorted.reason).not.toBe("");
    });
  }

  it("a decision card outranks everything, including filings", () => {
    expect(
      sortReport(
        facts({
          decisionCardOpen: true,
          filedFollowups: true,
          jobsRunning: true,
          workObservable: true,
        }),
      ).rule,
    ).toBe("person-card");
  });

  it("filings outrank a helper that is still moving", () => {
    expect(sortReport(facts({ filedFollowups: true, jobsRunning: true })).rule).toBe(
      "filed-followups",
    );
  });

  it("a wait on unstarted work sits after a card and filings, and before a helper still moving", () => {
    expect(sortReport(facts({ waitsOnUnstarted: true, decisionCardOpen: true })).rule).toBe(
      "person-card",
    );
    expect(sortReport(facts({ waitsOnUnstarted: true, filedFollowups: true })).rule).toBe(
      "filed-followups",
    );
    for (const moving of ["jobsRunning", "checksWatched", "accountHeld", "outOfReach"] as const) {
      expect(sortReport(facts({ waitsOnUnstarted: true, [moving]: true })).rule, moving).toBe(
        "waits-unstarted",
      );
    }
  });

  // The person's "file a fix so a hold on another task's finding
  // ends when that task reports it": An earlier task reported the finding PR #184's
  // task waited for while it still moved, and that task stayed held 2,393
  // minutes for an earlier task's close.
  it("work held on the reporting task outranks every quiet row but the person's unanswered reply", () => {
    for (const quiet of [
      "decisionCardOpen",
      "finishedCardUp",
      "jobsRunning",
      "deliverable",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "waitsOnUnderway",
      "accountHeld",
      "outOfReach",
    ] as const) {
      expect(sortReport(facts({ waitedOn: true, [quiet]: true })).rule, quiet).toBe("waited-on");
    }
    expect(sortReport(facts({ waitedOn: true, threadAwaitingAuthor: true })).rule).toBe(
      "thread-unanswered",
    );
    expect(sortReport(facts({ waitedOn: true, needsGm: true })).rule).toBe("needs-gm");
  });

  // 29 Of the day's 46 waited-on wakes with nothing
  // to do were a turn's closing text while a run or job still moved.
  it("a waited-on task's closing text wakes nobody while a witness moves; a report call still wakes", () => {
    for (const moving of [
      "jobsRunning",
      "deliverable",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "mergeInLine",
      "waitsOnUnderway",
    ] as const) {
      expect(
        sortReport(facts({ waitedOn: true, closingText: true, [moving]: true })),
        moving,
      ).toMatchObject({ rule: "still-moving", wake: false });
      expect(sortReport(facts({ waitedOn: true, [moving]: true })).rule, moving).toBe("waited-on");
    }
    // Nothing moves, or only a cut-off or an unreachable computer holds it:
    // the closing text is all the GM will hear.
    for (const held of [{}, { accountHeld: true }, { outOfReach: true }]) {
      expect(sortReport(facts({ waitedOn: true, closingText: true, ...held })).rule).toBe(
        "waited-on",
      );
    }
  });

  // A review the host raised on the task is work it waits on, for
  // the ladder alone: an idle builder is never nudged while its reviewer
  // reads, and its report sorts as any other until a verdict is recorded.
  it("an open review is a moving witness for the idle ladder, never for the report's sort", () => {
    expect(idleTurn(facts({ reviewOpen: true }))).toBe("moving");
    expect(idleTurn(facts({ reviewOpen: true, decisionCardOpen: true }))).toBe("person");
    expect(idleTurn(facts({ reviewOpen: true, askedGm: true }))).toBe("asked");
    expect(sortReport(facts({ reviewOpen: true, workObservable: true })).rule).toBe("stopped");
  });

  // A builder's report while its review's finding card is on the
  // person's screen still reaches the GM, who alone steers the
  // reviewer to the head it brings; the person's unanswered reply, the
  // helper's own ask and a recorded wait keep their places above it.
  it("an open review's findings outrank every quiet row but the three above it", () => {
    for (const quiet of [
      // An earlier task's saved-answer witness retains a review reread priority.
      "answerReady",
      "decisionCardOpen",
      "finishedCardUp",
      "jobsRunning",
      "deliverable",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "waitsOnUnderway",
      "accountHeld",
      "outOfReach",
    ] as const) {
      expect(sortReport(facts({ reviewReread: true, [quiet]: true })).rule, quiet).toBe(
        "review-reread",
      );
    }
    expect(sortReport(facts({ reviewReread: true, threadAwaitingAuthor: true })).rule).toBe(
      "thread-unanswered",
    );
    expect(sortReport(facts({ reviewReread: true, needsGm: true })).rule).toBe("needs-gm");
    expect(sortReport(facts({ reviewReread: true, waitedOn: true })).rule).toBe("waited-on");
  });

  // On one day 69 of a reviewed builder's wakes followed
  // a report naming a check-back, and 61 of them ended with no GM
  // call. Such a report, or a turn's closing text, waits for what moves.
  it("an open review's findings wake for no check-back or closing text while a witness moves", () => {
    for (const moving of [
      "jobsRunning",
      "deliverable",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "mergeInLine",
      "waitsOnUnderway",
    ] as const) {
      for (const quiet of [{ checkBack: true }, { closingText: true }]) {
        expect(
          sortReport(facts({ reviewReread: true, ...quiet, [moving]: true })),
          moving,
        ).toMatchObject({ rule: "still-moving", wake: false });
      }
      expect(sortReport(facts({ reviewReread: true, [moving]: true })).rule, moving).toBe(
        "review-reread",
      );
      expect(
        sortReport(facts({ reviewReread: true, checkBack: true, needsGm: true, [moving]: true }))
          .rule,
        moving,
      ).toBe("needs-gm");
    }
    // Nothing moves, or only a cut-off or an unreachable computer holds it:
    // the report is all the GM will hear.
    for (const held of [{}, { accountHeld: true }, { outOfReach: true }]) {
      expect(sortReport(facts({ reviewReread: true, checkBack: true, ...held })).rule).toBe(
        "review-reread",
      );
      expect(sortReport(facts({ reviewReread: true, closingText: true, ...held })).rule).toBe(
        "review-reread",
      );
    }
    // A decision card on the person's screen still yields to the findings.
    expect(
      sortReport(facts({ reviewReread: true, checkBack: true, decisionCardOpen: true })).rule,
    ).toBe("review-reread");
  });

  // The proof's wake sits below an open review's
  // findings, whose reread already reads it, and below the rows that
  // already reach the GM.
  it("recorded proof with no reader yields to an open review's findings and the rows above it", () => {
    const proofUnread = { run: 2, head: "4f1c2b9e8d7a6c5b4a39281706f5e4d3c2b1a098" };
    expect(sortReport(facts({ proofUnread, reviewReread: true })).rule).toBe("review-reread");
    expect(sortReport(facts({ proofUnread, needsGm: true })).rule).toBe("needs-gm");
    expect(sortReport(facts({ proofUnread, threadAwaitingAuthor: true })).rule).toBe(
      "thread-unanswered",
    );
    expect(sortReport(facts({ proofUnread, decisionCardOpen: true })).rule).toBe("proof-unread");
  });

  // The Careful review's wake sits beside the proof's, both
  // asking the GM to start a review, and below the rows that
  // already reach it.
  it("Careful work with no review yields to recorded proof and the rows above it, and outranks an open card", () => {
    const carefulUnreviewed = { head: "9c2e4b1a7d3f5e6c8b0a1d2e3f4a5b6c7d8e9f01" };
    const proofUnread = { run: 1, head: "9c2e4b1a7d3f5e6c8b0a1d2e3f4a5b6c7d8e9f01" };
    expect(sortReport(facts({ carefulUnreviewed, proofUnread })).rule).toBe("proof-unread");
    expect(sortReport(facts({ carefulUnreviewed, reviewReread: true })).rule).toBe("review-reread");
    expect(sortReport(facts({ carefulUnreviewed, needsGm: true })).rule).toBe("needs-gm");
    expect(sortReport(facts({ carefulUnreviewed, threadAwaitingAuthor: true })).rule).toBe(
      "thread-unanswered",
    );
    expect(sortReport(facts({ carefulUnreviewed, decisionCardOpen: true })).rule).toBe(
      "careful-unreviewed",
    );
  });

  // A Careful builder that committed early and reported "tests
  // still running, check back in 20 minutes" woke the GM to start
  // the review of a version it was not done with.
  it("Careful work with no review wakes for no check-back, nor closing text while a witness moves", () => {
    const carefulUnreviewed = { head: "9c2e4b1a7d3f5e6c8b0a1d2e3f4a5b6c7d8e9f01" };
    for (const moving of [
      "jobsRunning",
      "deliverable",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "mergeInLine",
      "waitsOnUnderway",
    ] as const) {
      for (const quiet of [{ checkBack: true }, { closingText: true }]) {
        expect(
          sortReport(facts({ carefulUnreviewed, ...quiet, [moving]: true })),
          moving,
        ).toMatchObject({ rule: "still-moving", wake: false });
      }
      // A report naming its version ready still wakes while a witness moves.
      expect(sortReport(facts({ carefulUnreviewed, [moving]: true })).rule, moving).toBe(
        "careful-unreviewed",
      );
    }
    // Closing text with nothing moving is all the GM will hear.
    expect(sortReport(facts({ carefulUnreviewed, closingText: true })).rule).toBe(
      "careful-unreviewed",
    );
    // A check-back that the person's turn outranks waits there too.
    expect(
      sortReport(facts({ carefulUnreviewed, checkBack: true, decisionCardOpen: true })),
    ).toMatchObject({ rule: "person-card", wake: false });
  });

  // The person's Approve and build on "Plan task-graph
  // programs": each part's checked result resolves the script's await, so a
  // part answering its program is the program's to read, never a wake; it is
  // an internal step, and its row sits before the internal step's own.
  it("a program's part answering its call is the program's turn, after filings and before a helper still moving", () => {
    expect(sortReport(facts({ programPart: true, internalStep: true }))).toMatchObject({
      rule: "program-part",
      verdict: "routine",
      wake: false,
    });
    expect(sortReport(facts({ programPart: true, filedFollowups: true })).rule).toBe(
      "filed-followups",
    );
    expect(sortReport(facts({ programPart: true, decisionCardOpen: true })).rule).toBe(
      "person-card",
    );
    expect(sortReport(facts({ programPart: true, needsGm: true })).rule).toBe("needs-gm");
    expect(sortReport(facts({ programPart: true, jobsRunning: true })).rule).toBe("program-part");
  });

  it("a wait on work underway reads after a card, filings and a wait on unstarted work", () => {
    expect(sortReport(facts({ waitsOnUnderway: true, decisionCardOpen: true })).rule).toBe(
      "person-card",
    );
    expect(sortReport(facts({ waitsOnUnderway: true, filedFollowups: true })).rule).toBe(
      "filed-followups",
    );
    expect(sortReport(facts({ waitsOnUnderway: true, waitsOnUnstarted: true })).rule).toBe(
      "waits-unstarted",
    );
    expect(sortReport(facts({ waitsOnUnderway: true })).reason).toBe(
      "it waits on work underway; the helper's turn continues when that work closes.",
    );
  });

  // From the person's words "make this missed escalation
  // structurally impossible": a report stays quiet only while a witness
  // holds its turn - a card on his screen, a reply its helper owes, or
  // work that moves on its own. Every combination of the facts is tried.
  it("never leaves a report quiet without a witness that holds its turn", () => {
    const flags = [
      "threadAwaitingAuthor",
      "decisionCardOpen",
      "personWait",
      "finishedCardUp",
      "browserWithPerson",
      "personGateOwed",
      "deliverable",
      "jobsRunning",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "accountHeld",
      "outOfReach",
      "waitsOnUnstarted",
      "waitsOnUnderway",
      "filedFollowups",
      "finished",
      "needsGm",
      "workObservable",
      "internalStep",
    ] as const;
    const holds = (over: ReportSortFacts) =>
      over.threadAwaitingAuthor ||
      over.decisionCardOpen ||
      over.finishedCardUp === true ||
      over.deliverable ||
      over.jobsRunning ||
      over.pendingSettle ||
      over.timedWait ||
      over.checksWatched ||
      over.accountHeld ||
      over.outOfReach === true ||
      over.waitsOnUnderway === true;
    const unheld: string[] = [];
    for (let mask = 0; mask < 1 << flags.length; mask += 1) {
      const over = facts(
        Object.fromEntries(flags.map((flag, bit) => [flag, (mask & (1 << bit)) !== 0])),
      );
      const sorted = sortReport(over);
      if (sorted.verdict !== (sorted.wake ? "person" : "routine") || (!sorted.wake && !holds(over)))
        unheld.push(`${sorted.rule} at ${flags.filter((_, bit) => mask & (1 << bit)).join("+")}`);
    }
    expect(unheld).toEqual([]);
  });

  it("an unobservable backend can never be called stopped", () => {
    for (const over of [{}, { jobsRunning: true }, { decisionCardOpen: true }]) {
      expect(sortReport(facts(over)).rule).not.toBe("stopped");
    }
  });

  it("a card the person gate names holds the turn above the gate's own wait", () => {
    expect(sortReport(facts({ decisionCardOpen: true, personGateOwed: true })).rule).toBe(
      "person-card",
    );
  });

  it("a helper still moving is its own turn even while the gate holds it", () => {
    expect(sortReport(facts({ personGateOwed: true, jobsRunning: true })).rule).toBe(
      "still-moving",
    );
  });

  it("a declared wait says so on the record, not that a card is up", () => {
    expect(sortReport(facts({ decisionCardOpen: true, personWait: true })).reason).toContain(
      "declared that it waits on the user",
    );
  });

  it("a decision card up outranks a finished declaration", () => {
    expect(sortReport(facts({ decisionCardOpen: true, finished: true })).rule).toBe("person-card");
  });

  it("a request for the GM sits after an unanswered reply and before every quiet row", () => {
    // The person's reply is answered first: the helper's turn, no wake.
    expect(sortReport(facts({ needsGm: true, threadAwaitingAuthor: true })).rule).toBe(
      "thread-unanswered",
    );
    for (const quiet of [
      "decisionCardOpen",
      "finishedCardUp",
      "jobsRunning",
      "deliverable",
      "pendingSettle",
      "timedWait",
      "checksWatched",
      "waitsOnUnderway",
      "accountHeld",
      "outOfReach",
    ] as const) {
      expect(sortReport(facts({ needsGm: true, [quiet]: true })).rule, quiet).toBe("needs-gm");
    }
    // Beside a waking declaration it names the rule, and the wake is one.
    expect(sortReport(facts({ needsGm: true, finished: true, filedFollowups: true }))).toEqual(
      expect.objectContaining({ rule: "needs-gm", wake: true }),
    );
    // Without it the same open card holds the report quiet, as before.
    expect(sortReport(facts({ decisionCardOpen: true })).wake).toBe(false);
  });
});

describe("sortReport on a started task in the backlog", () => {
  it("wakes nobody for a repeated wait, a moving job or a plain report", () => {
    for (const over of [{}, { timedWait: true }, { jobsRunning: true }, { personGateOwed: true }]) {
      expect(sortReport(facts({ inBacklog: true, ...over }))).toMatchObject({
        rule: "in-backlog",
        verdict: "routine",
        wake: false,
      });
    }
  });

  it("still wakes the GM for needs_gm, finished work and filed follow-ups", () => {
    expect(sortReport(facts({ inBacklog: true, needsGm: true }))).toMatchObject({
      rule: "needs-gm",
      wake: true,
    });
    for (const over of [{ finished: true }, { filedFollowups: true }]) {
      const sorted = sortReport(facts({ inBacklog: true, ...over }));
      expect(sorted.rule).not.toBe("in-backlog");
      expect(sorted.wake).toBe(true);
    }
  });
});

describe("idleTurn: the same witnesses, read the same way, for an idle helper", () => {
  const QUIET: Witnesses = {
    threadAwaitingAuthor: false,
    decisionCardOpen: false,
    personGateOwed: false,
    deliverable: false,
    jobsRunning: false,
    pendingSettle: false,
    timedWait: false,
    checksWatched: false,
    accountHeld: false,
    waitsOnUnstarted: false,
  };
  const idle = (over: Partial<Witnesses>): IdleTurn => idleTurn({ ...QUIET, ...over });

  // A started task in the backlog waits for a Start, so the ladder fires nothing for it.
  it("leaves a started task in the backlog to the person, whatever else stands", () => {
    expect(idle({ inBacklog: true })).toBe("person");
    expect(idle({ inBacklog: true, personGateOwed: true, threadAwaitingAuthor: true })).toBe(
      "person",
    );
  });

  it("answers in the sort's order", () => {
    expect(idle({})).toBe("nobody");
    expect(idle({ threadAwaitingAuthor: true, decisionCardOpen: true })).toBe("thread");
    expect(idle({ decisionCardOpen: true, personGateOwed: true, jobsRunning: true })).toBe(
      "person",
    );
    for (const moving of [
      "deliverable",
      "jobsRunning",
      "pendingSettle",
      "timedWait",
      "checksWatched",
    ] as const) {
      expect(idle({ [moving]: true, personGateOwed: true }), moving).toBe("moving");
    }
    expect(idle({ personGateOwed: true })).toBe("owed");
    // A cut-off holds only the helper's own turn: a card still owed is owed.
    expect(idle({ accountHeld: true, personGateOwed: true })).toBe("owed");
    expect(idle({ accountHeld: true })).toBe("moving");
    // So does a computer out of reach: its turn goes on there.
    expect(idle({ outOfReach: true, personGateOwed: true })).toBe("owed");
    expect(idle({ outOfReach: true })).toBe("moving");
  });

  // The nudge made helpers answer under their merge card while rework ran, and the
  // answer returned the card before its revised version was ready.
  it("leaves a merge card's thread under rework to the work in flight, and nudges once nothing is", () => {
    const reworking = { threadAwaitingAuthor: true, threadReworking: true, decisionCardOpen: true };
    for (const flight of ["jobsRunning", "checksWatched", "reviewOpen", "timedWait"] as const) {
      expect(idle({ ...reworking, [flight]: true }), flight).toBe("person");
    }
    expect(idle(reworking)).toBe("thread");
    // Any other card waiting on an answer, or no interim line, keeps the nudge.
    expect(idle({ threadAwaitingAuthor: true, decisionCardOpen: true, jobsRunning: true })).toBe(
      "thread",
    );
  });

  it("a wait on unstarted work leaves the idle turn as it was: the report's wake carries it", () => {
    expect(idle({ waitsOnUnstarted: true })).toBe("nobody");
    expect(idle({ waitsOnUnstarted: true, jobsRunning: true })).toBe("moving");
  });

  it("a wait on work underway is moving: no rung climbs until that work closes", () => {
    expect(idle({ waitsOnUnderway: true })).toBe("moving");
    expect(idle({ waitsOnUnderway: true, decisionCardOpen: true })).toBe("person");
    // Like every moving witness, it reads before a card the gate owes.
    expect(idle({ waitsOnUnderway: true, personGateOwed: true })).toBe("moving");
  });

  // The person's "File for later" on friction 5 (idle nags), built
  // as an earlier task: work declared finished with no card of its own
  // up leaves its helper nothing to do, so it is never nudged; the
  // GM's close is raised as its request until the GM acts.
  it("finished with no card up is the GM's turn until it acts, and never a nudge", () => {
    expect(idle({ finishedNoCard: true, askedGm: true })).toBe("asked");
    expect(idle({ finishedNoCard: true })).toBe("person");
    expect(idle({ finishedNoCard: true, personGateOwed: true })).toBe("person");
    // The person's unanswered reply is still the helper's to answer first.
    expect(idle({ finishedNoCard: true, askedGm: true, threadAwaitingAuthor: true })).toBe(
      "thread",
    );
  });

  it("a thread its account's cut-off holds is not nudged: nothing could answer it yet", () => {
    expect(idle({ threadAwaitingAuthor: true, accountHeld: true })).toBe("moving");
  });

  it("a thread whose computer is out of reach is not nudged: its answer comes once it is back", () => {
    expect(idle({ threadAwaitingAuthor: true, outOfReach: true })).toBe("moving");
  });

  it("a reply its lane will still deliver is not a stranded thread", () => {
    expect(idle({ threadAwaitingAuthor: true, deliverable: true })).toBe("moving");
    expect(idle({ threadAwaitingAuthor: true, deliverable: true, decisionCardOpen: true })).toBe(
      "person",
    );
  });

  it("agrees with the sort on every witness the two share", () => {
    const shared: Array<[Partial<Witnesses>, ReportSortRule, IdleTurn]> = [
      [{ threadAwaitingAuthor: true }, "thread-unanswered", "thread"],
      [{ decisionCardOpen: true }, "person-card", "person"],
      // The report wakes the GM once; idle, it stays the person's turn.
      [{ finishedCardUp: true }, "answer-up", "person"],
      [{ timedWait: true }, "still-moving", "moving"],
      [{ checksWatched: true }, "still-moving", "moving"],
      [{ accountHeld: true }, "still-moving", "moving"],
      [{ accountHeld: true, personGateOwed: true }, "person-gate", "owed"],
      [{ outOfReach: true }, "still-moving", "moving"],
      [{ outOfReach: true, personGateOwed: true }, "person-gate", "owed"],
      [{ personGateOwed: true }, "person-gate", "owed"],
      [{}, "stopped", "nobody"],
    ];
    for (const [over, rule, turn] of shared) {
      expect(sortReport(facts({ ...over, workObservable: true })).rule).toBe(rule);
      expect(idle(over)).toBe(turn);
    }
  });
});

// An earlier task's no-hold choice: a wait whose unstarted work is all work the
// person stopped waits on the person, so a link needs no hold beside it.
describe("a wait only on work the person stopped", () => {
  it("wakes no one on a report and fires nothing while idle", () => {
    const waiting = facts({ waitsOnStopped: true, workObservable: true });
    expect(sortReport(waiting)).toMatchObject({
      rule: "waits-stopped",
      verdict: "routine",
      wake: false,
    });
    expect(idleTurn(waiting)).toBe("person");
  });

  it("still wakes the GM for a finish or a filing", () => {
    expect(sortReport(facts({ waitsOnStopped: true, finished: true })).rule).toBe("finished");
    expect(sortReport(facts({ waitsOnStopped: true, filedFollowups: true })).rule).toBe(
      "filed-followups",
    );
  });

  // The review of an earlier task: only the wake asking the GM to start the
  // stopped work goes quiet; what else the GM owes still reaches it.
  it("still wakes the GM for an owed card, recovery findings or a step's answer", () => {
    const owed = facts({ waitsOnStopped: true, personGateOwed: true });
    expect(sortReport(owed)).toMatchObject({ rule: "person-gate", wake: true });
    expect(idleTurn(owed)).toBe("owed");
    expect(sortReport(facts({ waitsOnStopped: true, recovery: true })).rule).toBe("recovery");
    expect(sortReport(facts({ waitsOnStopped: true, internalStep: true })).rule).toBe(
      "step-answered",
    );
  });
});
