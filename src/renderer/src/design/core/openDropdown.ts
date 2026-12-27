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
 * Closed, a letter opens the list on the first choice that starts with it. The
 * browser's own answer is to change the choice at once, unseen, which for a
 * setting is a change nobody asked for. The letters after it go on with the same
 * word, so they are matched here too, and one letter pressed again goes to the
 * next choice that starts with it. Tab in the open list takes the choice
 * the focus is on and goes on, as it does in the menus people know (the ARIA
 * select-only combobox pattern).
 */
export function keepOpenDropdownKeys(): void {
  window.addEventListener(
    "keydown",
    (event) => {
      if (event.target instanceof HTMLOptionElement) {
        event.stopImmediatePropagation();
        if (event.key === "Tab") take(event.target);
        const select = event.target.closest("select");
        if (!select || !isLetter(event)) return;
        event.preventDefault();
        matching(select, event, event.target)?.focus();
      } else if (event.target instanceof HTMLSelectElement && isLetter(event)) {
        event.preventDefault();
        if (event.target.matches(":open")) return;
        event.target.showPicker();
        matching(event.target, event)?.focus();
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

/** Makes an option the choice, and tells the page as the browser's own pick does. */
function take(option: HTMLOptionElement): void {
  const select = option.closest("select");
  if (!select || option.selected || option.disabled) return;
  option.selected = true;
  select.dispatchEvent(new Event("input", { bubbles: true }));
  select.dispatchEvent(new Event("change", { bubbles: true }));
}

/** The letters typed so far, forgotten after a pause as long as the browser's own. */
let word = "";
let typedAt = 0;
const WORD_ENDS_MS = 1_000;

/** The choice the letters typed so far start, in the person's language. */
function matching(
  select: HTMLSelectElement,
  event: KeyboardEvent,
  from?: HTMLOptionElement,
): HTMLOptionElement | undefined {
  const letter = event.key.toLocaleLowerCase();
  word = from && event.timeStamp - typedAt < WORD_ENDS_MS ? word + letter : letter;
  typedAt = event.timeStamp;
  const starting = (words: string) =>
    [...select.options].filter(
      (option) => !option.disabled && option.text.trim().toLocaleLowerCase().startsWith(words),
    );
  const whole = starting(word);
  if (whole.length > 0 && word.length > 1) return from && whole.includes(from) ? from : whole[0];
  if ([...word].some((each) => each !== letter)) return undefined;
  const same = starting(letter);
  return same[(from ? same.indexOf(from) + 1 : 0) % same.length];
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
