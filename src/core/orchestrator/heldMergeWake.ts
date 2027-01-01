import { HELD_MERGE_GUIDE } from "../prompts/heldMergeGuide";

export type HeldMergeFact = {
  issuer: "autonomy" | "direction";
  heldNote: string;
  head: string;
  checks?: "red";
};

export function heldMergeWords(held: HeldMergeFact | undefined): string {
  if (!held) return "";
  // i18n-exempt: the first mate’s wake, not the card
  if (held.issuer === "direction")
    return ` A standing direction, not a user click, approved ${held.head}. Its story note ${held.heldNote} is off the stack until the merge completes. A new commit requires a new decision. If only the user can pass the hold, have the helper ask first on the merge offer for that version.`;
  // i18n-exempt: wake facts for the first mate, not the card's words
  return ` Autonomy approved ${held.head}, not the user. Its story note ${held.heldNote} is held off the user's stack.${held.checks === "red" ? " The recorded checks for that version are red." : ""} ${HELD_MERGE_GUIDE}`;
}
