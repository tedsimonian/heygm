import type { LedgerEntry } from "../helpers/gmLedger";

export default [
  // An earlier task makes room for the quit rule by saying two rules once.
  {
    rule: "an emote never stands in for a required card or work",
    home: "core",
    says: "use it only as fitting visual acknowledgement, never instead of a required card or action",
  },
  {
    rule: "lifecycle control goes through interrupt_helper, never a steer",
    home: { tool: "interrupt_helper" },
    says: "Never send lifecycle instructions as steer text.",
  },
] satisfies LedgerEntry[];
