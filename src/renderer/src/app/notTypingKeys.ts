import { hasNotTypingKeys, type KeyPress } from "@shared/keyboard";
import { TYPING_CONTROL_SELECTOR } from "@shared/keyboardOffer";
import { installedBindings } from "../design/core/installedKeys";
import { focusWithRing } from "../design/focus";
import { offerNotTypingKey } from "./focusLanding";
import { available, modalOpen } from "./focusRecovery";
import { useShellStore } from "./store";

/** Every editing control, including a read-only prompt, keeps its keys. */
export function typingTarget(target: EventTarget): boolean {
  return (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.matches(TYPING_CONTROL_SELECTOR))
  );
}

/** Offer after the whole event: a list or control may already have used it. */
export function followNotTypingKeys(): () => void {
  const down = (event: KeyboardEvent) => {
    // Where the press went is read during dispatch, as its path is: a key this
    // page heard while a frame held its focus is that frame's to offer, even
    // once focus has come back to the page before this offer runs.
    const elsewhere =
      event.composedPath().some(typingTarget) ||
      document.activeElement instanceof HTMLIFrameElement;
    setTimeout(() => {
      if (
        !hasNotTypingKeys(installedBindings()) ||
        !document.hasFocus() ||
        document.activeElement instanceof HTMLIFrameElement ||
        !event.isTrusted ||
        event.defaultPrevented ||
        event.isComposing ||
        event.keyCode === 229 ||
        elsewhere
      )
        return;
      const press: KeyPress = {
        key: event.key,
        code: event.code,
        meta: event.metaKey,
        ctrl: event.ctrlKey,
        alt: event.altKey,
        shift: event.shiftKey,
        composing: false,
        repeat: event.repeat,
      };
      offerNotTypingKey(press);
    });
  };
  window.addEventListener("keydown", down, true);
  return () => window.removeEventListener("keydown", down, true);
}

/** The message box this page shows, while it can take words. */
function openMessageBox(): HTMLTextAreaElement | null {
  const box = document.querySelector<HTMLTextAreaElement>('textarea[name="task-prompt"]');
  return box && available(box) && !box.readOnly ? box : null;
}

/** Controls that find a row by its first letters, so a letter there is theirs. */
const TAKES_LETTERS =
  '[role="menu"], [role="menubar"], [role="listbox"], [role="combobox"], [role="tree"], [role="grid"]';

/** Whether a press writes something: a character, or an accent that waits for one. */
function writes(event: KeyboardEvent): boolean {
  if (event.repeat || event.isComposing || event.metaKey) return false;
  // Windows holds Ctrl and Alt for AltGr, which types a character.
  if ((event.ctrlKey || event.altKey) && !event.getModifierState("AltGraph")) return false;
  return event.key === "Dead" || (event.key !== " " && [...event.key].length === 1);
}

/**
 * While no letter is a command, a letter typed anywhere that is not a text
 * field starts the message (docs/keyboard.md, "Where focus lands"): the box
 * says "type", and a click on a word in the bar leaves the keyboard there.
 * The box takes focus during the press, so the browser writes this same
 * letter into it, after the words already there. Space stays the button's.
 */
export function followTypedWords(): () => void {
  const down = (event: KeyboardEvent) => {
    if (
      !event.isTrusted ||
      event.defaultPrevented ||
      !writes(event) ||
      hasNotTypingKeys(installedBindings()) ||
      modalOpen()
    )
      return;
    const path = event.composedPath();
    if (path.some(typingTarget)) return;
    if (path.some((node) => node instanceof Element && node.matches(TAKES_LETTERS))) return;
    const s = useShellStore.getState();
    if (s.commandSearchOpen || s.recordingKeys || s.pickingDictationKey || s.recording) return;
    openMessageBox()?.focus({ preventScroll: true });
  };
  // Last, once the control in focus has had its say.
  window.addEventListener("keydown", down);
  return () => window.removeEventListener("keydown", down);
}

/** The last Escape action, only for message fields and only with this layer installed. */
export function leaveMessageField(): void {
  if (!hasNotTypingKeys(installedBindings())) return;
  const active = document.activeElement;
  if (
    !(active instanceof HTMLElement) ||
    !active.matches('[name="task-prompt"], [data-card-reply] textarea')
  )
    return;
  const target = shownCard() ?? document.querySelector<HTMLElement>("[data-stage]");
  if (target && available(target)) focusWithRing(target, { preventScroll: true });
}

/**
 * With this layer installed, an Escape on a maximized card goes to the card
 * and stops there, from its controls, its buttons or its reply alike: only
 * Maximize or restore card's key, or Restore, gives the size back. Without
 * it, the Escape is left to restore the card (docs/keyboard.md).
 */
export function escapeToMaximizedCard(event?: { isComposing: boolean }): boolean {
  if (!hasNotTypingKeys(installedBindings())) return false;
  // An input method's Escape stays its own, and the card keeps its size.
  if (event?.isComposing) return true;
  const card = shownCard();
  if (card && document.activeElement !== card) focusWithRing(card, { preventScroll: true });
  return true;
}

function shownCard(): HTMLElement | undefined {
  return [...document.querySelectorAll<HTMLElement>('[data-window-region="card"]')].find(available);
}
