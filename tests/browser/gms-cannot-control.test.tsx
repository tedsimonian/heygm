import type { GmsView } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { expect, test } from "vitest";
import { fakeBridge } from "./bridge";
import { ADDRESSES, openDevices, openDevicesPage, shown, unansweredOf } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * A kept GM that turned off this computer's Can control your
 * GM (docs/view.md, "Whether each answers"). The approved plan for outside
 * request #341: "With several GMs, the list shows 'MacBook Pro ·
 * this computer takes work for it · cannot control it', with no way to
 * switch to it." The switcher and Settings -> Devices say so, and neither
 * offers the switch; its row still offers Leave, as every other computer's
 * does (outside report #886).
 */

const GMS: GmsView = {
  shown: "own",
  rows: [
    {
      id: "own",
      name: "Mac mini",
      own: true,
      reach: "shown",
      runsWork: false,
      listedAsWork: false,
    },
    {
      id: "pro",
      name: "MacBook Pro",
      own: false,
      reach: "cannot-control",
      runsWork: true,
      listedAsWork: false,
    },
  ],
  joinsByAddress: true,
  keeps: true,
};

test("a GM that cut this computer's control reads Cannot control it, with no switch to it", async () => {
  const bridge = fakeBridge(freshHome());
  bridge.answer("gm:devices:gms", GMS);
  bridge.answer("gm:devices:show-gm", { shown: true });
  bridge.answer("gm:devices:list", []);
  bridge.answer("gm:devices:addresses", ADDRESSES);
  bridge.answer("gm:devices:sign-ins", []);
  bridge.answer("gm:devices:nearby", { state: "off", user: null, macs: [] });
  await openSize();
  await openWindow(bridge);

  // The switcher's menu lists it with its words, and picking it switches nothing.
  (await shown("[data-gm-switcher]")).click();
  const item = await shown('[role="menu"] [aria-disabled="true"]');
  expect(item.textContent).toContain("MacBook Pro");
  expect(item.textContent).toContain(m.devicesGmsCannotControl());
  item.click();
  expect(bridge.requests("gm:devices:show-gm")).toEqual([]);
  document.dispatchEvent(new KeyboardEvent("keydown", { key: "Escape", bubbles: true }));

  // Settings -> Devices names it beside the work it runs here, with Leave and no Switch button.
  await openDevices();
  await openDevicesPage("gm");
  const row = await shown('[data-gm-row="pro"]');
  expect(row.querySelector(".gm-devices-detail")?.textContent).toBe(
    `${m.devicesGmsCannotControl()} · ${m.settingsGmsRunsWork()}`,
  );
  expect(
    [...row.querySelectorAll("button")].map((each) => each.getAttribute("aria-label")),
  ).toEqual([m.settingsControllingLeaveNamed({ name: "MacBook Pro" })]);
  expect(unansweredOf(bridge)).toEqual([]);
});
