import { type KeyPicture, keyWords } from "@shared/keyCaps";
import type React from "react";
import { Fragment } from "react";
import { capStyle, facesHere, KEY_PICTURES, KEYS_STYLE } from "./keyFace";
import { VISUALLY_HIDDEN } from "./visuallyHidden";

export type KeyCapProps = {
  /** A key or keys as a hint writes them, such as `Ctrl+Shift+L`: each is drawn as its own key. */
  children?: React.ReactNode;
  size?: "sm" | "md";
  /** The one key pressed and waiting, such as a two-key shortcut's first in the next-keys hint. */
  lit?: boolean;
};

export function KeyCap({ children, lit }: KeyCapProps) {
  if (typeof children !== "string")
    return (
      <kbd style={KEYS_STYLE}>
        <span style={capStyle(lit)}>{children}</span>
      </kbd>
    );
  return (
    <kbd style={KEYS_STYLE}>
      {facesHere(children).map((press, at) => (
        // biome-ignore lint/suspicious/noArrayIndexKey: one label's keys, never reordered
        <Fragment key={at}>
          {at > 0 && <span style={VISUALLY_HIDDEN}> </span>}
          {press.map((face, place) => (
            <Fragment key={face.raw}>
              {place > 0 && children.includes("+") && <span style={VISUALLY_HIDDEN}>+</span>}
              <span data-key-cap={face.raw} style={capStyle(lit)}>
                {face.picture && <Picture picture={face.picture} />}
                {face.text || <span style={VISUALLY_HIDDEN}>{face.raw}</span>}
              </span>
            </Fragment>
          ))}
        </Fragment>
      ))}
    </kbd>
  );
}

function Picture({ picture }: { picture: KeyPicture }) {
  const { d, fill } = KEY_PICTURES[picture];
  return (
    <svg viewBox="0 0 16 16" width="1em" height="1em" aria-hidden="true">
      <path
        d={d}
        {...(fill
          ? { fill: "currentColor" }
          : {
              fill: "none",
              stroke: "currentColor",
              strokeWidth: 1.6,
              strokeLinejoin: "round",
              strokeLinecap: "round",
            })}
      />
    </svg>
  );
}

/** Air above and below a key in a sentence, so keys on two wrapped lines never touch. */
const IN_WORDS = {
  display: "inline-block",
  verticalAlign: "middle",
  padding: "0.15em 0",
} satisfies React.CSSProperties;

/**
 * A sentence about keys with each key drawn: the keys marked in it
 * (`markKey`) and the ones it writes out, such as Enter and Esc. A letter a
 * person presses alone is drawn as the keyboard shows it, a capital. `oneLine`
 * is for words that never wrap, whose keys take no air above and below.
 */
export function KeyWords({ children, oneLine }: { children: string; oneLine?: boolean }) {
  return keyWords(children).map((part, at) =>
    "key" in part ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: one sentence's parts, never reordered
      <span key={at} data-key-in-words="" style={oneLine ? undefined : IN_WORDS}>
        <KeyCap>{part.key.replace(/(?<=^| )[a-z](?= |$)/g, (k) => k.toUpperCase())}</KeyCap>
      </span>
    ) : (
      // biome-ignore lint/suspicious/noArrayIndexKey: one sentence's parts, never reordered
      <Fragment key={at}>{part.words}</Fragment>
    ),
  );
}
