import type { WakeFacts } from "../../src/core/orchestrator/wakes";
import {
  helperOwesCompletionRefusal,
  NOTE_NAMES_TASK_REFUSAL,
  steerNotAnswerRefusal,
} from "../../src/core/pi/cardLint";
import type { GmGuideName } from "../../src/core/prompts/gmGuides";

/**
 * Where a rule the trim removed from one text is still said. `rule` names
 * what the removed sentence governed; `home` is the text it is still served
 * in - the GM's fixed context, a guide it reads whole when the
 * guide's moment comes, the wake it arises on, the refusal
 * that answers the call breaking it - and
 * `says` the words that carry it there.
 */
export type Home =
  | "prompt"
  | "core"
  | "authoring"
  | "replies"
  | "handoff"
  | "sequences"
  | { guide: GmGuideName }
  | { wake: keyof typeof WAKES }
  | { refusal: keyof typeof REFUSALS }
  | { tool: string; parameter?: string };

const BUILDER = { id: "t1", title: "Fix the pin" };
const REVIEW = { id: "r1", title: "Review: Fix the pin" };
const verdictFacts = (): WakeFacts => ({
  kind: "review-verdict",
  task: REVIEW,
  builder: BUILDER,
  helper: "helper 2",
  verdict: "findings",
  excerpt: "verdict: findings",
  cards: [],
});

const LINE_WAIT = {
  kind: "line-wait",
  computerId: "mac-mini",
  label: "Mac mini",
  card: "line-move-mac-mini",
  movable: [
    {
      taskId: BUILDER.id,
      key: "HGM-2413",
      ageMs: 1_800_000,
      to: [{ computerId: null, label: "This computer", moveTo: "this-mac" }],
    },
  ],
} satisfies WakeFacts;

/** The wakes a ledger rule lives on, as the host serves them (an earlier task cut C). */
export const WAKES = {
  findings: verdictFacts(),
  "line wait": LINE_WAIT,
  // Session audit finding E: the fixer preamble now reaches the builder directly.
  "builder findings": {
    kind: "review-handoff",
    from: REVIEW.id,
    head: "0123456789abcdef0123456789abcdef01234567",
    stage: "fix",
    excerpt: "The read races its flush.",
    findings: ["F1 error await the flush - auto-fix"],
  },
  "builder report": {
    kind: "report",
    task: BUILDER,
    helper: "helper 1",
    excerpt: "Fixed F1.",
    filed: [],
    cards: [],
    review: { key: "PI3-9", verdict: "findings", head: "0123456789ab", returned: "returned" },
  },
  "reviewer acknowledgment": {
    kind: "review-unstated",
    task: REVIEW,
    builder: BUILDER,
    helper: "helper 2",
    excerpt: "Standing by.",
  },
  pass: {
    kind: "review-handoff",
    from: "PI3-9",
    head: "0123456789abcdef0123456789abcdef01234567",
    stage: "ship",
    excerpt: "verdict: pass",
  },
  // The wakes that carry what the core no longer repeats.
  "user start": {
    kind: "person-start",
    task: { ...BUILDER, key: "PI3-8" },
    move: "start",
    at: 0,
  },
  "user queue": {
    kind: "person-start",
    task: { ...BUILDER, key: "PI3-8" },
    move: "queue",
    at: 0,
  },
  // A plan, part queued-start-go: the ready sweep's first start asks for the go.
  "ready start": {
    kind: "ready-start",
    task: { ...BUILDER, key: "PI3-8" },
    at: 0,
  },
  "ci cap": { kind: "ci-cap", task: BUILDER, rounds: 3, cap: 3, head: "0123456789ab" },
  // An approved plan, piece P: the one ask to confirm the directions
  // saved before heard marks were kept.
  "directions to confirm": { kind: "directions-to-confirm", directions: ["d:squash-merges"] },
  // Since the trim that followed the direction-text trim, these wakes alone say what
  // update_task unstick and correction_case's offer fields carry.
  "provider stuck": {
    kind: "provider-stuck",
    task: BUILDER,
    helper: "helper 61",
    key: "HGM-3570",
    error: "Bad Request",
    since: Date.UTC(2026, 10, 11, 0, 55),
    refusals: 3,
    moveTo: "Claude Opus 5.5",
    provider: "OpenAI",
  },
  "flagged correction": {
    kind: "correction-review",
    inputId: 1,
    source: { key: "ask:source-one", kind: "composer", askId: "source-one", at: 1_000 },
  },
  // This wake alone says whose card asks what update_task person_part records.
  "next move": {
    kind: "next-move",
    task: BUILDER,
    key: "PI3-8",
    stands: "on-request",
    begun: { why: "part", task: { id: "p1", key: "PI3-7", title: "Steady the pins" } },
    standingMs: 3_600_000,
    wake: 1,
    repeatMs: 1_800_000,
  },
} satisfies Record<string, WakeFacts>;

/**
 * The refusals that hold an enforced rule, served when a call breaks it
 * (a rule the host enforces is said once, as its refusal's text).
 */
export const REFUSALS = {
  "a note naming a task": NOTE_NAMES_TASK_REFUSAL,
  "a second card beside a helper's": steerNotAnswerRefusal(BUILDER.id, {
    id: "card-t1",
    title: "Fixed the pin",
  }),
  "a merge card its helper owes": helperOwesCompletionRefusal(BUILDER.id),
};

/** One moved rule: what it governed, the text that still serves it and the words that carry it. */
export type LedgerEntry = { rule: string; home: Home; says: string };
