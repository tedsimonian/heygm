import { WORDS_SKIPPED } from "../wordMatch";

/**
 * Trusted bridge code that underlines HeyGM's own words in a card's page or
 * a panel (docs/words.md), as the window underlines its own
 * (`wordsOnScreen.ts`): a CSS Custom Highlight under the first place each
 * word stands in the page, so the markup, copying and assistive technology
 * keep the words as they are. The page knows no word by itself: the host's
 * `theme` message carries the pattern to look for (`WordPattern`), and a page
 * whose host sends none, a shared card's public page or a phone's, underlines
 * nothing. The page only says which word the pointer is on and where; the
 * window draws its card.
 */
export const FRAME_WORDS_SCRIPT = `
  var words = { pattern: null, ids: [], found: new Map(), pointing: null, queued: false, timer: 0, watching: false, x: 0, y: 0 };
  var WORDS_SKIPPED = ${JSON.stringify(WORDS_SKIPPED)};
  function wordsRead() {
    words.timer = 0;
    words.found.clear();
    if (!globalThis.CSS || !CSS.highlights) return;
    if (!words.pattern || !document.body) { CSS.highlights.delete("inf-word"); return; }
    var seen = new Set();
    var lines = new Highlight();
    var walk = document.createTreeWalker(document.body, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT, {
      acceptNode: function (node) {
        return node.nodeType === 1 ? (node.matches(WORDS_SKIPPED) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_SKIP) : NodeFilter.FILTER_ACCEPT;
      },
    });
    var node;
    while ((node = walk.nextNode())) {
      words.pattern.lastIndex = 0;
      var match;
      while ((match = words.pattern.exec(node.data))) {
        var at = match.indexOf(match[0], 1);
        var id = words.ids[at - 1];
        if (!id || seen.has(id) || !node.parentElement.checkVisibility({ visibilityProperty: true })) continue;
        seen.add(id);
        var range = document.createRange();
        range.setStart(node, match.index);
        range.setEnd(node, match.index + match[0].length);
        lines.add(range);
        var held = words.found.get(node) || [];
        held.push({ id: id, range: range });
        words.found.set(node, held);
      }
    }
    CSS.highlights.set("inf-word", lines);
  }
  function wordsSoon() { if (words.pattern && !words.timer) words.timer = setTimeout(wordsRead, 200); }
  function wordsSet(sent) {
    if (sent === undefined) return;
    var source = sent && typeof sent.source === "string" ? sent.source : null;
    if (source === (words.pattern && words.pattern.source)) return;
    words.pattern = source === null ? null : new RegExp(source, "gu");
    words.ids = sent && Array.isArray(sent.ids) ? sent.ids : [];
    if (words.pattern && !words.watching) {
      words.watching = true;
      new MutationObserver(wordsSoon).observe(document.documentElement, { childList: true, subtree: true, characterData: true });
    }
    wordsPoint(null, false);
    wordsRead();
  }
  function wordsAt(x, y) {
    var position = words.found.size && document.caretPositionFromPoint ? document.caretPositionFromPoint(x, y) : null;
    var held = (position && words.found.get(position.offsetNode)) || [];
    for (var i = 0; i < held.length; i++) {
      var boxes = held[i].range.getClientRects();
      for (var j = 0; j < boxes.length; j++) {
        var box = boxes[j];
        if (x >= box.left && x <= box.right && y >= box.top && y <= box.bottom) return { id: held[i].id, box: box };
      }
    }
    return null;
  }
  function wordsPoint(hit, press) {
    var id = hit ? hit.id : null;
    if (id === words.pointing && !press) return;
    words.pointing = id;
    post(hit ? { type: "word", id: id, press: press, box: { left: hit.box.left, top: hit.box.top, bottom: hit.box.bottom } } : { type: "word", id: null });
  }
  document.addEventListener("pointermove", function (event) {
    words.x = event.clientX; words.y = event.clientY;
    if (words.queued || event.pointerType !== "mouse" || (!words.found.size && !words.pointing)) return;
    words.queued = true;
    requestAnimationFrame(function () { words.queued = false; wordsPoint(wordsAt(words.x, words.y), false); });
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", function () { wordsPoint(null, false); });
  document.addEventListener("scroll", function () { wordsPoint(null, false); }, { capture: true, passive: true });
  document.addEventListener("click", function (event) {
    var hit = wordsAt(event.clientX, event.clientY);
    var chosen = document.getSelection();
    if (hit && (!chosen || chosen.isCollapsed)) wordsPoint(hit, true);
  });
  var wordsStyle = document.createElement("style");
  wordsStyle.textContent = "::highlight(inf-word){text-decoration:underline dotted 2px var(--accent);text-underline-offset:3px}";
  document.head.appendChild(wordsStyle);
`;
