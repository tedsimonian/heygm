import { PLATFORM_ATTRIBUTE } from "@shared/platform";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome } from "./freshHome";
import { openWindow } from "./window";

/**
 * A Mac's window draws the same three buttons in the same place as a Windows
 * or Linux one (docs/testing/same-window.md). Only the key named beside Close
 * is the Mac's own.
 */
test("a Mac's window has HeyGM's own buttons at its right, and they work", async () => {
  document.documentElement.setAttribute(PLATFORM_ATTRIBUTE, "darwin");
  const bridge = fakeBridge(freshHome());
  bridge.answer("inf:window:control", { maximized: true });
  await page.viewport(1_200, 800);
  await openWindow(bridge);
  const button = (name: string) => page.getByRole("button", { name, exact: true });

  await expect.element(button("Minimize")).toBeVisible();
  const close = button("Close window");
  await expect.element(close).toBeVisible();
  expect(close.element().getBoundingClientRect().right).toBeGreaterThan(1_200 - 32);
  await expect.element(close).toHaveAttribute("aria-keyshortcuts", "Meta+W");

  await userEvent.click(button("Maximize"));
  await expect.element(button("Restore")).toBeVisible();
  await userEvent.click(button("Minimize"));
  await userEvent.click(close);
  expect(bridge.requests("inf:window:control")).toEqual([["maximize"], ["minimize"], ["close"]]);
});
