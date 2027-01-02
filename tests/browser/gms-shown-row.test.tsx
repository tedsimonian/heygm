import type { GmsView } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { expect, test } from "vitest";
import { fakeBridge } from "./bridge";
import { ADDRESSES, openDevices, openDevicesPage, shown, unansweredOf } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * Settings -> Devices, Your GMs (design skill components/devices/
 * DevicesTab, "Your GMs"). The person's asks: "make the distinction
 * between the active one and inactive one more clear", then "the active one
 * should remain normal, while inactive ones use gray" and "the show button
 * should say switch". The shown row keeps its bright name and the only
 * glowing dot; every other row is gray with a Switch button, and one that
 * does not answer from here keeps its warning dot. Each other computer's
 * row offers Leave beside it (outside report #886: a kept GM's row
 * offered no way out while another was shown).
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
      reach: "answers",
      runsWork: false,
      listedAsWork: false,
    },
    {
      id: "studio",
      name: "Mac Studio",
      own: false,
      reach: "not-answering",
      runsWork: false,
      listedAsWork: false,
    },
  ],
  joinsByAddress: true,
  keeps: true,
};

/** A token as the page resolves it, read off a probe so no color is typed here. */
function token(property: "color" | "background-color", name: string): string {
  const probe = document.createElement("span");
  probe.style.setProperty(property, `var(${name})`);
  document.body.append(probe);
  const value = getComputedStyle(probe).getPropertyValue(property);
  probe.remove();
  return value;
}

const row = (id: string) =>
  document.querySelector<HTMLElement>(`[data-gm-row="${id}"]`) as HTMLElement;
const dot = (id: string) => getComputedStyle(row(id).querySelector(".gm-devices-dot") as Element);
const nameColor = (id: string) =>
  getComputedStyle(row(id).querySelector(".gm-devices-name") as Element).color;
const buttons = (id: string) =>
  [...row(id).querySelectorAll("button")].map((each) => ({
    text: each.textContent,
    name: each.getAttribute("aria-label"),
  }));

test("the shown GM keeps its look, and every other one is gray with Switch", async () => {
  const bridge = fakeBridge(freshHome());
  bridge.answer("gm:devices:gms", GMS);
  bridge.answer("gm:devices:list", []);
  bridge.answer("gm:devices:addresses", ADDRESSES);
  bridge.answer("gm:devices:sign-ins", []);
  bridge.answer("gm:devices:nearby", { state: "off", user: null, macs: [] });
  await openSize();
  await openWindow(bridge);
  await openDevices();
  await openDevicesPage("gm");
  await shown('[data-gm-row="studio"]');

  expect(nameColor("own"), "the shown name stays bright").toBe(token("color", "--fg-1"));
  expect(nameColor("pro"), "an answering GM's name is gray").toBe(token("color", "--fg-3"));
  expect(nameColor("studio"), "one not answering is gray too").toBe(token("color", "--fg-3"));

  expect(dot("own").backgroundColor, "the shown dot").toBe(token("background-color", "--ok"));
  expect(dot("own").boxShadow, "the shown dot glows").not.toBe("none");
  expect(dot("pro").backgroundColor, "an answering GM's dot is gray").toBe(
    token("background-color", "--idle"),
  );
  expect(dot("pro").boxShadow, "and does not glow").toBe("none");
  expect(dot("studio").backgroundColor, "one not answering from here still warns").toBe(
    token("background-color", "--warn"),
  );
  expect(dot("studio").boxShadow, "and does not glow").toBe("none");

  expect(buttons("own"), "the shown own GM has no button").toEqual([]);
  expect(buttons("pro")).toEqual([
    {
      text: m.settingsGmsSwitch(),
      name: m.settingsGmsSwitchNamed({ name: "MacBook Pro" }),
    },
    {
      text: m.settingsControllingLeaveButton(),
      name: m.settingsControllingLeaveNamed({ name: "MacBook Pro" }),
    },
  ]);
  expect(buttons("studio")).toEqual([
    {
      text: m.settingsGmsSwitch(),
      name: m.settingsGmsSwitchNamed({ name: "Mac Studio" }),
    },
    {
      text: m.settingsControllingLeaveButton(),
      name: m.settingsControllingLeaveNamed({ name: "Mac Studio" }),
    },
  ]);
  expect(unansweredOf(bridge)).toEqual([]);
});
