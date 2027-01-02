import { labelEnter, labelHeld, labelLeave } from "./iconLabel";

/**
 * Words cut short to fit show whole in the app's label (./iconLabel) when the
 * pointer rests on them or the keyboard's focus reaches a control that holds
 * them (docs/keyboard.md, "Facts shown on rest"). One listener covers every
 * place, so a new part needs nothing of its own: it cuts with
 * `text-overflow: ellipsis` or a line clamp, and the label comes only while
 * words are really cut. Words cut in code, where the page never holds the
 * rest, name the whole in `data-whole-words`.
 *
 * An element with a label of its own keeps it: the whole words join it on a
 * line above, unless it says them already. A native title that says them
 * stands aside while the label shows, so the words never show twice. A
 * card's page does the same for itself (`FRAME_CUT_WORDS_SCRIPT`).
 */

/** The most letters a label says: a label cannot scroll, and words this long open whole where they are kept. */
const SAID_MAX = 700;
/** A subpixel can look like a cut; a real one is wider. */
const CUT_PX = 1;
const FIELDS = "input, textarea, select, [contenteditable]";
/** A control that holds more than this is a region, not a line a person reads on focus. */
const INSIDE_MAX = 60;

const said = (words: string) =>
  words.length > SAID_MAX ? `${words.slice(0, SAID_MAX).trimEnd()}…` : words;
const plain = (words: string) => words.replace(/\s+/g, " ").trim();

/** The whole words of `node` while its own box cuts them, else null. */
export function cutWordsOf(node: HTMLElement): string | null {
  const named = node.getAttribute("data-whole-words");
  if (named) return named;
  if (node.matches(FIELDS)) return null;
  const style = getComputedStyle(node);
  const across =
    style.textOverflow.includes("ellipsis") &&
    style.overflowX !== "visible" &&
    node.scrollWidth - node.clientWidth > CUT_PX;
  const down =
    style.webkitLineClamp !== "none" &&
    style.webkitLineClamp !== "" &&
    style.overflowY !== "visible" &&
    node.scrollHeight - node.clientHeight > CUT_PX;
  return across || down ? node.innerText.trim() || null : null;
}

/** The nearest element at or around `start` that cuts its words. */
function cutAround(start: HTMLElement): { node: HTMLElement; words: string } | null {
  for (let node: HTMLElement | null = start; node; node = node.parentElement) {
    const words = cutWordsOf(node);
    if (words) return { node, words };
  }
  return null;
}

/** Every line cut inside a control the keyboard reached, in the order it is read. */
function cutInside(control: HTMLElement): string | null {
  const own = cutWordsOf(control);
  if (own) return own;
  const inside = control.querySelectorAll<HTMLElement>("*");
  if (inside.length > INSIDE_MAX) return null;
  const lines: string[] = [];
  for (const node of inside) {
    const words = node instanceof HTMLElement && node.checkVisibility() ? cutWordsOf(node) : null;
    if (words && !lines.some((line) => line.includes(words))) lines.push(words);
  }
  return lines.join("\n") || null;
}

export function showCutWords(doc: Document): () => void {
  /** The element this listener gave a label, and the native title it set aside. */
  let given: HTMLElement | null = null;
  let aside: { node: HTMLElement; title: string } | null = null;

  const leave = () => {
    if (given) labelLeave(given);
    given = null;
    if (aside && !aside.node.hasAttribute("title")) aside.node.setAttribute("title", aside.title);
    aside = null;
  };

  const rest = (node: HTMLElement, words: string) => {
    let text = said(words);
    const titled = node.closest<HTMLElement>("[title]");
    if (titled && plain(titled.title).includes(plain(words))) {
      aside = { node: titled, title: titled.title };
      text = said(titled.title);
      titled.removeAttribute("title");
    }
    const held = labelHeld(doc);
    if (held && node.contains(held.element) && held.element !== node) return;
    if (held?.element.contains(node)) {
      if (!plain(held.text).includes(plain(text)))
        labelEnter(held.element, `${text}\n${held.text}`, held.keys);
      return;
    }
    given = node;
    labelEnter(node, text);
  };

  const onOver = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || !(event.target instanceof Element)) return;
    const start = event.target.closest<HTMLElement>("*:not(svg, svg *)");
    const cut = start && cutAround(start);
    if (cut && cut.node === given) return;
    leave();
    if (cut) rest(cut.node, cut.words);
  };
  const onOut = (event: PointerEvent) => {
    // The pointer left the window, or went into a card's page.
    if (!event.relatedTarget) leave();
  };
  const onFocusIn = (event: FocusEvent) => {
    const control = event.target;
    if (!(control instanceof HTMLElement) || !control.matches(":focus-visible")) return;
    if (control.matches(FIELDS)) return;
    const words = cutInside(control);
    leave();
    if (words) rest(control, words);
  };

  // After React's own handlers, which run on the root below the document, so a label an element has is known here.
  doc.addEventListener("pointerover", onOver);
  doc.addEventListener("pointerout", onOut);
  doc.addEventListener("focusin", onFocusIn);
  doc.addEventListener("focusout", leave);
  return () => {
    leave();
    doc.removeEventListener("pointerover", onOver);
    doc.removeEventListener("pointerout", onOut);
    doc.removeEventListener("focusin", onFocusIn);
    doc.removeEventListener("focusout", leave);
  };
}
