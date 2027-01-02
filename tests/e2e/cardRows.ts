import type { Page } from "@playwright/test";

/**
 * Where cards side by side break the one rule they share (the design skill's
 * readme, "Cards in a row"): one height for the row, and the buttons that end
 * each card on one line. A card is a bordered box, or a tall button that is
 * pressed as a whole, such as a choice; a fold opens alone, so it is none.
 * Each fault names the row's own marker and the cards' edges in pixels.
 */
export function unevenCardRows(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const CONTROL = "button, a[href], input, select, textarea, [role=button]";
    const shown = (el: Element) => {
      const { width, height } = el.getBoundingClientRect();
      return width > 0 && height > 0 && getComputedStyle(el).visibility === "visible";
    };
    const card = (el: Element) => {
      const style = getComputedStyle(el);
      const edges = [style.borderTopWidth, style.borderLeftWidth, style.borderRightWidth];
      return (
        shown(el) &&
        !el.matches("details") &&
        (!el.matches(CONTROL) || (el.matches("button") && el.clientHeight >= 48)) &&
        edges.every((edge) => Number.parseFloat(edge) > 0) &&
        el.getBoundingClientRect().width >= 120
      );
    };
    const named = (el: Element) => {
      const marker = [...el.attributes].find(({ name }) => name.startsWith("data-"))?.name;
      return marker ?? (el.className.toString() || el.tagName.toLowerCase());
    };
    const apart = (values: number[]) => Math.max(...values) - Math.min(...values) > 1;
    const faults: string[] = [];
    for (const row of document.querySelectorAll("body *")) {
      if (row.children.length < 2) continue;
      const byTop = new Map<number, Element[]>();
      for (const child of row.children)
        if (card(child)) {
          const top = Math.round(child.getBoundingClientRect().top);
          byTop.set(top, [...(byTop.get(top) ?? []), child]);
        }
      for (const cards of byTop.values()) {
        if (cards.length < 2) continue;
        const bottoms = cards.map((el) => Math.round(el.getBoundingClientRect().bottom));
        if (apart(bottoms)) faults.push(`${named(row)}: cards end at ${bottoms.join(", ")}`);
        // The controls a card ends with: the lowest one, when no words stand under it.
        const feet = cards.flatMap((el) => {
          const last = [...el.querySelectorAll(CONTROL)]
            .filter(shown)
            .map((control) => control.getBoundingClientRect().bottom)
            .sort((a, b) => b - a)[0];
          return last === undefined ? [] : [Math.round(last)];
        });
        if (feet.length > 1 && apart(feet))
          faults.push(`${named(row)}: buttons end at ${feet.join(", ")}`);
      }
    }
    return [...new Set(faults)];
  });
}
