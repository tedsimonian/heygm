import { type HoldOverride, reviewerOverrideWords, standingOverrideWords } from "./holds";

/**
 * A yes the person gave on a helper's own card (an earlier task,
 * `docs/delivery-rigor.md` "What the person already allowed"): their own
 * click on the action the helper marked with what a yes covers
 * (`emit_card.allows`), or, an earlier task, on the approval of a check's own card
 * (`emit_card.validation_request`). The app keeps the words and never reads
 * them: the agent that reads the record judges whether a later ask falls
 * inside it.
 */
export type PersonAllowance = {
  /** The person's click as words: the button, its card, and anything they wrote beside it (`choiceWords`). */
  words: string;
  /** What the yes covers, as its card said it: the helper's words, or a check's declared resources and cost (`checkYesCovers`). */
  covers: string;
  card: string;
  at: number;
  /**
   * The action key of a call the action gate stopped, when the card's yes
   * named one (`allows.gate`, docs/action-gate.md, "The person's yes"):
   * that exact call may run once.
   */
  gate?: string;
  /** When that call ran on this yes; a used yes lets no later call run. */
  gateUsed?: number;
};

/** A helper's card whose action, once the person clicks it, records a yes covering `covers`. */
export type AllowanceOffer = {
  card: string;
  /** The card's offer the yes was declared on; a click on another offer records nothing. */
  offer: string;
  action: string;
  covers: string;
  /** The stopped call's action key the yes lets run once. */
  gate?: string;
};

/**
 * What the host keeps of a card's marked yes shown on `offer`, when there
 * are both: a `gate` key ties it to the one stopped call it lets run
 * (docs/action-gate.md, "The person's yes").
 */
export function allowanceOfferOf(
  allows: { action: string; covers: string; gate?: string } | undefined,
  offer: string | undefined,
): Omit<AllowanceOffer, "card"> | undefined {
  if (!allows || !offer) return undefined;
  const gate = allows.gate?.trim();
  return { offer, action: allows.action, covers: allows.covers.trim(), ...(gate ? { gate } : {}) };
}

/**
 * A recorded yes as a later reader is served it, with the task it was given
 * on when that is another: `plan` when that task is the approved plan that
 * filed the reader's task as a part, or that plan's own earlier work.
 */
export type ServedAllowance = PersonAllowance & {
  from?: { key: string; title: string; plan?: true };
};

/** What a helper's turn is served as already allowed: the override standing on its own task and each recorded yes it carries. */
export type AlreadyAllowed = {
  override?: Pick<HoldOverride, "words" | "holds" | "until">;
  allowances: readonly ServedAllowance[];
};

/** Who reads the list: the task's own helper, or the reviewer of its change. */
export type AllowedReader = "helper" | "reviewer";

/** The heading every list opens with, so the rule that points at it can name it. */
export const ALREADY_ALLOWED_HEADING = "Already allowed";

/** What a helper's list says when nothing stands, so an earlier list it read is not taken as current. */
// i18n-exempt: served to the model, never shown.
export const NOTHING_ALREADY_ALLOWED = "Nothing is recorded as already allowed on this task now.";

/** How a helper's list opens, the same bytes in every brief that carried one. */
export function alreadyAllowedOpening(reader: AllowedReader): string {
  return `${ALREADY_ALLOWED_HEADING}, as the app recorded it from the user's own words and clicks${reader === "reviewer" ? " on this change" : " on this task"}:`;
}

/** One yes, with its card, which a check request names to take its approval from it. */
function allowanceLine(entry: ServedAllowance): string {
  // i18n-exempt: served to the model, never shown.
  const where = entry.from
    ? ` on ${entry.from.key} "${entry.from.title}", ${entry.from.plan ? "whose approved plan filed this task" : "whose work this is"}`
    : "";
  // i18n-exempt: served to the model, never shown.
  const gate = entry.gate
    ? ` It lets the stopped call ${entry.gate} run once${entry.gateUsed ? ", and that call already ran on it" : ""}.`
    : "";
  return `- The user's yes${where} (${entry.card}): "${entry.words}". What it covers, as its card said it: "${entry.covers}".${gate}`;
}

/**
 * The one "already allowed" list a helper or a reviewer is served:
 * the person's standing override and each yes the app
 * recorded from their click. A yes on it is that consent, so a later ask it
 * covers is not asked again; the reader judges what falls inside it. A
 * write `github_write` would keep for the person's click goes on the yes
 * it names as its allowance (`kept-write`); a browser handoff and anything
 * no entry names still ask. Empty when nothing is recorded. `write` is the
 * reader's name for that write (`standingOverrideWords`); only a helper's
 * list names it.
 */
export function alreadyAllowedWords(
  allowed: AlreadyAllowed,
  reader: AllowedReader,
  write: string,
): string {
  const lines = [
    ...(allowed.override
      ? [
          `- ${reader === "reviewer" ? reviewerOverrideWords(allowed.override) : standingOverrideWords(allowed.override, write)}`,
        ]
      : []),
    ...allowed.allowances.map(allowanceLine),
  ];
  if (lines.length === 0) return "";
  const close =
    reader === "reviewer"
      ? "Access or a step an entry covers is not a finding; access or a step none covers still needs the user's consent on a card."
      : `Where an ask of yours falls inside an entry, it is that consent: do not ask again; for a write ${write} would keep, name the entry's card as its allowance, except a yes the action gate kept, which lets only its own call run, once. A browser handoff and anything no entry names still ask. Only the user's words take an entry back.`;
  return [alreadyAllowedOpening(reader), ...lines, close].join("\n");
}

/** What a helper is served when the person takes back a recorded yes. */
export function allowanceTakenBackWords(entry: Pick<PersonAllowance, "words" | "covers">): string {
  return `The user took back their yes "${entry.words}", which covered "${entry.covers}": ask again before anything it covered.`;
}

/** A recorded yes as its timeline row says it. */
export function allowanceRowWords(entry: Pick<PersonAllowance, "words" | "covers">): string {
  return `You said yes: "${entry.words}". It covers: "${entry.covers}"`;
}

/**
 * The person's Allow on a Secrets use card as a recorded yes's words
 * (docs/secrets.md, "One yes for a check and its key"); the card's title
 * names the key and the program, and is left out when unknown. The scope
 * rides in the words, since the host never judges what a reason names.
 */
export function secretsAllowWords(title: string): string {
  // i18n-exempt: the record's words, served to the model like choiceWords' click; the card's title is already in the person's language.
  return `Allow on ${title.trim() ? `the Secrets card "${title.trim()}"` : "a Secrets card"}: a yes only for the check its reason names, never a deploy, send or other action`;
}
