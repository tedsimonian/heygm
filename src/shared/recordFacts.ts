/**
 * Stable identities for the task record's detail facts (`data-record-fact`).
 * Labels are presentation vocabulary, never the identity a reader selects.
 */
export type RecordFact =
  | "deliverable"
  | "helper"
  | "project"
  | "branch"
  | "into"
  | "delivery"
  | "merging"
  | "care"
  | "runs-on"
  | "decision-cards"
  | "computer-choice"
  | "personal"
  | "parent"
  | "blocked-by"
  | "blocks"
  | "children";
