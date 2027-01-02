/**
 * A scene's script, one line at a time (docs/story.md, "Write"). The script
 * stays plain text, "MARA: You came back.", so a story written by hand and
 * one written here are the same; joining the lines again gives back every
 * letter, also of a script this reads no speaker in.
 */
export type ScriptLine = {
  /** Who speaks, as the script writes them with what follows, such as `MARA: `; empty for what players see. */
  lead: string;
  text: string;
  /** What stands after it: a line break, and the empty lines before the next. */
  tail: string;
};

const SPOKEN = /^(\s*([^\s:][^:\n]{0,79}?)\s*:[ \t]*)(.*)$/;

export const speakerOf = ({ lead }: Pick<ScriptLine, "lead">): string =>
  lead.trim().replace(/\s*:$/, "");

/** `isName` says which words before a colon are somebody the story knows; words all in capitals always are. */
export function scriptLines(body: string, isName: (name: string) => boolean): ScriptLine[] {
  const lines: ScriptLine[] = [];
  for (const [, text = "", tail = ""] of body.matchAll(/([^\n]*)(\n(?:[ \t]*\n)*|$)/g)) {
    if (text === "" && tail === "") continue;
    const [, lead = "", name = "", said = ""] = SPOKEN.exec(text) ?? [];
    const speaks = name !== "" && (isName(name) || isLoud(name));
    lines.push(speaks ? { lead, text: said, tail } : { lead: "", text, tail });
  }
  return lines;
}

const isLoud = (name: string) => name === name.toUpperCase() && name !== name.toLowerCase();

export const scriptText = (lines: readonly ScriptLine[]): string =>
  lines.map(({ lead, text, tail }) => lead + text + tail).join("");

/** The script with one more line after `at`, or at its end. */
export function withLine(
  lines: readonly ScriptLine[],
  line: Pick<ScriptLine, "lead" | "text">,
  at = lines.length - 1,
): ScriptLine[] {
  const before = lines.slice(0, at + 1).map((held, i) => {
    return i === at && held.tail === "" ? { ...held, tail: "\n" } : held;
  });
  const after = lines.slice(at + 1);
  return [...before, { ...line, tail: after.length > 0 ? "\n" : "" }, ...after];
}
