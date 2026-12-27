/**
 * Trusted bridge code for a card body that asks one question at a time
 * (docs/card-authoring.md, "One question at a time"), spliced into
 * `FRAME_FORM_SCRIPT` (./frameFormScript.ts) where it reads the form's own
 * helpers.
 *
 * The host's `form` message carries `page` where the host draws the buttons
 * around the pages. A live body with two or more picture questions is then
 * shown one question a page: every picture question is a page, and so is
 * each other question, with what stands around it. Every reading says what
 * the pages are (`pages`), and a `page` message shows one, or "all" of them
 * as a list of answers where a press on one asks for its page. The host
 * draws the box for the person's own words, so the page's own field is out
 * of sight and still holds them. The body's markup stays as it was written.
 */
export const FRAME_PAGES_SCRIPT = `  function pageRoots() {
    if (form.page === undefined || form.locked) return [];
    var sets = Array.prototype.filter.call(document.querySelectorAll("fieldset.inf-picture-options"), function (set) {
      return !!set.querySelector('input[name]:is([type="radio"], [type="checkbox"])');
    });
    if (sets.length < 2) return [];
    var roots = sets.slice();
    questions().forEach(function (group) {
      var root = group.controls.find(function (control) { return kindOf(control) !== "hidden"; });
      if (!root || sets.some(function (set) { return set.contains(root); })) return;
      while (root.parentElement && root.parentElement !== document.body && !sets.some(function (set) { return root.parentElement.contains(set); })) root = root.parentElement;
      if (roots.indexOf(root) < 0) roots.push(root);
    });
    return roots.sort(function (a, b) { return a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1; });
  }
  function pageField(root) {
    return root.querySelector("textarea[name]:not([data-inf-write-in-field])");
  }
  // A lone field's question is its label's first line; a suggestion may stand under it.
  function firstLine(field) {
    var label = field && field.labels && field.labels[0];
    var said = "";
    for (var node = label && label.firstChild; node && node.nodeName !== "BR" && node !== field; node = node.nextSibling) said += node.textContent;
    return said;
  }
  function readPages() {
    return pageRoots().map(function (root) {
      var picks = Array.prototype.filter.call(root.querySelectorAll('input[name]:is([type="radio"], [type="checkbox"])'), function (control) { return !isWriteIn(control); });
      var field = pageField(root);
      var asked = ownWording(root) || { raw: firstLine(field) };
      var page = { title: wording(asked.raw).text };
      if (picks.length) {
        var mine = picks.find(function (control) { return control.hasAttribute("data-inf-recommended"); });
        page.pick = { name: picks[0].name, picked: picks.filter(function (control) { return control.checked; }).map(function (control) { return wording(labelOf(control)).text; }) };
        if (mine && !picks.concat(Array.prototype.filter.call(root.querySelectorAll("input[data-inf-write-in]"), rowPicked)).some(function (control) { return isWriteIn(control); })) page.pick.suggested = { value: mine.value, label: wording(labelOf(mine)).text };
      }
      if (field) page.words = { name: field.name, value: field.value, hint: picks.length ? wording(labelOf(field)).text : "" };
      return page;
    });
  }
  function setMark(element, name, on) {
    if (element.hasAttribute(name) !== on) element.toggleAttribute(name, on);
  }
  // Marks what each page is and which one shows; the stylesheet does the rest.
  function dressPages() {
    var roots = pageRoots();
    var html = document.documentElement;
    var mode = roots.length ? (form.page === "all" ? "all" : "one") : "";
    if ((html.getAttribute("data-inf-paged") || "") !== mode) {
      if (mode) html.setAttribute("data-inf-paged", mode);
      else html.removeAttribute("data-inf-paged");
    }
    var at = Math.min(form.page, roots.length - 1);
    roots.forEach(function (root, index) {
      var field = pageField(root);
      setMark(root, "data-inf-page", true);
      setMark(root, "data-inf-page-on", index === at);
      var label = field && field.closest("label");
      if (field) setMark(label && root.querySelector("input[name]") ? label : field, "data-inf-page-field", true);
      setMark(root.parentElement, "data-inf-pages", true);
      // In the list each page is one button, and its controls are part of it.
      if (mode === "all") {
        root.tabIndex = 0;
        root.setAttribute("role", "button");
      } else if (root.getAttribute("role") === "button") {
        root.removeAttribute("tabindex");
        root.removeAttribute("role");
      }
      root.querySelectorAll("input, select").forEach(function (control) { control.tabIndex = mode === "all" ? -1 : 0; });
      var said = root.querySelector(":scope > [data-inf-page-words]");
      var typed = mode === "all" && field ? field.value.trim() : "";
      if (!typed) { if (said) said.remove(); return; }
      if (!said) {
        said = document.createElement("span");
        said.setAttribute("data-inf-page-words", "");
        root.appendChild(said);
      }
      if (said.textContent !== typed) said.textContent = typed;
    });
  }
  function showPage(page, focus) {
    form.page = page;
    dressPages();
    readForm();
    resize();
    if (!focus) return;
    var root = pageRoots()[page === "all" ? 0 : page];
    if (!root) return;
    var controls = page === "all" ? [] : questions().filter(function (group) { return group.controls.some(function (control) { return root.contains(control) && reachable(control); }); });
    var target = controls.length ? landing(controls[0]) : page === "all" ? root : null;
    if (target) target.focus({ preventScroll: true });
  }
  function askPage(event) {
    if (form.page !== "all" || form.locked) return false;
    var target = event.target;
    var root = target && target.closest ? target.closest("[data-inf-page]") : null;
    var at = root ? pageRoots().indexOf(root) : -1;
    if (at < 0) return false;
    event.preventDefault();
    event.stopPropagation();
    post({ type: "questioned", page: at });
    return true;
  }
  document.addEventListener("click", askPage, true);
  document.addEventListener("keydown", function (event) {
    if (!event.repeat && (event.key === "Enter" || event.key === " ") && !event.metaKey && !event.ctrlKey && !event.altKey) askPage(event);
  }, true);`;
