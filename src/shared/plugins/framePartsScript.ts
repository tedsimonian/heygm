/**
 * Trusted bridge code for a long card body in short tabs
 * (docs/card-authoring.md, "Tabs in a long card"), spliced into
 * `FRAME_FORM_SCRIPT` (./frameFormScript.ts) where it reads the form's own
 * helpers.
 *
 * A live body that shows something to look at or try and asks two or more
 * questions, or goes on for long, is read in parts: `try` holds the picture
 * or the preview with the words around it, `ask` the questions with their
 * headings, `more` the long words after them. Every reading says which parts
 * there are and which one shows (`parts`), and a `part` message shows one.
 * A step to a question or a wait on one shows its part first, so no question
 * is ever out of reach. A body that asks one question at a time has its pages
 * instead (./framePagesScript.ts). The body's markup stays as it was written.
 */
export const FRAME_PARTS_SCRIPT = `  var PART_WORDS = 60;
  function partBlocks() {
    var blocks = function (box) {
      return Array.prototype.filter.call(box.children, function (child) { return !/^(SCRIPT|STYLE|TEMPLATE|LINK|META)$/.test(child.tagName) && !child.hidden; });
    };
    var found = blocks(document.body);
    while (found.length === 1 && /^(DIV|SECTION|ARTICLE|MAIN|FORM)$/.test(found[0].tagName) && found[0].children.length > 1) found = blocks(found[0]);
    return found;
  }
  function readParts() {
    if (form.page === undefined || form.locked || pageRoots().length) return null;
    var blocks = partBlocks();
    var asked = questions().filter(function (group) { return group.controls.some(function (control) { return kindOf(control) !== "hidden"; }); });
    var media = "canvas, iframe, video, img, svg[viewBox], figure";
    var seen = -1;
    var of = blocks.map(function (block, index) {
      var asks = asked.some(function (group) { return group.controls.some(function (control) { return block.contains(control); }); });
      if (asks && !block.querySelector("canvas, iframe")) return "ask";
      if (block.matches(media) || block.querySelector(media)) { if (seen < 0) seen = index; return "try"; }
      return "";
    });
    if (seen < 0) return null;
    var words = 0;
    of.forEach(function (part, index) {
      if (part) return;
      // A heading goes with what it is about; words after the picture that say what to do stay with it.
      if (/^H[1-6]$/.test(blocks[index].tagName) && of[index + 1] === "ask") { of[index] = "ask"; return; }
      if (index < seen || blocks[index].closest("[data-inf-after-merge-lead]") || blocks[index].hasAttribute("data-inf-changed")) { of[index] = "try"; return; }
      of[index] = "more";
      words += (blocks[index].textContent.match(/\\S+/g) || []).length;
    });
    var asks = asked.length > 1 && of.indexOf("ask") >= 0;
    var more = words > PART_WORDS;
    if (!asks && !more) return null;
    of = of.map(function (part) { return (part === "ask" && !asks) || (part === "more" && !more) ? "try" : part; });
    return { blocks: blocks, of: of, all: ["try", "ask", "more"].filter(function (part) { return of.indexOf(part) >= 0; }) };
  }
  function dressParts() {
    var parts = readParts();
    var at = parts && parts.all.indexOf(form.part) >= 0 ? form.part : "try";
    form.parts = parts && { all: parts.all, at: at };
    document.querySelectorAll("[data-inf-part]").forEach(function (block) {
      if (!parts || parts.blocks.indexOf(block) < 0) { block.removeAttribute("data-inf-part"); block.removeAttribute("data-inf-part-off"); }
    });
    if (parts) parts.blocks.forEach(function (block, index) {
      if (block.getAttribute("data-inf-part") !== parts.of[index]) block.setAttribute("data-inf-part", parts.of[index]);
      setMark(block, "data-inf-part-off", parts.of[index] !== at);
    });
  }
  function showPart(part) {
    if (!form.parts || form.parts.at === part || form.parts.all.indexOf(part) < 0) return;
    form.part = part;
    dressParts();
    readForm();
    resize();
  }
  function showPartOf(element) {
    var block = element && element.closest("[data-inf-part-off]");
    if (block) showPart(block.getAttribute("data-inf-part"));
  }`;
