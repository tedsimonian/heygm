/**
 * The app's old names for the people it speaks of, beside a word only those
 * people do: "the captain asked", "the first mate's approval". The person
 * reads "you" and "the GM" (`src/core/prompts/cardContract.ts`), and a small
 * model copies the old name from a field such as `captain_words`. A game may
 * have a captain of its own, so the name alone is never refused, and the
 * refusal says how to name a character.
 */
const OLD_NAME =
  /\bthe (captain|first mate|crewmate)(?:['’]s (?:ask|request|words|approval|answer|choice|direction|yes)\b| (?:has |had )?(?:asked|asks|wanted|wants|requested|requests|approved|approves|chose|picked|decided)\b)/i;

// i18n-exempt: refusals served to the GM and helpers, which stay English
const SAY: Record<string, string> = {
  captain: '"you" ("you asked")',
  "first mate": '"the GM"',
  crewmate: 'its kind of work ("the art guy"), or "the random guy"',
};

/** What a card's body holds and does not say: a map's data is a project's own file, copied and not written. */
const DATA_BLOCK = /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;

/** Why these words cannot go to the person, or undefined. `text` may be HTML. */
export function oldNameRefusal(text: string): string | undefined {
  const found = OLD_NAME.exec(
    text
      .replace(DATA_BLOCK, " ")
      .replace(/<[^>]*>/g, "")
      .replace(/\s+/g, " "),
  );
  if (!found) return undefined;
  const name = (found[1] ?? "").toLowerCase();
  // i18n-exempt: a refusal served to the GM and helpers, which stays English
  return `it says "${found[0]}", an inside name the user never sees: write ${SAY[name]}. If this is a character in the game, use the character's own name.`;
}
