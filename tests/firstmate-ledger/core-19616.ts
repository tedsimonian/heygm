import type { LedgerEntry } from "../helpers/firstmateLedger";

export default [
  // Taken out of the core at 19,616 (FI3-1805), where a tool or the core's
  // own rules already say it.
  {
    rule: "an escalation spawn replaces the rejected attempt a tier up",
    home: { tool: "spawn_crewmate", parameter: "shape" },
    says: "The host stops that attempt, keeps its branch and report, and runs this one a tier up.",
  },
  {
    rule: "a helper's card is a thread with that helper",
    home: "core",
    says: "What the user types under a helper's card reaches that helper directly",
  },
  {
    rule: "the fleet is the GM's to operate",
    home: "core",
    says: "operate - fleet and self management: repositories, schedules, notes, and the user's own surfaces. Do it now with your tools",
  },
] satisfies LedgerEntry[];
