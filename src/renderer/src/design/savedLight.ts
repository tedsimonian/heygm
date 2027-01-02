import { motionEase, motionToken } from "./motion";

/**
 * What a save looks like, in the Editors and in Story: the thing that changed
 * dips, one light runs from it to the lamp that says it is in the game, and
 * the lamp blinks once. It plays once, and not at all under reduced motion.
 */
export function runLight(from: Element | null | undefined, lamp: Element | null): void {
  if (!lamp) return;
  const [runs, blinks] = [motionToken(lamp, "--dur-slow"), motionToken(lamp, "--dur-arrive")];
  if (runs <= 0) return;
  const easing = motionEase(lamp);
  const blink = () =>
    lamp.animate([{ scale: 1 }, { scale: 1.8, opacity: 0.5 }, { scale: 1 }], {
      duration: blinks,
      easing,
    });
  const start = from?.getBoundingClientRect();
  const end = lamp.getBoundingClientRect();
  // A thing scrolled out of sight sends no light across the page.
  if (!from || !start?.width || start.top > window.innerHeight || start.bottom < end.bottom)
    return void blink();
  from.animate([{ translate: "0 0" }, { translate: "0 6px" }, { translate: "0 0" }], {
    duration: motionToken(lamp, "--dur-quick"),
    easing,
  });
  const light = document.createElement("i");
  light.setAttribute("aria-hidden", "true");
  Object.assign(light.style, {
    position: "fixed",
    zIndex: "100",
    left: `${end.left + end.width / 2 - 6}px`,
    top: `${end.top + end.height / 2 - 6}px`,
    width: "12px",
    height: "12px",
    borderRadius: "var(--radius-xs)",
    background: "var(--accent)",
    pointerEvents: "none",
  });
  document.body.append(light);
  const x = start.left + start.width / 2 - end.left - end.width / 2;
  const y = start.top + start.height / 2 - end.top - end.height / 2;
  light.animate([{ translate: `${x}px ${y}px` }, { translate: "0 0" }], {
    duration: runs,
    easing,
  }).onfinish = () => {
    light.remove();
    blink();
  };
}
