import { awayWord } from "@shared/devices";
import * as m from "@shared/i18n/messages.generated";
import type { BoardFrame, BoardName } from "../cartridge/table";
import type { CrewGroup } from "./roster";

/** What the table says of a computer for its line of words. */
export type ComputerSaid = Pick<BoardFrame, "id" | "closed" | "working" | "asks">;

/**
 * A group's name on its mat. Where the table shows consoles alone, the name
 * and its console are one button that opens the computer's board and closes it.
 */
export function ComputerName({
  cluster,
  board,
  pressable,
  open,
  interactive,
  onPress,
  hold,
}: {
  cluster: CrewGroup;
  board: ComputerSaid | undefined;
  /** Enough computers that each shows its console alone. */
  pressable: boolean;
  open: boolean;
  interactive: boolean;
  onPress: (open: boolean) => void;
  hold: (node: HTMLElement | null) => void;
}) {
  const words = (
    <>
      <span>{cluster.name}</span>
      {cluster.reachable ? (
        board?.closed && <span className="fm-computer-does">{doing(board)}</span>
      ) : cluster.away ? (
        <span className="fm-computer-away">
          {awayWord(cluster.away === "connecting", cluster.away === "updating")}
        </span>
      ) : (
        <span className="fm-computer-unreachable">{m.crewOutOfReach()}</span>
      )}
    </>
  );
  const shared = {
    ref: hold,
    className: "fm-computer-name",
    "data-computer-cluster": cluster.id,
    "data-computer-reachable": cluster.reachable,
    style: { left: 0, top: 0 },
  };
  if (!pressable || !board) return <div {...shared}>{words}</div>;
  return (
    <button
      {...shared}
      type="button"
      aria-expanded={open}
      data-computer-closed={board.closed ? "" : undefined}
      data-computer-asks={board.asks ? "" : undefined}
      tabIndex={interactive ? 0 : -1}
      style={{ ...shared.style, pointerEvents: interactive ? "auto" : "none" }}
      onClick={() => onPress(!open)}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || !open) return;
        event.stopPropagation();
        onPress(false);
      }}
    >
      {words}
    </button>
  );
}

function doing({ working, asks }: ComputerSaid): string {
  if (asks) return m.crewmateWaiting();
  return working > 0 ? m.projectSummaryWorking({ count: working }) : m.crewStateIdle();
}

/** Puts a name where the table has it, the size of other words however small the scene is. */
export function placeComputerName(
  element: HTMLElement,
  place: BoardName,
  extent: number,
  scale: number,
): void {
  const px = (value: number) => `${Math.round(value * 10) / 10}px`;
  const written = {
    transform: `translate(${px(extent / 2 + place.x)}, ${px(extent / 2 + place.labelY)}) translate(-50%, ${place.over ? "-100%" : "0"}) scale(calc(1 / var(--crew-fit-scale)))`,
    "transform-origin": place.over ? "50% 100%" : "",
    "--computer-hold-width": place.hold ? px(place.hold.width * scale) : "0px",
    "--computer-hold-height": place.hold ? px(place.hold.height * scale) : "0px",
  };
  for (const [name, value] of Object.entries(written))
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
  element.toggleAttribute("data-over", place.over);
}
