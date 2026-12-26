import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** Model text is a DOM layer following the cartridges, not canvas text. */
export function crewModelNames(page: Page) {
  return page.locator("[data-crew-model-name]").filter({ visible: true });
}

export function crewModelName(page: Page, taskId: string) {
  return page.locator(`[data-crew-model-name="${taskId}"]`).filter({ visible: true });
}

export async function crewModelNameLayout(page: Page) {
  // Read after the paint that follows a resize/reduced-motion change.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  return crewModelNames(page).evaluateAll((elements) =>
    elements.map((element) => {
      const anchor = element.parentElement;
      const canvas = element
        .closest("[data-crew-formation]")
        ?.querySelector('[data-crew-layer="near"]');
      if (!anchor || !canvas) throw new Error("Crew name placement is missing");
      const box = (element: Element) => {
        const { x, y, width, height } = element.getBoundingClientRect();
        return { x, y, width, height };
      };
      return {
        id: element.getAttribute("data-crew-model-name"),
        name: element.textContent ?? "",
        aria: element.getAttribute("aria-label"),
        box: box(element),
        anchor: box(anchor),
        canvas: box(canvas),
        lineHeight: Number.parseFloat(getComputedStyle(element).lineHeight),
        fontSize: Number.parseFloat(getComputedStyle(element).fontSize),
        labelTypeSize: Number.parseFloat(getComputedStyle(element).getPropertyValue("--text-xs")),
        truncated: element.scrollWidth > element.clientWidth,
      };
    }),
  );
}

/**
 * How each crewmate's cartridge on the table looks, by task id: working,
 * asking, waiting, checking, resting or finished, as the painter says it. The
 * table's first frame writes it, so a read right after launch waits for that.
 */
export async function crewLooks(page: Page): Promise<Record<string, string>> {
  const near = page.locator("canvas[data-cartridges]");
  await expect(near, "The crew's table is not painted yet").toHaveCount(1);
  const said = (await near.getAttribute("data-cartridges")) ?? "";
  return Object.fromEntries(
    said
      .split(" ")
      .filter(Boolean)
      .map((one) => [one.slice(0, one.indexOf(":")), one.slice(one.lastIndexOf(":") + 1)]),
  );
}

/** How many crewmates are on the table or on their way to it. */
export async function crewOnTable(page: Page): Promise<number> {
  return Object.values(await crewLooks(page)).filter((look) => look !== "finished").length;
}

/** Busy-state wait, not a visibility promise: cards hide the still-running frame. */
export async function waitForFirstmateIdle(page: Page, timeout = 30_000): Promise<void> {
  // The canvas mounts reading idle before its first frame starts the opening
  // greet, so a label on a character that has drawn nothing is not an idle.
  // A character that cannot be seen, behind a card, gives back its canvas's
  // pixels on its first step (character/motion.ts, `releaseCanvas`): a
  // 0-wide canvas has stepped, so its label is current.
  await expect
    .poll(
      () =>
        page
          .getByRole("img", { name: /^First mate - /, includeHidden: true })
          .evaluateAll((nodes) =>
            nodes.map((node) => {
              const canvas = node as HTMLCanvasElement;
              const blank = document.createElement("canvas");
              blank.width = canvas.width;
              blank.height = canvas.height;
              const drawn = canvas.toDataURL() !== blank.toDataURL();
              return drawn || canvas.width === 0 ? canvas.getAttribute("aria-label") : "undrawn";
            }),
          ),
      { timeout, intervals: [100] },
    )
    .toEqual(["First mate - idle"]);
}

/** The summary beside the crewmate being read; DOM, never canvas text. */
export function crewSummary(page: Page) {
  return page.locator("[data-crew-summary]");
}

/** The task id of the crewmate the pointer (or the keyboard) is on, or null. */
export function crewInspecting(page: Page): Promise<string | null> {
  return page.locator("[data-crew-formation]").getAttribute("data-crew-inspecting");
}

/** After the paint that follows the last input. */
export function nextFrame(page: Page): Promise<void> {
  return page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
}

/** The formation's centre on screen and how far it is fitted to the window. */
export function crewFormation(page: Page) {
  return page.locator("[data-crew-formation]").evaluate((el) => {
    const { left, top, width, height } = el.getBoundingClientRect();
    return {
      x: left + width / 2,
      y: top + height / 2,
      scale: width / (el as HTMLElement).offsetWidth,
    };
  });
}

/**
 * Point at a crewmate's cartridge the way a person does: once it has landed
 * at its place on the table (`wanted`, when a task id is given, or any
 * crewmate). The helper moves no pointer while it waits. Returns the task id
 * the pointer is on and where the pointer was left resting on it.
 */
export async function pointAtCrewmate(
  page: Page,
  wanted?: string,
): Promise<{ id: string; x: number; y: number }> {
  const near = page.locator('canvas[data-crew-layer="near"]');
  let placed: { id: string; x: number; y: number } | undefined;
  await expect
    .poll(
      async () => {
        const said = (await near.getAttribute("data-cartridges-at")) ?? "";
        placed = said
          .split(" ")
          .filter(Boolean)
          .map((one) => {
            const cut = one.lastIndexOf(":");
            const [x = 0, y = 0] = one
              .slice(cut + 1)
              .split(",")
              .map(Number);
            return { id: one.slice(0, cut), x, y };
          })
          .find(({ id }) => !wanted || id === wanted);
        return placed !== undefined;
      },
      {
        message: `Crewmate${wanted ? ` ${wanted}` : ""} has no cartridge on the table`,
        timeout: 30_000,
      },
    )
    .toBe(true);
  if (!placed) throw new Error("lost the crewmate's cartridge");
  const { id } = placed;
  const at = placed;
  let point = { x: 0, y: 0 };
  // The scene may still be gliding to its fit, so each try reads where it stands now.
  await expect
    .poll(async () => {
      const { x, y, scale } = await crewFormation(page);
      point = { x: x + at.x * scale, y: y + at.y * scale };
      await page.mouse.move(point.x, point.y);
      await nextFrame(page);
      return crewInspecting(page);
    })
    .toBe(id);
  return { id, ...point };
}
