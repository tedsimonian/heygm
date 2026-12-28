import * as m from "@shared/i18n/messages.generated";
import { workingLightOf } from "@shared/nowPanel";
import type { TaskView } from "@shared/tasks";
import { workAreaOf } from "@shared/workAreas";
import { useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "../../design/core/Button";
import { IconButton } from "../../design/core/IconButton";
import { StatusDot } from "../../design/core/StatusDot";
import { picture, ready, usePictures } from "../cartridge/art";
import { type CartridgeFace, drawShell } from "../cartridge/figures";
import { helperTitle } from "../cartridge/helperOf";
import { jobPlaceName } from "../cartridge/paint";
import { FILM_STILL } from "../cartridge/pixels";
import { jobPlaceOf, namedPlaceOf, runsOf } from "../cartridge/places";
import type { CartridgeLook, PlaceSaid } from "../cartridge/table";
import { doing, type TableSaid } from "./CrewPlaces";
import type { CrewGroup } from "./roster";
import type { CrewFacts } from "./useCrewBoard";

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
  clusters: readonly CrewGroup[];
  facts?: Readonly<Record<string, CrewFacts>> | undefined;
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
 * so every crewmate is a press away from the mouse and the keyboard alike.
 */
export function CrewCloser({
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
  const mates = said.places.find(({ key }) => key === place)?.mates ?? [];
  // An area is empty too while everyone who works there rests in the tray.
  const rests = said.places
    .find(({ key }) => key === "tray")
    ?.mates.some(({ id }) => namedPlaceOf(facts?.[id]?.task) === area);
  const title = cluster?.name ?? (area ? jobPlaceName(area) : m.crewResting());
  const away = cluster?.reachable === false;
  const shown = every ? mates : mates.slice(0, first);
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
      className="fm-crew-closer"
      data-crew-closer={place}
    >
      <header>
        <h2 tabIndex={-1}>{title}</h2>
        <IconButton label={m.cardShareClose()} onClick={onClose}>
          {CLOSE}
        </IconButton>
      </header>
      {cluster && <ComputerLine cluster={cluster} said={said} empty={mates.length === 0} />}
      {area && mates.length === 0 && <p>{rests ? m.crewAreaResting() : m.crewAreaEmpty()}</p>}
      {shown.length > 0 && (
        <ul ref={rowsRef}>
          {shown.map((mate) => (
            <Mate
              key={mate.id}
              mate={mate}
              facts={facts?.[mate.id]}
              look={away || place === "tray" ? "resting" : mate.asks ? "asking" : "working"}
              onOpen={() => onOpen?.(mate.id)}
            />
          ))}
        </ul>
      )}
      {mates.length > shown.length && (
        <Button size="sm" variant="ghost" onClick={showEvery}>
          {m.crewShowAll({ count: mates.length })}
        </Button>
      )}
      {area && mates.length === 0 && onAskGm && (
        <Button variant="secondary" onClick={() => onAskGm(title)}>
          {m.crewAreaAsk({ place: title })}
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
  cluster: CrewGroup;
  said: TableSaid;
  empty: boolean;
}) {
  const board = said.boards.find(({ id }) => id === cluster.id);
  if (!cluster.reachable) return <p>{empty ? m.crewComputerAwayEmpty() : m.crewComputerAway()}</p>;
  if (empty) return <p>{m.crewComputerReady()}</p>;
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

function Mate({
  mate,
  facts,
  look,
  onOpen,
}: {
  mate: PlaceSaid["mates"][number];
  facts: CrewFacts | undefined;
  look: CartridgeLook;
  onOpen: () => void;
}) {
  const task = facts?.task;
  return (
    <li>
      <button type="button" data-crew-closer-mate={mate.id} onClick={onOpen}>
        <SmallCartridge
          place={jobPlaceOf(task)}
          look={look}
          {...runsOf(task, facts?.modelName ?? String)}
        />
        <span>
          <b>{task?.title ?? mate.id}</b>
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

/** A crewmate's cartridge as the table shows it, held still. */
function SmallCartridge({ place, look, model, think }: CartridgeFace & { look: CartridgeLook }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const pictures = usePictures();
  // biome-ignore lint/correctness/useExhaustiveDependencies: a picture that arrives is drawn
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext("2d");
    if (!canvas || !ctx) return;
    const sharp = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
    canvas.width = 28 * sharp;
    canvas.height = 42 * sharp;
    ctx.scale(sharp, sharp);
    const { image } = picture("shells");
    drawShell(
      ctx,
      ready(image) ? image : null,
      { x: 14, y: 21, width: 24 },
      { place, model, think, look, t: FILM_STILL },
    );
  }, [place, look, model, think, pictures]);
  return (
    <span aria-hidden="true">
      <canvas ref={ref} />
    </span>
  );
}
