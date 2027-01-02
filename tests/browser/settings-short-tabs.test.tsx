import * as m from "@shared/i18n/messages.generated";
import { SETTINGS_PAGE_IDS } from "@shared/settingsLayout";
import { beforeAll, expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { shown } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSettingsPlace } from "./settingsPlaces";
import { openSize, openWindow } from "./window";

/**
 * The person's picks on an earlier task for Settings' page list and its Keyboard page
 * (candidates 14 and 16), read from the drawn window.
 */
beforeAll(async () => {
  await openSize();
  await openWindow(fakeBridge(freshHome()));
  await userEvent.click(page.getByRole("button", { name: "Settings", exact: true }));
});

// Eight pages that fit one glance need no groups: the approved drawing spaces them evenly.
test("the eight pages stand in one even list", async () => {
  const tabs = [...document.querySelectorAll<HTMLElement>("[data-settings-tab]")];
  expect(tabs.map((tab) => tab.dataset.settingsTab)).toEqual([...SETTINGS_PAGE_IDS]);
  const box = (tab: HTMLElement) => tab.getBoundingClientRect();
  const gaps = tabs
    .slice(1)
    .map((tab, index) => Math.round(box(tab).top - box(tabs[index] as HTMLElement).bottom));
  expect(new Set(gaps).size).toBe(1);
});

test("a command is one line with its rarer controls in a menu, and those with no key wait behind a button", async () => {
  await openSettingsPlace("keys");
  const row = await shown('[data-keyboard-command="commands.search"]');
  expect([...row.querySelectorAll("button")].map((button) => button.textContent)).toEqual([
    m.settingsKeyboardRecord(),
    "",
  ]);
  expect(row.querySelector("select")).toBeNull();
  await userEvent.click(
    page.getByRole("button", { name: m.settingsKeyboardMore({ command: "Search commands" }) }),
  );
  await expect
    .element(page.getByRole("menuitemcheckbox", { name: m.settingsKeyboardOnlyNotTyping() }))
    .toHaveAttribute("aria-checked", "false");
  await expect
    .element(page.getByRole("menuitem", { name: m.settingsKeyboardRemove(), exact: true }))
    .toBeVisible();
  await userEvent.keyboard("{Escape}");

  const rows = () => [...document.querySelectorAll("[data-keyboard-command]")];
  const keyless = () => rows().filter((one) => !one.querySelector("[data-keyboard-key]")).length;
  expect(keyless()).toBe(0);
  const listed = rows().length;
  const button = await shown("[data-keyboard-keyless]");
  expect(button.getAttribute("aria-expanded")).toBe("false");
  const waiting = Number(/\d+/.exec(button.textContent ?? "")?.[0]);
  expect(waiting).toBeGreaterThan(0);
  button.focus();
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => rows().length).toBe(listed + waiting);
  expect(keyless()).toBe(waiting);
  expect(document.activeElement).toBe(button);

  // A search reaches a command with no key without the button.
  await userEvent.keyboard("{Enter}");
  await expect.poll(() => rows().length).toBe(listed);
  const automation = '[data-keyboard-command="settings.automation"]';
  expect(document.querySelector(automation)).toBeNull();
  await userEvent.fill(
    await page.elementLocator(await shown("[data-keyboard-search] input")),
    "automation",
  );
  await shown(automation);
});
