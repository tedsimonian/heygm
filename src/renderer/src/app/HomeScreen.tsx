import { memo, type RefObject, useCallback, useRef, useState } from "react";
import { useFirstStart } from "../game/GoOn";
import { StartHome } from "../game/StartHome";
import { FirstRunGate } from "./FirstRunGate";
import { useListening } from "./HomeMate";
import { useCardUp } from "./LastTurn";
import { CardLayer } from "./stage/CardLayer";
import { useShellStore } from "./store";

/**
 * Stage layer: cards, the first-launch gate, and the screen label. Lives in
 * the inset stage. The gate mounts while it is open or still dissolving;
 * it never takes the stage from a card (a card is the host's or the
 * Firstmate's word, and outranks the caption).
 */
export const HomeScreen = memo(function HomeScreen({
  focusHandled,
}: {
  focusHandled: RefObject<number>;
}) {
  const firstRun = useShellStore((s) => s.firstRun);
  const gateOpen = firstRun?.gateOpen === true;
  const showCards = useCardUp();
  const start = useFirstStart();
  // The card layer outlives the stack by the last card's drop (CardLayer's `onEmptied`).
  const [layerUp, setLayerUp] = useState(showCards);
  if (showCards && !layerUp) setLayerUp(true);
  const emptied = useCallback(() => setLayerUp(false), []);
  const listening = useListening();
  const screenLabel = showCards ? "Working" : listening ? "Listening" : "Null state"; // i18n-exempt: not shown, screen name for the design tools
  return (
    <div
      data-screen-label={screenLabel}
      style={{ position: "absolute", inset: 0, pointerEvents: showCards ? "auto" : "none" }}
    >
      {!showCards && start === "no" && <GateLayer open={gateOpen} />}
      {start === "start" && <StartHome focusHandled={focusHandled} />}
      {(showCards || layerUp) && <CardLayer onEmptied={emptied} />}
    </div>
  );
});

/** Keeps the gate mounted through its dissolve after it closes. */
function GateLayer({ open }: { open: boolean }) {
  const everOpen = useRef(open);
  if (open) everOpen.current = true;
  return everOpen.current ? <FirstRunGate /> : null;
}
