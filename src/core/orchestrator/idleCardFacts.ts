import { type CardPlace, keepsPersonTurn, shownToPerson } from "@shared/cardPlace";
import { type Card, cardWord, mergeHeldOn } from "@shared/cards";
import { cardEmitter } from "./cardIds";
import { asksAbout } from "./reviewCard";

/** Open is a lifecycle fact, not a witness that the person has something to answer. */
export function idleCardFacts(
  cards: Iterable<Card>,
  placeOf: (id: string) => CardPlace | undefined,
  tasks: Parameters<typeof asksAbout>[2],
  taskId: string,
  decisionRef: string | undefined,
  waiting: boolean,
  finished: boolean,
  /** The plan card its Critique press sent away, which keeps the person's turn as a card up does. */
  away?: string,
) {
  let decision = false;
  let asks = false;
  let any = false;
  let own = false;
  let aside = false;
  let shown = false;
  for (const card of cards) {
    const named = decisionRef === card.id;
    const about = asksAbout(card, taskId, tasks);
    if (!named && !about) continue;
    const holdsDecision = named || cardWord(card) === "decision";
    const studio = about && cardEmitter(card.id, card.taskId ?? taskId) === "helper";
    const place = placeOf(card.id);
    const sentAway = card.id === away;
    if (!keepsPersonTurn(place) && !sentAway) continue;
    any = true;
    decision ||= holdsDecision;
    asks ||= holdsDecision && !mergeHeldOn(card);
    own ||= studio;
    if (holdsDecision || waiting || (finished && studio)) {
      // A card away for its critique comes back by itself, never one he put aside.
      if (sentAway || shownToPerson(place)) shown = true;
      else aside = true;
    }
  }
  return { decision, asks, any, own, aside: aside && !shown };
}
