import "./cardSettling.css";

/**
 * A card that opens by itself takes no press on its buttons for this long: it
 * can land under a pointer that is already on its way down, and a click meant
 * for what stood there before must not answer it (docs/keyboard.md,
 * "Handlers"). Long enough to see that something changed, too short to wait for.
 */
export const CARD_SETTLE_MS = 700;

const MARK = "data-card-settling";

/** Marks the drawn card as just arrived; the returned call ends it early. */
export function settleCard(surface: HTMLElement): () => void {
  surface.setAttribute(MARK, "");
  const timer = setTimeout(() => surface.removeAttribute(MARK), CARD_SETTLE_MS);
  return () => {
    clearTimeout(timer);
    surface.removeAttribute(MARK);
  };
}

/** Whether a key or a command would press a button of a card that just opened by itself. */
export const isSettling = (button: HTMLElement): boolean => button.closest(`[${MARK}]`) !== null;
