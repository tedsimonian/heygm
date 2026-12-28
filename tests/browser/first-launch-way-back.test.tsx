import * as m from "@shared/i18n/messages.generated";
import { NEARBY_OFF } from "@shared/nearbyMacs";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { gone, shown } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * docs/first-launch.md: Escape goes one step back on every page of the first
 * launch, and a page that asks for text holds the keyboard as it opens.
 */

test("Escape goes one step back on each page about another computer, and the link box holds the keyboard", async () => {
  await openSize();
  await openWindow(fakeBridge({ ...freshHome(), "inf:devices:nearby": NEARBY_OFF }));

  // Section: the list of AIs goes back to the first page.
  await userEvent.click(await shown("[data-gate-another-ai], [data-gate-main='choose']"));
  await shown('[data-gate-back="list"]');
  await userEvent.keyboard("{Escape}");
  await gone('[data-gate-back="list"]');
  await shown("[data-gate-main]");

  // Section: Another computer goes back to the question, then to the first page.
  await userEvent.click(await shown("[data-gate-where-open]"));
  await userEvent.click(await shown('[data-gate-choice="another"]'));
  await expect.poll(() => document.activeElement?.id).toBe("home-address");
  await userEvent.keyboard("{Escape}");
  await userEvent.click(await shown('[data-gate-choice="running"]'));

  // Section: its two ways in are cards that say what each needs, with no second heading.
  const paste = await shown("[data-join-chip]");
  expect(paste.className).toBe("fm-gate-choice");
  expect(paste.textContent).toBe(`${m.devicesJoinPasteChip()}${m.devicesJoinPasteSub()}`);
  expect(document.querySelector(".fm-gate")?.textContent).not.toContain(m.devicesJoinElsewhere());
  paste.focus();
  await userEvent.keyboard("{Enter}");
  const link = (await shown('[data-join-another-mac="paste"] input')) as HTMLInputElement;
  await expect.poll(() => document.activeElement).toBe(link);
  await userEvent.keyboard("abc");
  expect(link.value).toBe("abc");
  await userEvent.keyboard("{Escape}");
  // The keyboard is on the ways in again, never lost with the box.
  const ways = await shown('[data-join-another-mac="closed"]');
  await expect.poll(() => ways.contains(document.activeElement)).toBe(true);
  await userEvent.keyboard("{Escape}");
  await shown('[data-gate-choice="here"]');
  await userEvent.keyboard("{Escape}");
  await shown("[data-gate-main]");
});
