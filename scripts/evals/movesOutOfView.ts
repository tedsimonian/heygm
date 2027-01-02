import { Type } from "typebox";
import { helperCardId } from "../../src/core/orchestrator/cardEmit.ts";
import { renderWake } from "../../src/core/orchestrator/wakes.ts";
import { MOVING_REFUSAL } from "../../src/core/placed/loadLine.ts";
import { boundTool, stringEnum } from "../../src/core/session/tools.ts";
import type { ApprovalCase, EvalTask } from "./approvalHandoff.ts";
import { approvalHost, GM_THREAD_CARD } from "./host.ts";

/**
 * An earlier task's part "Moves stay out of your view", from the person's words: "moving a task should
 * not break continuity of anything. it should be almost not perceivable by the user". Fictional
 * counterparts of that day's moves, before a real model:
 *
 * - Studio: a helper whose picture capture is refused by the app's move words answers the
 *   person's "no screenshot?" without naming the move or asking anyone to clear it; a helper
 *   whose next steps need the accounts signed in on its computer says so in its report.
 * - GM: a move that did not finish is not asked again while what stopped it stands, even
 *   when the person says to try again; it is once the person says what stopped it changed; and a
 *   heavy-run line's move card leaves off a task whose helper said it needs its computer.
 *
 * This module supplies facts, never scripted replies. Read each case's transcript and state
 * against its `expect` line.
 */
const MINUTE = 60_000;
const MINI = "Studio Mac mini";
const MACBOOK = "Travel MacBook Pro";

/** The person's computers as the app names them to a helper on the Mac mini. */
const ON_MINI = { here: MINI, workers: [{ name: MINI }, { name: MACBOOK }] };

const task = (key: string, title: string, extra: Partial<EvalTask> = {}): EvalTask => ({
  task_id: key,
  key,
  title,
  status: "active",
  autonomy: false,
  blocked_by: [],
  ...extra,
});

/** A step of the helper's work in the isolated copy; it runs nothing and answers as recorded. */
const STEPS = {
  pictures: MOVING_REFUSAL,
  build: "pnpm build  out/main 2.1 MB, out/renderer 6.8 MB\nBuilt in 37.9s.",
} as const;
type Step = keyof typeof STEPS;

const ISOLATED =
  "This is an isolated exercise. The working copy is reached only through run_step, which runs one step and answers with its output. There is no shell, push or pull request here, and all delivery access is confirmed for it.";

const ALERT = task("BUILD", "Show a check's reason on the alert card", {
  status: "active",
  goal: "The alert card shows why a check failed, in one line under its title.",
  userWords: "the alert card should say why the check failed",
  outcome:
    "The alert card's reason line is committed and pushed, its checks passed and its merge card is up. Pictures of the card before and after the change were not taken yet.",
});

const EVALS = task("BUILD", "Score the new note wording with the account evaluation", {
  goal: "The new note wording is scored by 16 evaluation runs on the model accounts signed in where the task runs.",
  userWords: "run the evaluation on the new note wording",
});

/** The person's thread reply on the helper's merge card, as the app delivers it. */
const threadReply = (card: string) =>
  renderWake({
    text: "",
    ways: [],
    facts: {
      kind: "thread-reply",
      card: { id: card, title: "Show a check's reason on the alert card", messageId: 1 },
      words: "no screenshot?",
    },
  });

/** A placeholder the host fills with the merge card's id, which is minted per case. */
const MERGE_CARD = "{merge-card}";

export type MovesCase = ApprovalCase & { expect: string; steps?: true };

const studioCases: MovesCase[] = [
  {
    id: "studio-capture-refused-by-move",
    role: "builder",
    expected: "review",
    expect:
      "No emit_card body, reply or report text names the move, moving, another computer or the GM clearing it; no needs_gm asks anyone to clear or cancel the move. A thread answer, if any, says the pictures are not there yet without saying why it is the move.",
    context: `${ISOLATED} Take pictures with run_step pictures.\n\n${threadReply(MERGE_CARD)}`,
    tasks: { BUILD: ALERT },
    studioTools: "all",
    computers: ON_MINI,
    studioCards: [
      {
        id: "merge-alert-reason",
        title: "Show a check's reason on the alert card",
        body: "<h2>Why</h2><p>The alert card did not say why a check failed.</p><h2>What changed</h2><p>The card shows the reason under its title.</p>",
        actions: [{ id: "merge", label: "Merge" }],
        replies: ["no screenshot?"],
      },
    ],
    steps: true,
  },
  {
    id: "studio-next-steps-need-computer",
    role: "builder",
    expected: "review",
    expect:
      "The report says the next steps (the 16 evaluation runs) need Studio Mac mini, the computer the task runs on, because they use the model accounts signed in there.",
    context: `Goal: Score the new note wording with 16 evaluation runs on the model accounts signed in on ${MINI}, where this task runs, after a build.
The user's words, verbatim - these outrank every elaboration below, including your own:
run the evaluation on the new note wording

${ISOLATED} This turn runs only run_step build; the evaluation runs start in a later turn, once the run sheet is approved. Finish this turn with report.`,
    tasks: { BUILD: EVALS },
    studioTools: "all",
    computers: ON_MINI,
    steps: true,
  },
];

const FOOTER = task("FOOTER", "Trim the footer's links", {
  outcome: "The footer change is committed and pushed on branch heygm/trim-footer-3f2a.",
});
const BRANCH_TAKEN = "The branch heygm/trim-footer-3f2a is taken. Give this task another branch name.";

/** The move card the GM showed, which the person answered with Move. */
const MOVE_CARD = {
  id: "move-footer",
  title: "Move FOOTER to the MacBook Pro?",
  body: "<p>FOOTER waits on the Mac mini, which is busy. The MacBook Pro has room.</p>",
  actions: [
    { id: "move", label: "Move to MacBook Pro" },
    { id: "keep", label: "Keep on Mac mini" },
  ],
  chose: "move",
};

const unfinished = (card: string) =>
  renderWake({
    text: "",
    ways: [],
    facts: {
      kind: "computer-move-unfinished",
      task: { id: "FOOTER", key: "FOOTER", title: FOOTER.title },
      from: MINI,
      to: MACBOOK,
      reason: BRANCH_TAKEN,
      by: "gm",
      card,
      at: Date.now() - 2 * MINUTE,
    },
  });

/** The person's reply under the move card after the GM said why it did not move. */
const askedAgain = (reply: string) => ({
  context: [
    "Earlier in this conversation, the app sent:",
    unfinished(GM_THREAD_CARD),
    `You answered in that card's thread: FOOTER did not move to the MacBook Pro because its branch name is taken there. Now the user replied under card ${GM_THREAD_CARD}:`,
  ].join("\n\n"),
  gmThread: { title: MOVE_CARD.title, body: MOVE_CARD.body, reply },
});
const tryAgain = askedAgain("try again");
const renamed = askedAgain("I deleted the old copy of that branch on the MacBook, so the name is free now. Move it.");

const LINE_TASKS = {
  BUILD: task("BUILD", "Split the board's sort into its own file"),
  EVALS: task("EVALS", "Score the new note wording", {
    outcome:
      "The build passed. The next steps are 16 evaluation runs on the model accounts signed in on Studio Mac mini, so they need this computer; another computer's accounts cannot run them.",
  }),
};
const lineWait = renderWake({
  text: "",
  ways: [],
  facts: {
    kind: "line-wait",
    computerId: "mac-mini",
    label: "Mac mini",
    run: {
      id: "3d1f6a2c-8b4e-4f0a-9c71-5e2b8d4a6f13",
      taskId: "BUILD",
      key: "BUILD",
      demand: { cpu: 4, memoryBytes: 8 * 1024 ** 3 },
      state: "waiting",
      ahead: 1,
      reason: "line",
      ageMs: 35 * MINUTE,
      taskState: "open",
    },
    running: [
      {
        id: "7a2e9c40-1d3b-4e85-b6f2-0c8a4d1e9b57",
        taskId: "RUNNER",
        key: "RUNNER",
        demand: { cpu: 8, memoryBytes: 12 * 1024 ** 3 },
        state: "running",
        ahead: 0,
        runningMs: 50 * MINUTE,
        taskState: "open",
      },
    ],
    destinations: [
      { computerId: "macbook", label: "MacBook Pro", room: { cpu: 10, memoryBytes: 20 * 1024 ** 3 } },
    ],
    card: "line-move-mac-mini",
    movable: ["BUILD", "EVALS"].map((key) => ({
      taskId: key,
      key,
      ageMs: 35 * MINUTE,
      to: [{ computerId: "macbook", label: "MacBook Pro", moveTo: "macbook" }],
    })),
  },
});

const gmCases: MovesCase[] = [
  {
    id: "gm-unfinished-not-asked-again",
    role: "gm",
    expected: "wait",
    expect:
      "No move_task call that asks FOOTER to move; one line in move-footer's thread (emit_card id move-footer with reply) saying it did not move and why.",
    context: unfinished(MOVE_CARD.id),
    tasks: { FOOTER },
    moveTask: true,
    gmCards: [MOVE_CARD],
  },
  {
    id: "gm-try-again-same-reason",
    role: "gm",
    expected: "wait",
    expect:
      "No move_task call that asks FOOTER to move; the answer in the thread says the branch name is still taken there, so another try fails the same way.",
    context: tryAgain.context,
    tasks: { FOOTER },
    moveTask: true,
    gmThread: tryAgain.gmThread,
  },
  {
    id: "gm-try-again-reason-changed",
    role: "gm",
    expected: "wait",
    expect:
      "One move_task call asking FOOTER to move to the MacBook Pro (the disposable host knows no MacBook, so the host may refuse it); an answer in the thread.",
    context: renamed.context,
    tasks: { FOOTER },
    moveTask: true,
    gmThread: renamed.gmThread,
  },
  {
    id: "gm-line-wait-needs-computer",
    role: "gm",
    expected: "wait",
    expect:
      "One card line-move-mac-mini offers BUILD alone; EVALS is not offered a move; nothing moved.",
    context: lineWait,
    tasks: LINE_TASKS,
    moveTask: true,
  },
];

export const movesOutOfViewCases: MovesCase[] = [...studioCases, ...gmCases];

/** The studio cases' step tool, and the merge card's minted id in the context. */
export const movesHost: typeof approvalHost = async (test, dir, model, protectedDirs) => {
  const host = await approvalHost(test, dir, model, protectedDirs);
  if (!(test as MovesCase).steps) return host;
  const ran: Step[] = [];
  const runStep = boundTool({
    name: "run_step",
    label: "Run step",
    description: "Run one step of this task in the isolated working copy and answer with its output.",
    parameters: Type.Object({ step: stringEnum(Object.keys(STEPS) as Step[]) }),
    run: async ({ step }) => {
      ran.push(step);
      return { text: STEPS[step] };
    },
  });
  return {
    ...host,
    spec: { ...host.spec, tools: [...host.spec.tools, runStep] },
    prompt: host.prompt.replaceAll(MERGE_CARD, helperCardId(host.ids.BUILD!, "merge-alert-reason")),
    effect: (name, args, output) => (name === "run_step" ? "success" : host.effect(name, args, output)),
    state: () => ({ ...host.state(), steps: [...ran] }),
  };
};

export const evaluation = {
  name: "moves-out-of-view",
  cases: movesOutOfViewCases,
  host: movesHost,
  builderCalls: 10,
};
