/**
 * A key's words as the keys a person sees on the keyboard (docs/keyboard.md,
 * "Drawn keys"): `Ctrl+Shift+L` is three keys, `⌘K S` is two and then one
 * more. Every place that names a key draws these, so a changed key changes
 * its drawing everywhere at once.
 */

/** The picture a key carries beside its name, or in its place. */
export type KeyPicture =
  | "shift"
  | "enter"
  | "tab"
  | "backspace"
  | "up"
  | "down"
  | "left"
  | "right"
  | "windows";

/** One drawn key: what is written on it, and its picture. `raw` is how the hint wrote it. */
export type KeyCapFace = { raw: string; text: string; picture?: KeyPicture };

/** Every key pressed together. */
export type KeyPressFaces = readonly KeyCapFace[];

// i18n-exempt: key names stay as the keyboard writes them (docs/i18n.md, "What stays English")
const FACES: Readonly<Record<string, Omit<KeyCapFace, "raw">>> = {
  Shift: { text: "Shift", picture: "shift" },
  Enter: { text: "Enter", picture: "enter" },
  Tab: { text: "Tab", picture: "tab" },
  Backspace: { text: "", picture: "backspace" },
  Escape: { text: "Esc" },
  PageUp: { text: "PgUp" },
  PageDown: { text: "PgDn" },
  Plus: { text: "+" },
  Minus: { text: "-" },
  "⇧": { text: "", picture: "shift" },
  "⏎": { text: "", picture: "enter" },
  "↩": { text: "", picture: "enter" },
  "⇥": { text: "", picture: "tab" },
  "⌫": { text: "", picture: "backspace" },
  "↑": { text: "", picture: "up" },
  "↓": { text: "", picture: "down" },
  "←": { text: "", picture: "left" },
  "→": { text: "", picture: "right" },
  Ctrl: { text: "Ctrl" },
  Alt: { text: "Alt" },
  Super: { text: "Super" },
  Esc: { text: "Esc" },
  Space: { text: "Space" },
  Delete: { text: "Del" },
  Home: { text: "Home" },
  End: { text: "End" },
  Insert: { text: "Ins" },
};

const MAC_MODIFIERS = /^[⌃⌥⇧⌘]$/;
// i18n-exempt: key names as a label writes them, matched and never shown
const WORD_MODIFIERS = new Set(["Ctrl", "Alt", "Shift", "Super"]);

function face(raw: string, windows: boolean): KeyCapFace {
  // i18n-exempt: the Windows key's own name
  if (raw === "Super" && windows) return { raw, text: "Win", picture: "windows" };
  return { raw, ...(FACES[raw] ?? { text: raw }) };
}

/** One key's name in words, where nothing is drawn: a field's own hint, or a spoken name. The Windows key is "Win" there. */
export function keyName(label: string, windows: boolean): string {
  return face(label, windows).text || label;
}

function isKey(word: string): boolean {
  return [...word].length === 1 || word in FACES || /^F\d{1,2}$/.test(word);
}

/** One press's keys, or nothing when `press` is not a key's name. */
function pressKeys(press: string): string[] | null {
  const words = press.split("+");
  if (words.length > 1 && words.slice(0, -1).every((word) => WORD_MODIFIERS.has(word)))
    return words;
  const glyphs = [...press];
  const at = glyphs.findIndex((glyph) => !MAC_MODIFIERS.test(glyph));
  if (at > 0) return [...glyphs.slice(0, at), glyphs.slice(at).join("")];
  return isKey(press) ? [press] : null;
}

/**
 * The keys a hint names, press by press. Words that are not keys, such as a
 * mode's name, stay one cap as they are written.
 */
export function keyCapFaces(label: string, windows = false): readonly KeyPressFaces[] {
  const presses = label.split(" ").map(pressKeys);
  if (presses.some((press) => press === null)) return [[{ raw: label, text: label }]];
  return presses.map((press) => (press ?? []).map((raw) => face(raw, windows)));
}

const OPEN = "\u2063\u2061";
const CLOSE = "\u2063\u2062";

/** A key's words, marked so that `keyWords` finds them again inside a whole sentence. */
export function markKey(label: string): string {
  return `${OPEN}${label}${CLOSE}`;
}

/** The sentence without its marks, each key by its name (`keyName`), for a screen reader and a native placeholder. */
export function withoutKeyMarks(words: string, windows: boolean): string {
  return words
    .split(OPEN)
    .map((part, at) => {
      const end = at === 0 ? -1 : part.indexOf(CLOSE);
      return end < 0 ? part : keyName(part.slice(0, end), windows) + part.slice(end + CLOSE.length);
    })
    .join("");
}

/** The key names a fixed hint writes out, in each language's own spelling, and the key each is. */
// i18n-exempt: key names as the translations write them, read and never shown
const WRITTEN: Readonly<Record<string, string>> = {
  Enter: "Enter",
  Entrée: "Enter",
  Intro: "Enter",
  Escape: "Esc",
  Esc: "Esc",
  Échap: "Esc",
  Shift: "Shift",
  Maj: "Shift",
  Mayús: "Shift",
  Ctrl: "Ctrl",
  Alt: "Alt",
  Home: "Home",
  Inicio: "Home",
  Début: "Home",
};
const LATIN = "A-Za-zÀ-ɏ";
const FIND = new RegExp(
  `${OPEN}(.+?)${CLOSE}|(?<![${LATIN}])(${Object.keys(WRITTEN).join("|")})(?![${LATIN}])`,
  "gu",
);

export type KeyWord = { words: string } | { key: string };

/**
 * A hint's sentence as its words and its keys. Only for a sentence about
 * keys: its own `Enter` or `Esc` is drawn as a key too.
 */
export function keyWords(sentence: string): KeyWord[] {
  const parts: KeyWord[] = [];
  let at = 0;
  for (const match of sentence.matchAll(FIND)) {
    if (match.index > at) parts.push({ words: sentence.slice(at, match.index) });
    const written = match[2] ?? "";
    parts.push({ key: match[1] ?? WRITTEN[written] ?? written });
    at = match.index + match[0].length;
  }
  if (at < sentence.length) parts.push({ words: sentence.slice(at) });
  return parts;
}
