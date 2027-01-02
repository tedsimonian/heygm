import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from "react";
import { motionEase, motionToken } from "../motion";
import { GamePicture } from "./GameField";
import { column, type PictureReader, small, usePicture, useRing } from "./parts";

export type ShowcaseItem = {
  id: string;
  label: string;
  /** The path of its picture in the game; its name stands there without one. */
  picture: string;
  /** One short fact under its name. */
  fact?: string;
  /** It holds a change that is not saved yet. */
  changed?: boolean;
};

export type ShowcaseProps = {
  /** All of them, in the game's own order, which the arrows walk. */
  items: readonly ShowcaseItem[];
  /** The ids a search or a filter leaves in the row; all of them without it. */
  only?: ReadonlySet<string> | undefined;
  openId: string | undefined;
  onPick: (id: string) => void;
  readPicture?: PictureReader | undefined;
  /** What stands beside the picture, such as how often it drops. */
  odds?: ReactNode;
  /** Stands in the picture's place, such as the running game, and may give the picture back. */
  place?: ((picture: ReactNode) => ReactNode) | undefined;
  /** What the row says with nothing in it. */
  empty: string;
  /** The fields of the open one. */
  children: ReactNode;
};

/** The running game, for a part that can show it in the big picture's place. */
export type GameInPlace = {
  view: (picture: ReactNode) => ReactNode;
  /** Whether the person went back to the picture last time. */
  off: boolean;
  onShow: (shown: boolean) => void;
};

/** The height of the picture, and of whatever takes its place. */
export const STAGE_HEIGHT = "clamp(220px, 44vh, 400px)";
/** With less room than this, the fields stand under the picture. */
const BESIDE_FROM = 680;

/** The one that is open as a big picture, a row of all of them under it, and its fields beside them. */
export function Showcase({
  items,
  only,
  openId,
  onPick,
  readPicture,
  odds,
  place,
  empty,
  children,
}: ShowcaseProps) {
  const whole = useRef<HTMLDivElement>(null);
  const [beside, setBeside] = useState(true);
  useLayoutEffect(() => {
    const element = whole.current;
    if (!element) return;
    const look = () => element.clientWidth > 0 && setBeside(element.clientWidth >= BESIDE_FROM);
    look();
    const watch = new ResizeObserver(look);
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  const at = items.findIndex(({ id }) => id === openId);
  const open = items[at];
  const shown = only ? items.filter(({ id }) => only.has(id)) : items;
  const picture = (
    <Stage
      open={open}
      at={at}
      readPicture={readPicture}
      odds={odds}
      before={items[at - 1]}
      after={items[at + 1]}
      onPick={onPick}
    />
  );
  return (
    <div
      ref={whole}
      style={{
        display: "grid",
        gridTemplateColumns: beside ? "minmax(0, 1fr) minmax(280px, 340px)" : "minmax(0, 1fr)",
        alignItems: "start",
        gap: "var(--space-5)",
      }}
    >
      <div
        style={{
          ...column("var(--space-3)"),
          // It stays in sight beside a long list of fields.
          ...(beside ? { position: "sticky", top: 88, maxHeight: "calc(100vh - 160px)" } : {}),
        }}
      >
        {place ? place(picture) : picture}
        <Shelf
          items={shown}
          openId={openId}
          onPick={onPick}
          readPicture={readPicture}
          empty={empty}
        />
      </div>
      {children}
    </div>
  );
}

/** The big picture. The next one slides in from the side it stands on. */
function Stage({
  open,
  at,
  readPicture,
  odds,
  before,
  after,
  onPick,
}: {
  open: ShowcaseItem | undefined;
  at: number;
  readPicture: PictureReader | undefined;
  odds: ReactNode;
  before: ShowcaseItem | undefined;
  after: ShowcaseItem | undefined;
  onPick: (id: string) => void;
}) {
  const now = useRef<HTMLDivElement>(null);
  const old = useRef<HTMLDivElement>(null);
  /** The one before, while it slides out; `way` is the side the new one comes from. */
  const [seen, setSeen] = useState({ open, at });
  const [gone, setGone] = useState<{ item: ShowcaseItem; way: number } | null>(null);
  if (seen.open?.id !== open?.id) {
    setGone(seen.open && open ? { item: seen.open, way: Math.sign(at - seen.at) || 1 } : null);
    setSeen({ open, at });
  } else if (seen.open !== open || seen.at !== at) setSeen({ open, at });
  useLayoutEffect(() => {
    const [into, out] = [now.current, old.current];
    if (!gone || !into || !out) return;
    const duration = motionToken(into, "--dur-med");
    if (duration <= 0) return setGone(null);
    const easing = motionEase(into);
    into.animate(
      [
        { opacity: 0, translate: `${gone.way * 32}px 0` },
        { opacity: 1, translate: "0 0" },
      ],
      { duration, easing },
    );
    const leaves = out.animate(
      [
        { opacity: 1, translate: "0 0" },
        { opacity: 0, translate: `${gone.way * -32}px 0` },
      ],
      { duration, easing, fill: "forwards" },
    );
    leaves.onfinish = () => setGone((held) => (held === gone ? null : held));
    return () => leaves.cancel();
  }, [gone]);
  return (
    <div
      data-stage={open?.id ?? ""}
      style={{
        position: "relative",
        flexShrink: 0,
        boxSizing: "border-box",
        minHeight: STAGE_HEIGHT,
        display: "flex",
        alignItems: "center",
        gap: "var(--space-5)",
        padding: "var(--space-4) 64px",
        overflow: "hidden",
        borderRadius: "var(--radius-l)",
        background: "radial-gradient(ellipse at 50% 42%, var(--bg-3), var(--bg-1) 72%)",
      }}
    >
      <div
        style={{
          flex: "1 1 0",
          display: "grid",
          height: `calc(${STAGE_HEIGHT} - 2 * var(--space-4))`,
          minWidth: 0,
        }}
      >
        {gone && (
          <div key={gone.item.id} ref={old} aria-hidden="true" style={hero}>
            <BigPicture item={gone.item} read={readPicture} />
          </div>
        )}
        {open && (
          <div key={`now ${open.id}`} ref={now} data-stage-picture="" style={hero}>
            <BigPicture item={open} read={readPicture} />
          </div>
        )}
      </div>
      {odds}
      <Arrow to={before} way="start" onPick={onPick} />
      <Arrow to={after} way="end" onPick={onPick} />
    </div>
  );
}

const hero = {
  gridArea: "1 / 1",
  display: "grid",
  placeItems: "center",
  minWidth: 0,
  minHeight: 0,
} as const;

function BigPicture({ item, read }: { item: ShowcaseItem; read: PictureReader | undefined }) {
  const url = usePicture(item.picture, read);
  // A small drawing, such as a pixel game's, is drawn bigger with its edges kept.
  const [tiny, setTiny] = useState(false);
  if (!url)
    return (
      <span
        style={{
          color: "var(--fg-2)",
          fontFamily: "var(--font-title)",
          fontVariantLigatures: "none",
          fontSize: "var(--text-xl)",
          lineHeight: "var(--leading-tight)",
          textAlign: "center",
          overflowWrap: "anywhere",
        }}
      >
        {item.label}
      </span>
    );
  return (
    <img
      src={url}
      alt=""
      onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) =>
        setTiny(Math.max(naturalWidth, naturalHeight) <= 96)
      }
      style={{
        width: tiny ? "min(52%, 240px)" : "min(100%, 520px)",
        height: "92%",
        objectFit: "contain",
        imageRendering: tiny ? "pixelated" : "auto",
      }}
    />
  );
}

function Arrow({
  to,
  way,
  onPick,
}: {
  to: ShowcaseItem | undefined;
  way: "start" | "end";
  onPick: (id: string) => void;
}) {
  const { ring, lit, ...focus } = useRing();
  const [over, setOver] = useState(false);
  return (
    <button
      type="button"
      aria-label={way === "start" ? m.editorPrevious() : m.editorNext()}
      // At the end it stays where the keyboard is, and does nothing.
      aria-disabled={!to || undefined}
      onClick={() => to && onPick(to.id)}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      {...focus}
      style={{
        position: "absolute",
        top: "calc(50% - 22px)",
        [way === "start" ? "insetInlineStart" : "insetInlineEnd"]: "var(--space-3)",
        width: 44,
        height: 44,
        display: "grid",
        placeItems: "center",
        padding: 0,
        border: "none",
        borderRadius: "var(--radius-m)",
        background: over && to ? "var(--bg-3)" : "none",
        color: "var(--fg-1)",
        fontFamily: "var(--font-ui)",
        fontSize: "var(--text-display)",
        lineHeight: 0.8,
        opacity: to ? 1 : 0.3,
        cursor: to ? "pointer" : "default",
        ...(lit ? ring : { outline: "none" }),
      }}
    >
      {/* Both marks turn around by themselves where the words run from the right. */}
      <span aria-hidden="true">{way === "start" ? "‹" : "›"}</span>
    </button>
  );
}

/** All of them, each with its picture, its name and one fact; a yellow square marks one not saved yet. */
function Shelf({
  items,
  openId,
  onPick,
  readPicture,
  empty,
}: Pick<ShowcaseProps, "items" | "openId" | "onPick" | "readPicture" | "empty">) {
  const list = useRef<HTMLUListElement>(null);
  // biome-ignore lint/correctness/useExhaustiveDependencies: the one picked by an arrow or a link comes into the row's own view
  useEffect(() => {
    const within = list.current;
    const button = within?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (!within || !button) return;
    const [box, one] = [within.getBoundingClientRect(), button.getBoundingClientRect()];
    if (one.top < box.top) within.scrollTop += one.top - box.top - 4;
    else if (one.bottom > box.bottom) within.scrollTop += one.bottom - box.bottom + 4;
  }, [openId]);
  return (
    <ul
      ref={list}
      style={{
        flex: "0 1 auto",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fill, minmax(112px, 1fr))",
        gap: "var(--space-2)",
        alignContent: "start",
        minHeight: 124,
        maxHeight: 380,
        margin: 0,
        // Room for the ring of the one the keyboard is on.
        padding: 4,
        overflowY: "auto",
        listStyle: "none",
      }}
    >
      {items.map((item) => (
        <li key={item.id} style={{ display: "grid", minWidth: 0 }}>
          <Thing item={item} open={item.id === openId} onPick={onPick} read={readPicture} />
        </li>
      ))}
      {items.length === 0 && <li style={{ ...small, gridColumn: "1 / -1" }}>{empty}</li>}
    </ul>
  );
}

function Thing({
  item,
  open,
  onPick,
  read,
}: {
  item: ShowcaseItem;
  open: boolean;
  onPick: (id: string) => void;
  read: PictureReader | undefined;
}) {
  const { ring, lit, ...focus } = useRing();
  const [over, setOver] = useState(false);
  return (
    <button
      type="button"
      data-thing={item.id}
      aria-pressed={open}
      onClick={() => onPick(item.id)}
      onPointerEnter={() => setOver(true)}
      onPointerLeave={() => setOver(false)}
      {...focus}
      style={{
        ...column("2px"),
        position: "relative",
        alignItems: "center",
        padding: "var(--space-2)",
        border: `2px solid ${open ? "var(--accent)" : "transparent"}`,
        borderRadius: "var(--radius-m)",
        background: open ? "var(--bg-2)" : over ? "var(--bg-1)" : "none",
        color: "var(--fg-1)",
        font: "inherit",
        textAlign: "center",
        cursor: "pointer",
        transition: "background var(--dur-fast) var(--ease-out)",
        ...(lit ? ring : { outline: "none" }),
      }}
    >
      <GamePicture
        path={item.picture}
        label={item.label}
        read={read}
        size={56}
        {...(item.picture ? { width: 88 } : {})}
      />
      <span style={{ maxWidth: "100%", fontWeight: 600, overflowWrap: "anywhere" }}>
        {item.label}
      </span>
      {item.fact && <span style={{ ...small, maxWidth: "100%" }}>{item.fact}</span>}
      {item.changed && (
        <span
          data-thing-changed=""
          role="img"
          aria-label={m.editorUnsavedMark()}
          title={m.editorUnsavedMark()}
          style={{
            position: "absolute",
            top: 6,
            insetInlineStart: 6,
            width: 10,
            height: 10,
            borderRadius: "var(--radius-xs)",
            background: "var(--warn)",
          }}
        />
      )}
    </button>
  );
}
