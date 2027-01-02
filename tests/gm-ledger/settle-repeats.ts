import type { LedgerEntry } from "../helpers/gmLedger";

export default [
  // An earlier task's closing sentence: settle_task and the core no longer restate each other.
  {
    rule: "a settle names the task id from studio_status",
    home: { tool: "settle_task" },
    says: "Use studio_status to pick the task id; never guess among several matches.",
  },
  {
    rule: "a settle refused for open children runs its ways out, keeping them planned on the user's choice",
    home: "core",
    says: "a merge that keeps a task's open children planned is settle merge with proceed_with_open",
  },
  {
    rule: "proceed_with_open settles and keeps open children planned",
    home: { tool: "settle_task", parameter: "proceed_with_open" },
    says: "Settle and keep open children planned, after the user chose",
  },
] satisfies LedgerEntry[];
