import { type RefObject, useLayoutEffect } from "react";
import { closerPlace, HOLE_AIR } from "../../character/crew/closerPlace";

const px = (value: number) => `${Math.round(value)}px`;

/**
 * Puts the list of finished work beside the board's case, which stays lit, so
 * the open case shows what the list names. With no case on the screen, as
 * before anyone has worked, the list stays in the middle like the others.
 */
export function useBesideCase(
  list: RefObject<HTMLElement | null>,
  light: RefObject<HTMLElement | null>,
  on: boolean,
): void {
  useLayoutEffect(() => {
    const held = document.querySelector<HTMLElement>('[data-crew-place="case"]');
    const panel = list.current;
    const hole = light.current;
    const room = panel?.parentElement;
    if (!on || !held || !panel || !hole || !room) return;
    const place = () => {
      const box = held.getBoundingClientRect();
      const there = box.width > 0;
      room.toggleAttribute("data-beside", there);
      if (!there) return;
      const within = room.getBoundingClientRect();
      const style = getComputedStyle(room);
      const top = within.top + Number.parseFloat(style.paddingTop);
      const bottom = within.bottom - Number.parseFloat(style.paddingBottom);
      const at = closerPlace(
        box,
        { width: panel.offsetWidth, height: panel.offsetHeight },
        { within: { left: within.left, right: within.right, top, bottom }, avoid: [] },
      );
      panel.style.left = px(at.x - within.left);
      panel.style.top = px(at.y - within.top);
      panel.style.maxHeight = px(at.most);
      hole.style.left = px(box.left - within.left - HOLE_AIR);
      hole.style.top = px(box.top - within.top - HOLE_AIR);
      hole.style.width = px(box.width + HOLE_AIR * 2);
      hole.style.height = px(box.height + HOLE_AIR * 2);
    };
    place();
    // The board makes room while it is open, and the list grows and shrinks.
    const moved = new MutationObserver(place);
    moved.observe(held, { attributes: true, attributeFilter: ["style", "hidden"] });
    const sized = new ResizeObserver(place);
    for (const part of [room, panel, held]) sized.observe(part);
    return () => {
      moved.disconnect();
      sized.disconnect();
    };
  }, [list, light, on]);
}
