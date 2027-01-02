import type { Card } from "@shared/cards";
import type { ClaudeAccessSource } from "@shared/claudeAccess";
import type { CardServiceHost } from "./cardStackTypes";
import { isWaitingSignInCard } from "./forgeSignInWaits";
import {
  authDecisionCard,
  claudeBypassThereCard,
  claudeBypassWithheldCard,
  forgeSignInCard,
  GM_DOWN_CARD_IDS,
  GM_FAILURE_CARD_ID,
  GM_MOVE_BACK_CARD_ID,
  GM_PAUSE_CARD_IDS,
  GM_PICTURES_CARD_ID,
  GM_QUIET_CARD_ID,
  type GmPauseCard,
  gmFailureCard,
  gmMoveBackCard,
  gmPauseCard,
  gmPauseCardId,
  gmPicturesCard,
  gmQuietCard,
  hostCard,
  signInAgainCard,
  systemNoteCard,
} from "./hostCards";

export class HostCardStack {
  constructor(
    private readonly host: CardServiceHost,
    private readonly cards: Map<string, Card>,
    private readonly put: (card: Card, options?: { revise?: boolean }) => void,
    private readonly takeDown: (id: string, reason: string) => void,
  ) {}

  /**
   * The GM's pause card (W1 S9; docs/architecture.md §16 "A paused
   * seat"): one card for one pause, titled for what stopped the seat. With
   * a place to move (rung 2) it asks to move - a cross-provider move is a
   * model change, so it always asks - under `card-gm-flagship-move`;
   * without one (rung 3) it says the seat waits, under `card-gm-refused`
   * for a refusal and `card-gm-no-headroom` for the rest. Either way it
   * carries the class's own way back: "Sign in" for a lost sign-in (a
   * person click only; nothing signs in on its own) and "Try again" for a
   * refusal (`try-again`, the only way a refusal clears on the person's
   * word). Nothing moves or retries until a click. Its one primary is its
   * default, so the footer draws it at the right edge. A card already up
   * under the id is revised in place when its words or actions differ;
   * `reviseOnly` never recreates a card removed by a choice or withdrawal.
   * A card put aside remains pending rather than acquiring a refusal.
   */
  addGmPauseCard(input: GmPauseCard, options: { reviseOnly?: boolean } = {}): void {
    const id = gmPauseCardId(input);
    const previous = this.cards.get(id);
    if (!previous && options.reviseOnly) return;
    const next = gmPauseCard(id, input);
    if (
      previous &&
      previous.title === next.title &&
      previous.body === next.body &&
      JSON.stringify(previous.actions) === JSON.stringify(next.actions)
    ) {
      return;
    }
    this.put({ ...next, createdAt: previous?.createdAt ?? this.host.now() });
  }

  /**
   * The way back for a seat the person moved (W1 S9): the account it left
   * serves again, so ask - never move on its own. The action reuses the
   * move, pointed back at the provider the seat left.
   */
  addGmMoveBackCard(input: {
    providerId: string;
    providerName: string;
    currentProviderName?: string;
    body: string;
  }): void {
    if (this.cards.has(GM_MOVE_BACK_CARD_ID)) return;
    this.put({ ...gmMoveBackCard(input), createdAt: this.host.now() });
  }

  /**
   * The seat serves again, or moved: every pause card's question is gone,
   * though one the person replied under stays until that answer lands
   * (`withdraw`).
   */
  withdrawGmPauseCards(reason: string): void {
    for (const id of GM_PAUSE_CARD_IDS) this.withdraw(id, reason);
  }

  /**
   * Takes a host card down, except a card shown while the GM was
   * down whose person reply still waits: the paused seat kept that reply on
   * its inbox, and the GM's answer can land only in the card's
   * thread, so the card stays until that answer signs it off (an earlier task's
   * plan, piece 2; docs/card-threads.md "A reply while the GM is
   * down").
   */
  private withdraw(id: string, reason: string): void {
    if (
      GM_DOWN_CARD_IDS.includes(id) &&
      this.cards.has(id) &&
      this.host.cardStore.awaitingAuthor(id)
    ) {
      return;
    }
    this.takeDown(id, reason);
  }

  /** An app-raised auth decision card (`authDecisionCard`). */
  addAuthDecisionCard(
    id: string,
    meta: string,
    body: string,
    options?: {
      restoreAccountId?: string;
      account?: string;
      taskId?: string;
      move?: { arg: string; modelName: string };
      access?: ClaudeAccessSource;
    },
  ): void {
    if (this.cards.has(id)) return;
    this.put({ ...authDecisionCard(id, meta, body, options), createdAt: this.host.now() });
  }

  /**
   * The one host card for a sign-in where projects live (git integration PR
   * 1.2), whose one action lands on Settings -> Projects with the sign-in
   * already started. "Sign in to GitHub again" is raised on the host's own
   * refusal (needs_reauth) and cleared by `clearAuthDecisionCard` once the
   * host answers again or the sign-in is removed; with `reauth` false,
   * "Sign in to GitHub" is raised for a task whose start waits for a first
   * sign-in. A body names what waits on it; it never suggests the host is
   * required. With `there`, a computer that runs a project where it holds no
   * sign-in is asked for its own: raised when Runs on names such a computer,
   * or when a task is held there for want of the sign-in; cleared once the
   * computer reports one or once neither still holds (`ForgeSignInWaits`),
   * and not raised while its setup card already asks for it.
   *
   * A card already up under the id stays as it is, except that the host's
   * refusal turns a waiting task's card into "Sign in to GitHub again" in
   * place: a refused sign-in is asked for whatever the tasks do, and only a
   * waiting task's card comes down once no task waits (`ForgeSignInWaits`).
   */
  addForgeSignInCard(
    id: string,
    host: string,
    name: string,
    waitingChanges: number,
    options: Parameters<typeof forgeSignInCard>[4] = {},
  ): void {
    const previous = this.cards.get(id);
    const refused = (options.reauth ?? true) && !options.there;
    if (previous && !(refused && isWaitingSignInCard(previous))) return;
    this.put(
      {
        ...forgeSignInCard(id, host, name, waitingChanges, options),
        createdAt: previous?.createdAt ?? this.host.now(),
      },
      { revise: previous !== undefined },
    );
  }

  /**
   * Drop a recovered needs_reauth card without waking the GM. The
   * credential came back; the question is gone. The GM's own
   * sign-in card stays while a reply under it waits (`withdraw`).
   */
  clearAuthDecisionCard(id: string): void {
    this.withdraw(id, "recovered");
  }

  /**
   * A card the host itself authors, put up (or revised in place under the
   * same id) by a core service that owns the question, such as the plugin
   * consent card (Phase A, A2a). The host stamps the author and the
   * priority; the caller's actions carry host effects only the person's
   * click can run. A note (no choice to make) sits below every decision,
   * so a question it accompanies - signing in again - stays in front.
   */
  raiseHostCard(
    card: Omit<Card, "author" | "priority" | "status" | "createdAt" | "replies">,
    options: { note?: boolean } = {},
  ): void {
    const previous = this.cards.get(card.id);
    this.put({ ...hostCard(card, options), createdAt: previous?.createdAt ?? this.host.now() });
  }

  /**
   * Takes a host card down without an answer: the question it asked is gone.
   * A card shown while the GM was down stays while a reply under it
   * waits (`withdraw`).
   */
  withdrawHostCard(id: string, reason: string): void {
    if (this.cards.get(id)?.author !== "host") return;
    this.withdraw(id, reason);
  }

  /**
   * The GM's own quiet card (P4 extension): informational only - the
   * orchestrator is steer-only, so there is no interrupt to offer. A later
   * escalation may re-raise over a dismissed one.
   */
  addGmQuietCard(body: string): void {
    this.put({ ...gmQuietCard(body), createdAt: this.host.now() });
  }

  /** Activity resumed or the turn ended: the quiet question answered itself. */
  clearGmQuietCard(): void {
    this.takeDown(GM_QUIET_CARD_ID, "activity-resumed");
  }

  /**
   * The GM failure card (the agent-down set, ruling D6): the turn
   * failed, so the host offers the one way out - Retry, a host effect. One card under a stable id: a repeated failure
   * (a provider outage across several turns) revises it in place rather
   * than stacking copies.
   */
  addGmFailureCard(body: string): void {
    const existing = this.cards.get(GM_FAILURE_CARD_ID);
    this.put(
      { ...gmFailureCard(body), createdAt: existing?.createdAt ?? this.host.now() },
      { revise: existing !== undefined },
    );
  }

  /**
   * The pictures card (`gmPicturesCard`): one card under a stable
   * id, revised in place when another message with pictures waits.
   */
  addGmPicturesCard(input: Parameters<typeof gmPicturesCard>[0]): void {
    const existing = this.cards.get(GM_PICTURES_CARD_ID);
    this.put(
      { ...gmPicturesCard(input), createdAt: existing?.createdAt ?? this.host.now() },
      { revise: existing !== undefined },
    );
  }

  /**
   * A moved GM's ask for one sign-in the old home had
   * (`signInAgainCard`). With `reviseOnly`, a card still up is brought to
   * the current card in place, so one raised by an earlier version gains its
   * Not now, and a card the person closed is never raised again.
   */
  addSignInAgainCard(
    id: string,
    signIn: { kind: "provider" | "forge"; id: string; name: string },
    from: string,
    options: { reviseOnly?: boolean } = {},
  ): void {
    const previous = this.cards.get(id);
    if (!previous && options.reviseOnly) return;
    const next = signInAgainCard(id, signIn, from);
    if (
      previous &&
      previous.title === next.title &&
      previous.body === next.body &&
      JSON.stringify(previous.actions) === JSON.stringify(next.actions)
    )
      return;
    this.put(
      { ...next, createdAt: previous?.createdAt ?? this.host.now() },
      { revise: previous !== undefined },
    );
  }

  /** The bypass notices that went up in this run of the app (`addClaudeBypassCard`). */
  private bypassNoticed = new Set<string>();

  /**
   * The notice that a Claude Code policy left the client in neither
   * permission bypass nor auto mode (`claudeBypassWithheldCard`): one card a run for each computer, named
   * when it is a computer that runs work, whichever session there met the
   * policy first; the person who put it away has read it.
   */
  addClaudeBypassCard(there?: { id: string; name: string | undefined }): void {
    const card = there ? claudeBypassThereCard(there.id, there.name) : claudeBypassWithheldCard();
    if (this.bypassNoticed.has(card.id) || this.cards.has(card.id)) return;
    this.bypassNoticed.add(card.id);
    this.put({ ...card, createdAt: this.host.now() });
  }

  addSystemNoteCard(id: string, title: string, body: string): void {
    if (this.cards.has(id)) return;
    this.put({ ...systemNoteCard(id, title, body), createdAt: this.host.now() });
  }
}
