/**
 * Trusted bridge code that shows words a page cuts short whole, on the
 * pointer's rest and the keyboard's focus, spliced into the bridge after
 * `FRAME_PRIVATE_SCRIPT` (./framePrivateScript.ts), whose label it draws in.
 * It is the page's half of the window's rule (`showCutWords`,
 * src/renderer/src/design/core/cutWords.ts): a line is cut by
 * `text-overflow: ellipsis` or a line clamp, and the label comes only while
 * words are really cut. A native title that says the words stands aside
 * while the label shows. What a page explains itself (`[data-record-age]`)
 * is left to it, and a hidden detail's bar says its own words first.
 */
export const FRAME_CUT_WORDS_SCRIPT = `
  var cutRest = { on: null, timer: 0, aside: null };
  var CUT_FIELDS = "input, textarea, select, [contenteditable]";
  function cutPlain(words) { return words.replace(/\\s+/g, " ").trim(); }
  function cutWordsOf(node) {
    if (!node.matches || node.matches(CUT_FIELDS) || typeof node.innerText !== "string") return "";
    var style = getComputedStyle(node);
    var across = style.textOverflow.indexOf("ellipsis") >= 0 && style.overflowX !== "visible" && node.scrollWidth - node.clientWidth > 1;
    var clamp = style.webkitLineClamp;
    var down = clamp && clamp !== "none" && style.overflowY !== "visible" && node.scrollHeight - node.clientHeight > 1;
    return across || down ? node.innerText.trim() : "";
  }
  function cutLeave() {
    clearTimeout(cutRest.timer);
    if (cutRest.on && !privacy.pointing) privateUnlabel();
    cutRest.on = null;
    if (cutRest.aside && !cutRest.aside.node.hasAttribute("title")) cutRest.aside.node.setAttribute("title", cutRest.aside.title);
    cutRest.aside = null;
  }
  function cutEnter(node, words) {
    var titled = node.closest("[title]");
    if (titled && cutPlain(titled.getAttribute("title")).indexOf(cutPlain(words)) >= 0) {
      words = titled.getAttribute("title");
      cutRest.aside = { node: titled, title: words };
      titled.removeAttribute("title");
    }
    if (words.length > 700) words = words.slice(0, 700).trim() + "\u2026";
    cutRest.on = node;
    var wait = getComputedStyle(document.documentElement).getPropertyValue("--delay-label").trim();
    var ms = parseFloat(wait) || 0;
    cutRest.timer = setTimeout(function () {
      if (cutRest.on === node && node.isConnected && !privacy.pointing) privateLabel(words, node.getBoundingClientRect());
    }, /ms$/.test(wait) ? ms : ms * 1000);
  }
  document.addEventListener("pointerover", function (event) {
    if (event.pointerType !== "mouse") return;
    var node = event.target, words = "";
    if (node && node.closest && !node.closest("[data-record-age]")) {
      while (node && node.nodeType === 1 && !(words = cutWordsOf(node))) node = node.parentElement;
    }
    if (words && node === cutRest.on) return;
    cutLeave();
    if (words) cutEnter(node, words);
  });
  document.addEventListener("pointerout", function (event) { if (!event.relatedTarget) cutLeave(); });
  document.addEventListener("focusin", function (event) {
    var control = event.target;
    cutLeave();
    if (!control || control.nodeType !== 1 || !control.matches(":focus-visible") || control.matches(CUT_FIELDS)) return;
    if (control.querySelector("[data-record-age]") || (privacy.label && !privacy.label.hidden)) return;
    var inside = [control].concat(Array.prototype.slice.call(control.querySelectorAll("*")));
    if (inside.length > 61) return;
    var lines = [];
    inside.forEach(function (node) {
      var words = cutWordsOf(node);
      if (words && !lines.some(function (line) { return line.indexOf(words) >= 0; })) lines.push(words);
    });
    if (lines.length) cutEnter(control, lines.join("\\n"));
  });
  document.addEventListener("focusout", cutLeave);
  document.addEventListener("pointerdown", cutLeave, true);
  document.addEventListener("keydown", cutLeave, true);
  document.addEventListener("scroll", cutLeave, true);
`;
