import { isSettingsOnly, WORD_IDS, type WordId, wordPattern } from "@shared/heygmWords";
import { findWords, WORDS_SKIPPED } from "@shared/wordMatch";
import type { WordBox } from "../design/core/WordCard";
import { leaveWords, pointWord } from "./wordStore";

/**
 * HeyGM's own words, underlined wherever the window says them (docs/words.md):
 * a CSS Custom Highlight under the text already drawn, as hidden personal
 * details are (`app/privateOnScreen.ts`), so no screen has code for it and
 * copying, selecting and assistive technology keep the text as it is. Each
 * card's page and panel underlines its own (`FRAME_WORDS_SCRIPT`).
 */

/** The highlight's name, which `words.css` draws as a line. */
const HIGHLIGHT = "inf-word";
/** How long after a change the page is read again: words that arrive one by one are read once for many. */
const READ_AFTER = 200;

/** The GM's line above the message box is a button and still text to read. */
const READ_ANYWAY = '[data-last-turn-bubble="firstmate"]';
/** Beside what a card's page skips: what the person wrote, their story, which has its own words, and the words' own cards. */
const SKIPPED = `${WORDS_SKIPPED},[data-last-turn-bubble],[data-conversation-you],[data-conversation-replaced],[data-story-screen],[data-word-card]`;
/** Where a word is underlined once: a message, a card, a Settings page, or the rest of the window. */
const PLACE =
  "[data-conversation-round],[data-last-turn-pair],[data-card-presentation],[data-settings-section],[role=dialog]";
/** Where the screen talks about HeyGM itself, so a word a game has too means HeyGM's (`isSettingsOnly`). */
const SETTINGS = "[data-settings-section]";

type Marked = { id: WordId; range: Range };

/** Underlines the words until the function it returns is called. */
export function underlineWords(): () => void {
  const highlights = globalThis.CSS?.highlights;
  if (!highlights) return () => {};
  const me = {};
  const { source, ids } = wordPattern(WORD_IDS);
  const pattern = new RegExp(source, "gu");
  const marked = new Map<Node, Marked[]>();
  let timer = 0;

  const read = () => {
    timer = 0;
    marked.clear();
    const seen = new Map<Element, Set<string>>();
    const lines = new Highlight();
    const walk = document.createTreeWalker(
      document.body,
      NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT,
      (node) =>
        !(node instanceof Element)
          ? NodeFilter.FILTER_ACCEPT
          : node.matches(SKIPPED) && !node.matches(READ_ANYWAY)
            ? NodeFilter.FILTER_REJECT
            : NodeFilter.FILTER_SKIP,
    );
    for (let node = walk.nextNode() as Text | null; node; node = walk.nextNode() as Text | null) {
      const found = findWords(node.data, pattern, ids);
      const parent = node.parentElement;
      if (found.length === 0 || !parent?.checkVisibility({ visibilityProperty: true })) continue;
      const place = parent.closest(PLACE) ?? document.body;
      const inSettings = parent.closest(SETTINGS) !== null;
      const here = seen.get(place) ?? new Set();
      seen.set(place, here);
      const words: Marked[] = [];
      for (const { id, start, end } of found) {
        if (here.has(id) || (!inSettings && isSettingsOnly(id as WordId))) continue;
        here.add(id);
        const range = document.createRange();
        range.setStart(node, start);
        range.setEnd(node, end);
        lines.add(range);
        words.push({ id: id as WordId, range });
      }
      if (words.length > 0) marked.set(node, words);
    }
    highlights.set(HIGHLIGHT, lines);
  };
  const soon = () => {
    if (timer === 0) timer = window.setTimeout(read, READ_AFTER);
  };
  const observer = new MutationObserver(soon);
  observer.observe(document.body, { childList: true, subtree: true, characterData: true });

  const wordAt = (x: number, y: number): { id: WordId; box: WordBox } | null => {
    if (marked.size === 0) return null;
    const node = document.caretPositionFromPoint(x, y)?.offsetNode;
    for (const { id, range } of (node && marked.get(node)) ?? [])
      for (const box of range.getClientRects())
        if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return { id, box };
    return null;
  };
  let on: WordId | null = null;
  let queued = 0;
  const point = (hit: { id: WordId; box: WordBox } | null, press: boolean) => {
    // No word under a move in the window: a word in a card's page is not under it either.
    if (!hit) leaveWords();
    else if (hit.id !== on || press) pointWord(me, { ...hit, press });
    on = hit?.id ?? null;
  };
  const onMove = (event: PointerEvent) => {
    if (event.pointerType !== "mouse" || queued !== 0) return;
    const { clientX, clientY, target } = event;
    // The way from a word to its card, and the card itself, are the card's own.
    if (target instanceof Element && target.closest("[data-word-card]")) {
      on = null;
      return;
    }
    queued = requestAnimationFrame(() => {
      queued = 0;
      point(event.buttons === 0 ? wordAt(clientX, clientY) : null, false);
    });
  };
  const onClick = (event: MouseEvent) => {
    // A press on the GM's line opens the conversation, which says the word too: no card, not even one on its way.
    if (event.target instanceof Element && event.target.closest(READ_ANYWAY)) {
      point(null, false);
      return;
    }
    const hit = wordAt(event.clientX, event.clientY);
    if (hit && document.getSelection()?.isCollapsed !== false) point(hit, true);
  };
  // A frame takes the pointer's moves from here on, and says its own words.
  const onOver = (event: PointerEvent) => {
    if (event.target instanceof HTMLIFrameElement) point(null, false);
  };
  const onGone = () => point(null, false);
  window.addEventListener("pointermove", onMove, { passive: true });
  window.addEventListener("pointerover", onOver, { passive: true });
  document.documentElement.addEventListener("pointerleave", onGone);
  window.addEventListener("click", onClick);
  read();
  return () => {
    observer.disconnect();
    window.clearTimeout(timer);
    cancelAnimationFrame(queued);
    window.removeEventListener("pointermove", onMove);
    window.removeEventListener("pointerover", onOver);
    document.documentElement.removeEventListener("pointerleave", onGone);
    window.removeEventListener("click", onClick);
    highlights.delete(HIGHLIGHT);
    leaveWords();
  };
}
