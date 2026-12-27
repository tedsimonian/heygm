import type React from "react";
import { useId, useState } from "react";
import { IconButton, TextArea } from "../design";
import { NamedTextArea } from "./StoryNames";

/** A titled part of the Story screen's page. */
export function Field({
  title,
  hint,
  children,
}: {
  title: string;
  hint?: string;
  children: (ids: { "aria-labelledby": string; "aria-describedby"?: string }) => React.ReactNode;
}) {
  const id = useId();
  return (
    <div data-story-field="">
      <div id={id} data-story-label="">
        {title}
      </div>
      {hint ? (
        <div id={`${id}-hint`} data-story-hint="">
          {hint}
        </div>
      ) : null}
      {children({ "aria-labelledby": id, ...(hint ? { "aria-describedby": `${id}-hint` } : {}) })}
    </div>
  );
}

/** A list written one item a line; it keeps its own text, so a line being typed is never trimmed away. */
export function LinesField({
  lines,
  onLines,
  mono,
  ...labels
}: {
  lines: readonly string[];
  onLines: (lines: string[]) => void;
  mono?: boolean;
  "aria-labelledby": string;
  "aria-describedby"?: string;
}) {
  const [text, setText] = useState(lines.join("\n"));
  const rows = Math.min(10, Math.max(2, text.split("\n").length));
  const type = (typed: string) => {
    setText(typed);
    onLines(
      typed
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line !== ""),
    );
  };
  // Lines the game reads, such as "trust = 1", hold no story words.
  return mono ? (
    <TextArea
      {...labels}
      mono
      value={text}
      rows={rows}
      onChange={(event) => type(event.target.value)}
    />
  ) : (
    <NamedTextArea {...labels} value={text} rows={rows} onWords={type} />
  );
}

/** Keys that change a closed select's choice at once on Windows and Linux. */
const PICKS_AT_ONCE = /^(Arrow(Up|Down|Left|Right)|Home|End|Page(Up|Down)|\S)$/u;

/**
 * A native select that acts on a pick and goes back to its own words. A key
 * that would pick from the closed list opens it instead, so looking through
 * the choices never acts on one (WCAG 3.2.2, On Input).
 */
export function PickSelect({
  label,
  choices,
  onPick,
}: {
  label: string;
  choices: readonly { value: string; label: string }[];
  onPick: (value: string) => void;
}) {
  return (
    <select
      data-story-select=""
      aria-label={label}
      value=""
      disabled={choices.length === 0}
      onKeyDown={(event) => {
        if (event.ctrlKey || event.metaKey || event.altKey) return;
        if (!PICKS_AT_ONCE.test(event.key)) return;
        event.preventDefault();
        event.currentTarget.showPicker();
      }}
      onChange={(event) => onPick(event.target.value)}
    >
      <option value="">{label}</option>
      {choices.map((choice) => (
        <option key={choice.value} value={choice.value}>
          {choice.label}
        </option>
      ))}
    </select>
  );
}

const PATHS = { remove: "M18 6 6 18M6 6l12 12", up: "m18 15-6-6-6 6", down: "m6 9 6 6 6-6" };

export function GlyphButton({
  glyph,
  label,
  onClick,
  disabled,
}: {
  glyph: keyof typeof PATHS;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}) {
  return (
    <IconButton label={label} onClick={onClick} {...(disabled ? { disabled } : {})}>
      <svg
        width="14"
        height="14"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <path d={PATHS[glyph]} />
      </svg>
    </IconButton>
  );
}
