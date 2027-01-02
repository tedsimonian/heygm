/**
 * What counts as the person asking work to wait, served wherever the
 * GM is told when to record `person_stop` (#1466): `create_task`'s
 * `start_policy` and each wake that names the stop. A GM served
 * commands reads a field's description only through help, so the wakes
 * carry the same words. A declines click with no words changes nothing
 * about the work (docs/report-sort.md, "The next-move check"), so a stop
 * recorded on one would silence begun work for good.
 */
// i18n-exempt: served to the GM's model, never shown to a person
export const PERSON_WAIT_WORDS =
  "Only the user's words, or a card choice that says to keep it waiting, ask work to wait: a Not now or other declines choice with no words of theirs is no pause.";
