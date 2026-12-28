// i18n-exempt: a selector, never shown
const TYPED_IN = "input, textarea";
/** How long a press waits for the field it adds, which a save may come before. */
const WAIT_MS = 1_500;

/**
 * Does `add`, then puts the cursor in the field it added, so what the person
 * types next lands there. `wanted` names the field when more than one is new.
 */
export function landInNew(add: () => unknown, wanted = TYPED_IN): void {
  const fields = () => [
    ...document.querySelectorAll<HTMLElement>(`[data-story-screen] :is(${wanted})`),
  ];
  const before = new Set(fields());
  const until = performance.now() + WAIT_MS;
  add();
  const look = () => {
    // Somebody already typing elsewhere keeps the cursor.
    if (document.activeElement?.matches(TYPED_IN)) return;
    const added = fields().find((field) => !before.has(field));
    if (added) {
      added.focus({ preventScroll: true });
      added.scrollIntoView({ block: "center" });
    } else if (performance.now() < until) requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
}
