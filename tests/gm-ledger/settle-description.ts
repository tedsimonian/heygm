import type { LedgerEntry } from "../helpers/gmLedger";

export default [
  // An earlier task brings main back inside the budget: settle_task's description drops what the core says.
  {
    rule: "closing the user's settle card keeps its idle task, which stays resumable",
    home: "core",
    says: "nothing parks or returns on its own, and closing a card is keep.",
  },
] satisfies LedgerEntry[];
