/**
 * While a dropdown's list is open its keys are the list's: the arrows and
 * letters move in it, Enter takes a choice and Escape closes it
 * (design/controls.css draws the list, the browser moves in it). An open list
 * holds the focus on one of its options, so a press there stops before any key
 * of the window's, where Escape would leave the screen under the list. The
 * browser still acts on it. Call once per page, before the window's own keys.
 */
export function keepOpenDropdownKeys(): void {
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.target instanceof HTMLOptionElement) event.stopImmediatePropagation();
    },
    { capture: true },
  );
}
