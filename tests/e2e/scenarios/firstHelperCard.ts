import type { Scenario } from "../mockProvider";

/** The ask's marker, in the title the GM gives its helper. */
export const FIRST_HELPER_ASK = "fix the readme typo";
export const FIRST_HELPER_CARD_TITLE = "The readme typo is fixed";

/**
 * A new person's first helper (docs/first-launch.md, "The first
 * helper's note"): its first card, a choice, is held until the journey
 * lets it go (`releaseThreadAnswer`), so the journey reads the note before
 * the card arrives and lets the note step aside.
 */
export const firstHelperCard: Scenario = () => (request) => {
  if (request.isGm || !request.wantsStream) return undefined;
  if (!request.body.includes(FIRST_HELPER_ASK)) return undefined;
  if (request.hasToolResults) return { text: "done" };
  return {
    threadHeld: [
      {
        name: "emit_card",
        args: {
          title: FIRST_HELPER_CARD_TITLE,
          body: "<p>The first line of the readme said Welcom. It now says Welcome.</p>",
          actions: [
            { id: "keep-it", label: "Keep the fix", default: true },
            { id: "undo-it", label: "Undo it" },
          ],
        },
      },
      { name: "report", args: { text: "The readme typo is fixed; the card asks to keep it." } },
    ],
  };
};
