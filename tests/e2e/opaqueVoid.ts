import { expect, type Page } from "@playwright/test";

/** Checks that the window's body paints the theme's opaque void, `--bg-0`. */
export async function expectOpaqueVoid(page: Page): Promise<void> {
  const painted = await page.evaluate(() => {
    const probe = document.createElement("div");
    probe.style.background = "var(--bg-0)";
    document.body.appendChild(probe);
    const void0 = getComputedStyle(probe).backgroundColor;
    probe.remove();
    return { body: getComputedStyle(document.body).backgroundColor, void0 };
  });
  expect(painted.void0).toMatch(/^rgb\(/);
  expect(painted.body).toBe(painted.void0);
}
