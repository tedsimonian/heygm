import { remotePolicyLine } from "@shared/remoteAccessWords";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { gone, shown, unansweredOf } from "./devicesTab";
import { seededHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * With `disableRemoteAccess` set, the first launch offers no Use another
 * computer and shows the organization's line in place of it (INF-17124, found with the admin
 * guide's sample profile installed): the shell refuses every join under that
 * policy, so those choices were dead ends (docs/view.md, docs/first-launch.md).
 */

test("a computer with remote access turned off offers only This computer at its first launch", async () => {
  const home = await seededHome();
  const read = home["inf:policy:get"];
  if (!read || typeof read === "function") throw new Error("The home answers no policy");
  expect(read.effective.disableRemoteAccess).toBe(true);
  const bridge = fakeBridge(home);
  await openSize();
  await openWindow(bridge);

  // Section: this computer alone, and the organization's line where the way to the others was.
  const start = await shown("[data-gate-another-ai], [data-gate-main='choose']");
  const gate = document.querySelector<HTMLElement>('[data-first-run-gate="open"]') as HTMLElement;
  expect(document.querySelector("[data-gate-where-open]")).toBeNull();
  expect(gate.querySelector("[data-gate-choice]")).toBeNull();
  expect(gate.querySelector("[data-gate-later]")).toBeNull();
  expect(gate.querySelector("[data-gate-policy]")?.textContent).toBe(
    remotePolicyLine(read.effective),
  );
  expect(gate.querySelector("[data-join-another-mac]")).toBeNull();

  // Section: the AIs still open, by keys, and Back comes back with no other computer offered.
  start.focus();
  await userEvent.keyboard("{Enter}");
  await expect
    .poll(() => gate.querySelectorAll("[data-connect-provider]").length)
    .toBeGreaterThan(0);
  await gone("[data-join-another-mac]");
  await userEvent.click(await shown('[data-gate-back="list"]'));
  await shown("[data-gate-main]");
  expect(document.querySelector("[data-gate-where-open]")).toBeNull();
  expect(unansweredOf(bridge)).toEqual([]);
});
