import * as m from "@shared/i18n/messages.generated";
import type { UpdateStatus } from "@shared/update";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * Phase 7 (docs/architecture.md §17): the update indicator with the cask
 * upgrade command. A run from source is never behind a release, so the story
 * makes the offer itself; with no installer marker in the home's own data root and a
 * stable version, the subscription is stable (docs/alpha.md "Update
 * channels"). The fresh home's core answers the rest, its upgrade
 * command written by the channel module's `upgradeCommandFor`
 * (src/core/update/updateChannels.ts), which a page cannot load.
 */

test("the update indicator opens with the cask upgrade command", async () => {
  const home = freshHome();
  const bridge = fakeBridge({
    ...home,
    "inf:update:status": {
      ...(home["inf:update:status"] as UpdateStatus),
      latestVersion: "99.0.0",
      updateAvailable: true,
    },
  });
  await openSize();
  await openWindow(bridge);
  const indicator = page.getByRole("button", { name: /Update available/ });
  await expect.element(indicator).toBeVisible();
  await userEvent.click(indicator);
  const { latestVersion, channel, upgradeCommand } = await bridge.api.update.status();
  expect(latestVersion).toBeTruthy();
  expect(channel).toBe("stable");
  expect(upgradeCommand).toBeTruthy();
  // INF-2670: the notice's line names the offer and the step a package manager's copy takes.
  const offered = () => document.querySelector("[data-update-channel] [data-update-line]");
  await expect.poll(() => offered()?.textContent).toContain(latestVersion as string);
  expect(document.querySelector("[data-update-channel]")?.getAttribute("data-update-channel")).toBe(
    "stable",
  );
  await expect.element(page.getByText(upgradeCommand, { exact: true })).toBeVisible();
  // The release page and another check wait one press deeper.
  await userEvent.click(page.getByText(m.settingsAutomationDetails(), { exact: true }));
  // INF-3405, the captain's direction B: the offered version links to its release page, and
  // Check for updates sits under it.
  await expect
    .element(page.getByRole("button", { name: latestVersion as string, exact: true }))
    .toBeVisible();
  await expect.element(page.getByRole("button", { name: "Check for updates" })).toBeVisible();
  await expect.element(page.getByRole("button", { name: "Copy command" })).toBeVisible();
  await userEvent.keyboard("{Escape}");
  await expect.poll(offered).toBeNull();
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});
