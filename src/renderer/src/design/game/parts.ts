import type { Json, JsonObject } from "@shared/editors/data";
import { formatNumber } from "@shared/i18n/format";
import {
  type CSSProperties,
  createContext,
  type RefObject,
  useEffect,
  useRef,
  useState,
} from "react";
import { motionToken } from "../motion";

/**
 * What every game part shares (design skill, `components/game`): it draws the
 * value it is given and tells its owner each edit, keeping nothing itself.
 */

/** An edit: the keys to a value inside the part's own, and what it is now; undefined takes it out. */
export type GameEdit = (at: string[], now: Json | undefined) => void;

/**
 * What opens a record of another list, by the list's place and the record's id;
 * null where no editor shows that list. An owner without editors gives none.
 */
export const OpenLink = createContext<(from: string, id: string) => (() => void) | null>(
  () => null,
);
/** A record to open from outside; a new object asks again. */
export type GoTo = { id: string };

/** Reads a picture inside the game as a data URL. */
export type PictureReader = (path: string) => Promise<string | null>;

export function usePicture(path: string, read: PictureReader | undefined): string | null {
  const [shown, setShown] = useState<{ path: string; url: string | null } | null>(null);
  useEffect(() => {
    if (!path || !read) return;
    let here = true;
    read(path)
      .catch(() => null)
      .then((url) => here && setShown({ path, url }));
    return () => {
      here = false;
    };
  }, [path, read]);
  return shown?.path === path ? shown.url : null;
}

export const column = (gap: string): CSSProperties => ({
  display: "flex",
  flexDirection: "column",
  gap,
  minWidth: 0,
});
export const row = (gap: string): CSSProperties => ({
  display: "flex",
  flexWrap: "wrap",
  alignItems: "center",
  gap,
  minWidth: 0,
});

export const small: CSSProperties = { fontSize: "var(--text-sm)", color: "var(--fg-2)" };
export const frame: CSSProperties = {
  background: "var(--bg-1)",
  border: "2px solid var(--control-line)",
  borderRadius: "var(--radius-m)",
};
/** The fields of the one that is picked, beside all of them. */
export const details: CSSProperties = {
  ...column("var(--space-4)"),
  boxSizing: "border-box",
  flex: "1 1 290px",
  maxWidth: 360,
  padding: "var(--space-4)",
  alignSelf: "start",
  background: "var(--bg-2)",
  border: "2px solid var(--control-line)",
  borderRadius: "var(--radius-l)",
};
/** A part that stands on its own among others: a curve, a drop table. */
export const section: CSSProperties = {
  ...column("var(--space-3)"),
  boxSizing: "border-box",
  padding: "var(--space-4)",
  background: "var(--bg-1)",
  border: "2px solid var(--control-line)",
  borderRadius: "var(--radius-l)",
};
/** A set of fields under its own name, inside the details. */
export const group: CSSProperties = {
  ...column("var(--space-3)"),
  borderTop: "2px solid var(--control-line)",
  paddingTop: "var(--space-3)",
};
export const heading: CSSProperties = {
  margin: 0,
  fontFamily: "var(--font-title)",
  fontVariantLigatures: "none",
  fontSize: "var(--text-lg)",
  lineHeight: "var(--leading-tight)",
  fontWeight: "var(--weight-title)",
};
/** The edge of the one that is picked or taken; words or a pressed state say it too. */
export const picked: CSSProperties = {
  borderColor: "var(--accent)",
  boxShadow: "0 0 0 2px var(--accent)",
};
/** Sets its ring from its own focus, since a panel's page has no stylesheet of ours. */
export function useRing(): {
  ring: CSSProperties;
  lit: boolean;
  onFocus: (event: React.FocusEvent) => void;
  onBlur: () => void;
} {
  const [lit, setLit] = useState(false);
  return {
    lit,
    ring: { outline: "none", boxShadow: lit ? "var(--focus-ring)" : "none" },
    onFocus: (event) => setLit(event.target.matches(":focus-visible")),
    onBlur: () => setLit(false),
  };
}

/** A number the way the person writes numbers. */
export const written = (value: number, places = 2): string =>
  formatNumber(value, { maximumFractionDigits: places });

export const clamp = (value: number, min?: number, max?: number): number =>
  Math.min(max ?? Number.POSITIVE_INFINITY, Math.max(min ?? Number.NEGATIVE_INFINITY, value));

/** A round step near a wanted one: 1, 2 or 5 times a power of ten. */
export function roundStep(wanted: number): number {
  const power = 10 ** Math.floor(Math.log10(Math.max(wanted, 1e-9)));
  const times = wanted / power;
  return (times <= 1 ? 1 : times <= 2 ? 2 : times <= 5 ? 5 : 10) * power;
}

/** A number that runs to its next value, so the eye sees which way it went; at once under reduced motion. */
export function useRolled(to: number, drawn: RefObject<Element | null>): number {
  const [now, setNow] = useState(to);
  const at = useRef(to);
  useEffect(() => {
    const from = at.current;
    const lasts = drawn.current ? motionToken(drawn.current, "--dur-quick") : 0;
    const show = (next: number) => {
      at.current = next;
      setNow(next);
    };
    if (lasts <= 0 || !Number.isFinite(from) || !Number.isFinite(to) || from === to)
      return show(to);
    const began = performance.now();
    let frame = requestAnimationFrame(function step() {
      const done = Math.min(1, (performance.now() - began) / lasts);
      show(done === 1 ? to : from + (to - from) * (1 - (1 - done) ** 3));
      if (done < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [to, drawn]);
  return now;
}

const PICTURE_FILE = /^[^:?#]+\.(png|jpe?g|webp|gif|svg|avif)$/i;
/** The key that holds each record's picture: the one the editor names, or the first that reads like a picture's path. */
export function pictureKey(records: readonly JsonObject[], named?: string): string {
  if (named) return named;
  for (const record of records.slice(0, 20))
    for (const [key, held] of Object.entries(record))
      if (typeof held === "string" && !key.includes("/") && PICTURE_FILE.test(held)) return key;
  return "";
}
