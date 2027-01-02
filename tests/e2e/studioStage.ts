import type { Page } from "@playwright/test";

/**
 * Where the stage paints each helper and program mark it shows now: the
 * point its name's anchor follows, on which a glyph's own press target
 * centres. A helper's label stands above that point and is as wide as its
 * words, so a label's box is no measure of where its helper is
 * (docs/studio-stage.md, "Studio labels").
 */
export function studioGlyphs(page: Page) {
  return page.evaluate(() =>
    [...document.querySelectorAll("[data-studio-model-name], [data-studio-mark]")].flatMap(
      (target) => {
        const anchor = target.parentElement;
        if (!anchor || target.getClientRects().length === 0) return [];
        const { x, y } = anchor.getBoundingClientRect();
        const helper = target.getAttribute("data-studio-model-name");
        return [
          {
            id: helper ?? target.getAttribute("data-studio-mark") ?? "",
            mark: helper === null,
            x,
            y,
          },
        ];
      },
    ),
  );
}

/**
 * The point of the camera's room, on the bare stage, farthest from every
 * helper, and the helpers' places it was chosen from.
 */
export async function farthestBareStage(page: Page) {
  const studio = await studioGlyphs(page);
  return page.evaluate((studio) => {
    const scene = document.querySelector("[data-studio-scene]");
    const inset = (side: string) =>
      Number.parseFloat(
        getComputedStyle(document.documentElement).getPropertyValue(`--studio-outline-${side}`),
      );
    let point: { x: number; y: number; room: number } | null = null;
    for (let y = inset("top") + 4; y < innerHeight - inset("bottom"); y += 8) {
      for (let x = inset("left") + 4; x < innerWidth - inset("right"); x += 8) {
        const at = document.elementFromPoint(x, y);
        if (!scene || !at || !(at.contains(scene) || at.matches("[data-studio-layer]"))) continue;
        const room = Math.min(...studio.map((c) => Math.hypot(c.x - x, c.y - y)));
        if (!point || room > point.room) point = { x, y, room };
      }
    }
    return { point, studio: studio.map(({ x, y }) => ({ x, y })) };
  }, studio);
}
