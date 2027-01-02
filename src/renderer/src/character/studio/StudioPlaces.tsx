import { awayWord } from "@shared/devices";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { WORK_AREA_IDS } from "@shared/workAreas";
import type React from "react";
import { StatusDot } from "../../design/core/StatusDot";
import { jobPlaceName } from "../cartridge/paint";
import { sideways } from "../cartridge/peers";
import type { SpotFrame } from "../cartridge/spots";
import type { BoardFrame, PlaceSaid } from "../cartridge/table";
import { HOME_COMPUTER, type StudioGroup } from "./roster";
import "./places.css";

// The words on the table, and what of it can be pressed (../cartridge/spots.ts
// says where): each area, each other computer and the tray are one button
// each, which opens its list (./StudioCloser.tsx), and so is the case, whose
// list is the window's own Finished. They are laid over the
// drawing as page text, so letters keep their size in any window.

/** What the table says of itself, past where its parts lie. */
export type TableSaid = {
  places: PlaceSaid[];
  boards: (Pick<BoardFrame, "id" | "side" | "closed" | "working" | "asks"> & { dark: boolean })[];
  piles: [string, number][];
};
export const NOTHING_SAID: TableSaid = { places: [], boards: [], piles: [] };

/** The one color that says a helper needs the person, on the always-dark mat in every theme. */
const NEEDS = { background: "#ffc83d" };

export function StudioPlaces({
  said,
  clusters,
  homeNamed,
  open,
  interactive,
  onPress,
  hold,
}: {
  said: TableSaid;
  clusters: readonly StudioGroup[];
  /** The GM's own table has a name too: the project its studio work on. */
  homeNamed: boolean;
  /** The place whose list is open. */
  open: string | null;
  interactive: boolean;
  onPress: (key: string) => void;
  /** Hands over each part's element, for the stage to put where the table has it. */
  hold: (key: string, node: HTMLElement | null) => void;
}) {
  const helpersOf = (key: string) => said.places.find((place) => place.key === key)?.helpers ?? [];
  const press = (key: string, at = key) => ({
    ref: (node: HTMLElement | null) => hold(at, node),
    type: "button" as const,
    "data-studio-place": at,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": open === key,
    tabIndex: interactive ? 0 : -1,
    style: { pointerEvents: interactive ? "auto" : "none" } as React.CSSProperties,
    onClick: () => onPress(key),
  });
  const home = homeNamed ? clusters.find(({ id }) => id === HOME_COMPUTER) : undefined;
  return (
    <>
      <div className="gm-studio-places">
        {WORK_AREA_IDS.map((area) => {
          const helpers = helpersOf(area);
          const asks = helpers.some((helper) => helper.asks);
          const place = jobPlaceName(area);
          return (
            <button
              key={area}
              {...press(area)}
              className="gm-studio-place"
              data-empty={helpers.length === 0 ? "" : undefined}
              aria-label={m.studioAreaHelpers({ place, count: helpers.length })}
              aria-description={asks ? m.helperWaiting() : undefined}
            >
              <span className="gm-studio-place-name">
                {asks && <StatusDot tone="warn" label="" nativeTitle={false} style={NEEDS} />}
                <span>{place}</span>
              </span>
            </button>
          );
        })}
        {helpersOf("tray").length > 0 && (
          <button
            {...press("tray")}
            className="gm-studio-place"
            aria-label={m.studioAreaHelpers({
              place: m.studioResting(),
              count: helpersOf("tray").length,
            })}
          >
            <span className="gm-studio-place-name" data-quiet="">
              <span>{m.studioResting()}</span>
            </span>
          </button>
        )}
        {clusters.map((cluster) => {
          const board = said.boards.find(({ id }) => id === cluster.id);
          if (cluster.id === HOME_COMPUTER || !board) return null;
          return (
            <button
              key={cluster.id}
              {...press(`@${cluster.id}`)}
              className="gm-studio-place"
              aria-description={cluster.reachable ? doing(board) : awayWords(cluster)}
              data-computer-closed={board.closed ? "" : undefined}
              data-computer-beside={sideways(board.side) ? "" : undefined}
              data-computer-asks={board.asks ? "" : undefined}
            >
              <span
                className="gm-studio-place-name gm-computer-name"
                data-computer-cluster={cluster.id}
                data-computer-reachable={cluster.reachable}
              >
                <StatusDot
                  tone={!cluster.reachable ? "idle" : board.asks ? "warn" : busyTone(board)}
                  label=""
                  nativeTitle={false}
                />
                <span>{cluster.name}</span>
                {/* A console is gray and unplugged, and its list says why; a board has room to say it. */}
                {!board.closed && <AwayWord cluster={cluster} />}
              </span>
            </button>
          );
        })}
        {home && (
          <span ref={(node) => hold(HOME_COMPUTER, node)} className="gm-studio-tag">
            <span className="gm-computer-name" data-computer-cluster={home.id}>
              <span>{home.name}</span>
            </span>
          </span>
        )}
      </div>
      {/* Over the cartridges, whose own targets would take the press. */}
      <div className="gm-studio-places" data-studio-piles="">
        {said.piles.map(([place, more]) => (
          <span
            key={place}
            ref={(node) => hold(`+${place}`, node)}
            className="gm-studio-tag"
            data-studio-pile={place}
            aria-hidden="true"
          >
            {/* The place's own button says the same to the keyboard. */}
            <button
              type="button"
              dir="ltr"
              tabIndex={-1}
              style={{ pointerEvents: interactive ? "auto" : "none" }}
              onClick={() => onPress(place)}
            >
              +{formatNumber(more)}
            </button>
          </span>
        ))}
      </div>
    </>
  );
}

const busyTone = ({ working }: Pick<BoardFrame, "working">) => (working > 0 ? "busy" : "ok");

/** What goes on at a computer that is in reach. */
export function doing({ working, asks }: Pick<BoardFrame, "working" | "asks">): string {
  if (asks) return m.helperWaiting();
  return working > 0 ? m.projectSummaryWorking({ count: working }) : m.studioStateIdle();
}

/** Why a computer is away, in the word Devices uses. */
function AwayWord({ cluster }: { cluster: StudioGroup }) {
  if (cluster.reachable) return null;
  return (
    <span className={cluster.away ? "gm-computer-away" : "gm-computer-unreachable"}>
      {awayWords(cluster)}
    </span>
  );
}

const awayWords = ({ away }: StudioGroup): string =>
  away ? awayWord(away === "connecting", away === "updating") : m.studioOutOfReach();

const px = (value: number) => `${Math.round(value * 10) / 10}px`;
function write(element: HTMLElement, styles: Record<string, string>): void {
  for (const [name, value] of Object.entries(styles))
    if (element.style.getPropertyValue(name) !== value) element.style.setProperty(name, value);
}

/** Puts each part where the table has it, and hides what is not there now. */
export function placeSpots(
  elements: ReadonlyMap<string, HTMLElement>,
  spots: readonly SpotFrame[],
  extent: number,
): void {
  const there = new Map(spots.map((spot) => [spot.key, spot]));
  for (const [key, element] of elements) {
    const spot = there.get(key);
    if (element.hidden === Boolean(spot)) element.hidden = !spot;
    if (!spot) continue;
    write(element, {
      transform: `translate(${px(extent / 2 + spot.x)}, ${px(extent / 2 + spot.y)})`,
      width: px(spot.width),
      "--studio-place-high": px(spot.height),
      opacity: String(Math.round(spot.alpha * 100) / 100),
    });
    if (spot.kind === "home" || spot.kind === "pile") continue;
    write(element, {
      "--studio-name-x": px(spot.name.x - spot.x),
      "--studio-name-y": px(spot.name.y - spot.y),
      "--studio-name-wide": px(spot.wide),
    });
  }
}
