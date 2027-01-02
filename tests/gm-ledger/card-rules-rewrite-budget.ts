import type { LedgerEntry } from "../helpers/gmLedger";

export default [
  // An earlier task's trim, the person's choice to keep the card rules rewrite inside the budget.
  {
    rule: "a note is never an unasked FYI",
    home: "core",
    says: "or the user cannot move forward without seeing that fact.",
  },
  {
    rule: "an option that gets nothing the recommended one does not is left out",
    home: "prompt",
    says: "it gets something the others do not and gives something up",
  },
  {
    rule: "a dismissed card is not a choice",
    home: "core",
    says: "nothing parks or returns on its own, and closing a card is keep.",
  },
] satisfies LedgerEntry[];
