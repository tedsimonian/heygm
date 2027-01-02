import { validationVerdictSchema } from "@shared/liveValidation";
import type { LiveValidationSummary } from "@shared/liveValidationSummary";
import type { AuthorCarefulRecord } from "@shared/mergeReview";

/**
 * The Careful record on a reviewed task's github.com pull request
 * (docs/forge.md, "The Careful record"): one hidden line a project's own
 * check can read, holding the version and each step completed there.
 */
export const CAREFUL_RECORD_PREFIX = "<!-- heygm-careful-record:v1 ";
const RECORD_CLOSING = " -->";
/** Readable, but no longer the marker a check looks for first. */
const ESCAPED_PREFIX = "<!-- heygm-careful-record\\:v1 ";

/**
 * The three steps the check requires, each completed from the review and live-proof records at `head`, whatever the care's name.
 * It is an HTML comment whose body is JSON, so a pull request shows none of it and a check can parse it.
 */
export function carefulRecordSection(head: string, validation?: LiveValidationSummary): string {
  const record = {
    head_sha: head,
    steps: ["review", "test", "document"].map((step) => ({ step, status: "completed" })),
    producer: "heygm",
    ...(validation?.verdict
      ? {
          live_validation: {
            verdict: validation.verdict,
            live: validation.live ?? 0,
            total: validation.total ?? 0,
          },
        }
      : {}),
  };
  return `${CAREFUL_RECORD_PREFIX}${JSON.stringify(record)}${RECORD_CLOSING}`;
}

/** Make another writer's record inert, so the check reads only the app's own. */
export function neutralizeCarefulRecord(text: string): string {
  return text.replaceAll(CAREFUL_RECORD_PREFIX, ESCAPED_PREFIX);
}

const REQUIRED_STEPS = ["review", "test", "document"] as const;
const FULL_COMMIT = /^[0-9a-f]{40}$/;
const isCount = (value: unknown): value is number =>
  typeof value === "number" && Number.isSafeInteger(value) && value >= 0;

/**
 * The HeyGM Careful record in someone else's pull request description,
 * read this way:
 * the first record, which must parse, name `producer`
 * heygm, a 40-character head and its live validation's verdict and
 * counts, and mark review, test and document completed, a later entry for a
 * step replacing an earlier one. Only those typed fields are kept, and the
 * verdict only when it is one HeyGM writes, since it is the author's text.
 * Undefined for any other description, another tool's record included.
 */
export function readCarefulRecord(description: string): AuthorCarefulRecord | undefined {
  const start = description.indexOf(CAREFUL_RECORD_PREFIX);
  if (start < 0) return undefined;
  const from = start + CAREFUL_RECORD_PREFIX.length;
  const end = description.indexOf(RECORD_CLOSING, from);
  if (end < 0) return undefined;
  let record: unknown;
  try {
    record = JSON.parse(description.slice(from, end));
  } catch {
    return undefined;
  }
  if (!record || typeof record !== "object" || Array.isArray(record)) return undefined;
  const {
    head_sha: head,
    steps,
    producer,
    live_validation: live,
  } = record as Record<string, unknown>;
  if (producer !== "heygm" || typeof head !== "string" || !FULL_COMMIT.test(head)) return undefined;
  if (!Array.isArray(steps) || !live || typeof live !== "object") return undefined;
  const statuses = new Map<string, unknown>();
  for (const item of steps) {
    if (!item || typeof item !== "object" || typeof item.step !== "string") return undefined;
    statuses.set(item.step, item.status);
  }
  if (REQUIRED_STEPS.some((step) => statuses.get(step) !== "completed")) return undefined;
  const { verdict, live: passed, total } = live as Record<string, unknown>;
  const kept = validationVerdictSchema.safeParse(verdict);
  if (!kept.success || !isCount(passed) || !isCount(total) || passed > total) return undefined;
  return { head, liveValidation: { verdict: kept.data, live: passed, total } };
}
