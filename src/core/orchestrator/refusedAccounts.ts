import { escapeHtml } from "@shared/cardBodyMarkup";
import type { Card } from "@shared/cards";
import * as m from "@shared/i18n/messages.generated";
import { said, saidMark } from "@shared/i18n/said";
import { hostCard } from "./hostCards";

/**
 * A provider's refusal the GM read in a helper's report
 * (docs/inbox.md, "A refusal in a helper's report"): the account is held
 * as refused where it lives, and one card quotes the provider's words and
 * offers to resume it. The card's Resume rides the `try-again` op under
 * this prefix, which no account id or key carries, so the op tells a studio
 * hold from the seat's own refusal (`studioRefusedOf`).
 */
const STUDIO_REFUSED_PREFIX = "studio-refused:";

export function studioRefusedArg(accountKey: string): string {
  return `${STUDIO_REFUSED_PREFIX}${accountKey}`;
}

/** The account key a `try-again` argument resumes for studio work, else undefined. */
export function studioRefusedOf(arg: string): string | undefined {
  return arg.startsWith(STUDIO_REFUSED_PREFIX)
    ? arg.slice(STUDIO_REFUSED_PREFIX.length)
    : undefined;
}

/** One card per held account, by its key (`accountKeyOn`): a second hold revises it. */
const STUDIO_REFUSED_CARD_PREFIX = "card-studio-refused-";

export function studioRefusedCardId(accountKey: string): string {
  return `${STUDIO_REFUSED_CARD_PREFIX}${accountKey}`;
}

/** The account key a studio hold's card names, else undefined. */
export function studioRefusedKeyOfCard(cardId: string): string | undefined {
  return cardId.startsWith(STUDIO_REFUSED_CARD_PREFIX)
    ? cardId.slice(STUDIO_REFUSED_CARD_PREFIX.length)
    : undefined;
}

/**
 * The card for an account held for studio work: the provider's words as the
 * GM quoted them, the task it moved, and Resume, which ends the
 * hold on the person's word. Keep it held is the default: the provider
 * said no, and a resume that comes too soon costs one more refused turn.
 */
export function studioRefusedCard(input: {
  accountKey: string;
  /** The provider as the person names it, with where it is for another computer's ("Antigravity on Mac mini"). */
  provider: string;
  /** The account as its row names it. */
  account: string;
  /** The task, by its key. */
  task: string;
  /** Whether the task moved off the provider; a refused move leaves it where it was. */
  moved: boolean;
  /** The provider's words, as the GM quoted them from the report. */
  words: string;
}): Omit<Card, "createdAt"> {
  return hostCard({
    id: studioRefusedCardId(input.accountKey),
    title: m.cardStudioRefusedTitle({ provider: input.provider, account: input.account }),
    meta: m.cardSpentStartMeta(),
    body: [
      `<p>${saidMark(said(input.moved ? "cardStudioRefusedMoved" : "cardStudioRefusedStayed", { task: input.task, provider: input.provider }))}</p>`,
      `<blockquote>${escapeHtml(input.words)}</blockquote>`,
      `<p>${saidMark(said("cardStudioRefusedHeld"))}</p>`,
    ].join(""),
    actions: [
      {
        id: "keep-held",
        label: m.cardStudioRefusedKeep(),
        variant: "primary",
        default: true,
      },
      {
        id: "resume",
        label: m.cardStudioRefusedResume(),
        variant: "secondary",
        effect: { kind: "host", op: "try-again", arg: studioRefusedArg(input.accountKey) },
      },
    ],
  });
}
