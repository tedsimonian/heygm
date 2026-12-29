import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import type { Page } from "@playwright/test";
import type { AxeResults } from "axe-core";

const AXE = readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");

type Known = { rule: string; screen: RegExp; most: number };

/** What axe-core finds broken on the page against WCAG 2.2 A and AA, less what is known already. */
export async function brokenOn(
  page: Page,
  screen: string,
  known: readonly Known[] = [],
): Promise<string[]> {
  await page.evaluate(AXE);
  const { violations } = await page.evaluate(() =>
    (window as unknown as { axe: { run: (...args: unknown[]) => Promise<AxeResults> } }).axe.run(
      document,
      {
        iframes: false,
        runOnly: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"],
      },
    ),
  );
  return violations.flatMap(({ id, nodes }) => {
    const old = known.find(({ rule, screen: on }) => rule === id && on.test(screen));
    if (old && nodes.length <= old.most) return [];
    return [`${screen}: ${id} at ${nodes.map((node) => node.html.slice(0, 160)).join(" ; ")}`];
  });
}
