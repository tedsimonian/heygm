/**
 * Words the agents' texts used before the GM and its helpers had their names.
 * Sessions, records and refusals saved then still hold them and are read the
 * same way. Nothing writes them, and no person is shown one.
 */
// i18n-exempt: read back from saved work, never shown to a person
export const OLDER_PROMPT_OPENINGS = [
  // i18n-exempt: read back from saved work, never shown to a person
  "You are the first mate aboard HeyGM",
  // i18n-exempt: read back from saved work, never shown to a person
  "You are a crewmate: a background worker aboard HeyGM",
] as const;

// i18n-exempt: read back from saved work, never shown to a person
export const OLDER_GM_NAME = "First mate";

/** A text an older version wrote, in the words this one writes. */
export function inTodaysWords(text: string): string {
  // i18n-exempt: read back from saved work, never shown to a person
  const person = "the user";
  return text
    .replace(/\bthe captain\b/g, person)
    .replace(/^The captain\b/, `T${person.slice(1)}`)
    .replace(/\bcrewmate\b/g, "helper")
    .replace(/\bFirst mate\b/g, "GM");
}
