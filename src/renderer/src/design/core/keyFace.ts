import { type KeyPicture, keyCapFaces } from "@shared/keyCaps";
import type React from "react";
import { thisDesktop } from "./desktop";
import { VISUALLY_HIDDEN } from "./visuallyHidden";

/**
 * How a key is drawn (design skill `components/core/KeyCap.prompt.md`), in
 * one place for the React part (./KeyCap) and the label an icon button shows
 * (./iconLabel), which is plain DOM.
 */

/** The strokes of each picture, on a 16 by 16 square; `fill` pictures are filled. */
export const KEY_PICTURES: Readonly<Record<KeyPicture, { d: string; fill?: true }>> = {
  shift: { d: "M8 2.5 2.8 8H5.5v5h5V8h2.7z" },
  enter: { d: "M13 3v5.5H3.5M6.5 5.2 3 8.5l3.5 3.3" },
  tab: { d: "M2 8h8.5M7.5 4.8 10.8 8l-3.3 3.2M13.5 4v8" },
  backspace: { d: "M5.5 3.5H14v9H5.5L1.8 8zM7.8 6l4 4M11.8 6l-4 4" },
  up: { d: "M8 13V3.5M4.2 7.2 8 3.4l3.8 3.8" },
  down: { d: "M8 3v9.5M4.2 8.8 8 12.6l3.8-3.8" },
  left: { d: "M13 8H3.5M7.2 4.2 3.4 8l3.8 3.8" },
  right: { d: "M3 8h9.5M8.8 4.2 12.6 8l-3.8 3.8" },
  windows: { d: "M2.5 2.5h5v5h-5zM8.5 2.5h5v5h-5zM2.5 8.5h5v5h-5zM8.5 8.5h5v5h-5z", fill: true },
};

/** The keys a label names on this desktop. */
export function facesHere(label: string) {
  return keyCapFaces(label, thisDesktop().windows);
}

/** The whole hint: its keys side by side, never broken over two lines. */
export const KEYS_STYLE = {
  display: "inline-flex",
  alignItems: "center",
  gap: "0.25em",
  verticalAlign: "middle",
  whiteSpace: "nowrap",
  // The frame's own rule for an author's `kbd` draws a box; these keys draw theirs.
  padding: "0",
  border: "none",
  background: "none",
  fontFamily: "var(--font-mono)",
  fontSize: "var(--text-sm)",
  fontWeight: "600",
  lineHeight: "1",
} satisfies React.CSSProperties;

/** One key: a raised face on a darker foot, so it reads as something to press. */
export function capStyle(lit = false) {
  return {
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "0.3em",
    boxSizing: "border-box",
    minWidth: "1.75em",
    height: "1.75em",
    padding: "0 0.45em",
    color: "var(--fg-1)",
    background: lit ? "var(--accent-dim)" : "var(--bg-3)",
    border: `1px solid ${lit ? "var(--accent)" : "var(--fg-3)"}`,
    borderBottomWidth: "3px",
    borderRadius: "var(--radius-s)",
  } satisfies React.CSSProperties;
}

/** The same keys as plain DOM, for the icon button's label. */
export function keysElement(doc: Document, label: string): HTMLElement {
  const whole = doc.createElement("kbd");
  Object.assign(whole.style, KEYS_STYLE);
  const unseen = (text: string) => {
    const span = doc.createElement("span");
    Object.assign(span.style, VISUALLY_HIDDEN, { width: "1px", height: "1px" });
    span.textContent = text;
    return span;
  };
  facesHere(label).forEach((press, at) => {
    if (at > 0) whole.append(unseen(" "));
    press.forEach((face, place) => {
      if (place > 0 && label.includes("+")) whole.append(unseen("+"));
      const cap = doc.createElement("span");
      cap.setAttribute("data-key-cap", face.raw);
      Object.assign(cap.style, capStyle());
      if (face.picture) cap.append(pictureElement(doc, face.picture));
      cap.append(face.text || unseen(face.raw));
      whole.append(cap);
    });
  });
  return whole;
}

function pictureElement(doc: Document, picture: KeyPicture): SVGSVGElement {
  const svg = doc.createElementNS("http://www.w3.org/2000/svg", "svg");
  const { d, fill } = KEY_PICTURES[picture];
  svg.setAttribute("viewBox", "0 0 16 16");
  svg.setAttribute("width", "1em");
  svg.setAttribute("height", "1em");
  const path = doc.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", d);
  path.setAttribute("fill", fill ? "currentColor" : "none");
  if (!fill) {
    path.setAttribute("stroke", "currentColor");
    path.setAttribute("stroke-width", "1.6");
    path.setAttribute("stroke-linejoin", "round");
    path.setAttribute("stroke-linecap", "round");
  }
  svg.append(path);
  return svg;
}
