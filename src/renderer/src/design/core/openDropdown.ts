/**
 * What a page adds to a dropdown (design/controls.css draws the list, the
 * browser moves in it). Call once per page, before the window's own keys.
 *
 * While the list is open its keys are the list's: the arrows and letters move
 * in it, Enter takes a choice and Escape closes it. An open list holds the
 * focus on one of its options, so a press there stops before any key of the
 * window's, where Escape would leave the screen under the list. The page under
 * it keeps still, so the list never comes away from its box.
 *
 * Closed, a letter opens the list. The browser's own answer is to change the
 * choice at once, unseen, which for a setting is a change nobody asked for.
 */
export function keepOpenDropdownKeys(): void {
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.target instanceof HTMLOptionElement) event.stopImmediatePropagation();
      else if (event.target instanceof HTMLSelectElement && isLetter(event)) {
        event.preventDefault();
        if (!event.target.matches(":open")) event.target.showPicker();
      }
    },
    { capture: true },
  );
  document.addEventListener("focusin", (event) => {
    if (event.target instanceof HTMLOptionElement)
      document.addEventListener("wheel", holdStill, { passive: false });
    else document.removeEventListener("wheel", holdStill);
  });
}

const isLetter = (event: KeyboardEvent): boolean =>
  event.key.length === 1 &&
  event.key !== " " &&
  !event.ctrlKey &&
  !event.metaKey &&
  !event.altKey &&
  !event.isComposing;

/** The list itself may scroll, and ends there (`overscroll-behavior`). */
function holdStill(event: WheelEvent): void {
  if (document.querySelector("select:open") === null)
    document.removeEventListener("wheel", holdStill);
  else if (!(event.target instanceof Element && event.target.closest("select")))
    event.preventDefault();
}
