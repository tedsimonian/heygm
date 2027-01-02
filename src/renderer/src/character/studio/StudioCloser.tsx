import * as m from "@shared/i18n/messages.generated";
import { workingLightOf } from "@shared/nowPanel";
import type { TaskView } from "@shared/tasks";
import { workAreaOf } from "@shared/workAreas";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "../../design/core/Button";
import { IconButton } from "../../design/core/IconButton";
import { StatusDot } from "../../design/core/StatusDot";
import { helperTitle } from "../cartridge/helperOf";
import { jobPlaceName } from "../cartridge/paint";
import { jobPlaceOf, namedPlaceOf, runsOf } from "../cartridge/places";
import { SmallCartridge } from "../cartridge/SmallCartridge";
import type { CartridgeLook, PlaceSaid } from "../cartridge/table";
import type { StudioGroup } from "./roster";
import { doing, type TableSaid } from "./StudioPlaces";
import type { StudioFacts } from "./useStudioBoard";

const CLOSE = (
  <svg
    width={16}
    height={16}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M18 6 6 18M6 6l12 12" />
  </svg>
);

/** The list shows this many before it asks. */
const ROWS = 6;
/** In a low window fewer, so Show all is seen without scrolling. */
const LOW_ROWS = 4;
const LOW_WINDOW = 760;

export type CloserProps = {
  /** What was pressed: an area, `tray` for the ones that rest, or `@` and a computer's id. */
  place: string;
  said: TableSaid;
  clusters: readonly StudioGroup[];
  facts?: Readonly<Record<string, StudioFacts>> | undefined;
  onOpen?: ((taskId: string) => void) | undefined;
  onClose: () => void;
  /** Starts a message to the GM about an area nobody works in yet. */
  onAskGm?: ((place: string) => void) | undefined;
  /** Where a computer that is away can be looked after. */
  onDevices?: (() => void) | undefined;
  ref: React.Ref<HTMLDivElement>;
};

/**
 * One area or one computer seen closer: who works there, the ones that need
 * the person first. It names everyone, the ones the table only counts too,
 * so every helper is a press away from the mouse and the keyboard alike.
 */
export function StudioCloser({
  place,
  said,
  clusters,
  facts,
  onOpen,
  onClose,
  onAskGm,
  onDevices,
  ref,
}: CloserProps) {
  const [every, setEvery] = useState(false);
  const rowsRef = useRef<HTMLUListElement>(null);
  // A computer's list says a line more about it.
  const first =
    (window.innerHeight < LOW_WINDOW ? LOW_ROWS : ROWS) - (place.startsWith("@") ? 1 : 0);
  const area = workAreaOf(place);
  const cluster = place.startsWith("@")
    ? clusters.find(({ id }) => id === place.slice(1))
    : undefined;
  const helpers = said.places.find(({ key }) => key === place)?.helpers ?? [];
  // An area is empty too while everyone who works there rests in the tray.
  const rests = said.places
    .find(({ key }) => key === "tray")
    ?.helpers.some(({ id }) => namedPlaceOf(facts?.[id]?.task) === area);
  const title = cluster?.name ?? (area ? jobPlaceName(area) : m.studioResting());
  const away = cluster?.reachable === false;
  const shown = every ? helpers : helpers.slice(0, first);
  // The button goes as the others come, so the first of them takes its focus.
  const showEvery = () => {
    flushSync(() => setEvery(true));
    rowsRef.current?.querySelectorAll("button")[first]?.focus();
  };
  return (
    <div
      ref={ref}
      role="dialog"
      aria-label={title}
      className="gm-studio-closer"
      data-studio-closer={place}
    >
      <header>
        <h2 tabIndex={-1}>{title}</h2>
        <IconButton label={m.cardShareClose()} onClick={onClose}>
          {CLOSE}
        </IconButton>
      </header>
      {cluster && <ComputerLine cluster={cluster} said={said} empty={helpers.length === 0} />}
      {area && helpers.length === 0 && <p>{rests ? m.studioAreaResting() : m.studioAreaEmpty()}</p>}
      {shown.length > 0 && (
        <ul ref={rowsRef}>
          {shown.map((helper) => (
            <Helper
              key={helper.id}
              helper={helper}
              facts={facts?.[helper.id]}
              look={away || place === "tray" ? "resting" : helper.asks ? "asking" : "working"}
              onOpen={() => onOpen?.(helper.id)}
            />
          ))}
        </ul>
      )}
      {helpers.length > shown.length && (
        <Button size="sm" variant="ghost" onClick={showEvery}>
          {m.studioShowAll({ count: helpers.length })}
        </Button>
      )}
      {area && helpers.length === 0 && onAskGm && (
        <Button variant="secondary" onClick={() => onAskGm(title)}>
          {m.studioAreaAsk({ place: title })}
        </Button>
      )}
      {away && onDevices && (
        <Button variant="secondary" onClick={onDevices}>
          {m.devicesAppCardOpen()}
        </Button>
      )}
    </div>
  );
}

function ComputerLine({
  cluster,
  said,
  empty,
}: {
  cluster: StudioGroup;
  said: TableSaid;
  empty: boolean;
}) {
  const board = said.boards.find(({ id }) => id === cluster.id);
  if (!cluster.reachable)
    return <p>{empty ? m.studioComputerAwayEmpty() : m.studioComputerAway()}</p>;
  if (empty) return <p>{m.studioComputerReady()}</p>;
  if (!board) return null;
  return (
    <p>
      <StatusDot tone={board.asks ? "warn" : "busy"} label="" nativeTitle={false} />
      {doing(board)}
    </p>
  );
}

/** What a helper does now, in the words the facts line uses. */
function stateOf(task: TaskView, look: CartridgeLook): string {
  if (look === "asking") return m.shellWorkNeedsYou();
  return workingLightOf(task) === "idle" ? m.shellWorkResting() : m.shellWorkWorking();
}

function Helper({
  helper,
  facts,
  look,
  onOpen,
}: {
  helper: PlaceSaid["helpers"][number];
  facts: StudioFacts | undefined;
  look: CartridgeLook;
  onOpen: () => void;
}) {
  const task = facts?.task;
  return (
    <li>
      <button type="button" data-studio-closer-helper={helper.id} onClick={onOpen}>
        <SmallCartridge
          place={jobPlaceOf(task)}
          look={look}
          {...runsOf(task, facts?.modelName ?? String)}
        />
        <span>
          <b>{task?.title ?? helper.id}</b>
          {/* A resting one only waits, and what one on a computer that is away does is not known. */}
          {task && (
            <small data-asks={look === "asking" ? "" : undefined}>
              {helperTitle(task)}
              {look !== "resting" && ` · ${stateOf(task, look)}`}
            </small>
          )}
        </span>
      </button>
    </li>
  );
}
