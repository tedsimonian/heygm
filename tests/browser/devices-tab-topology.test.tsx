import type { DeviceView } from "@shared/devices";
import { setCurrentLanguage } from "@shared/i18n/current";
import * as m from "@shared/i18n/messages.generated";
import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import recoveryFont from "../../src/renderer/src/design/assets/fonts/spacegrotesk-latin.woff2?url";
import { fakeBridge } from "./bridge";
import {
  ADDRESSES,
  AIR,
  afterNextFrame,
  gone,
  MINI,
  openDevices,
  openDevicesPage,
  rowAction,
  STUDIO,
  selectDevice,
  shown,
} from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSettingsPlace } from "./settingsPlaces";
import { openWindow } from "./window";

// INF-4938: the same physical device and confirmation are selected in each
// layout; live contact is not work readiness, and saved addresses aren't live.
test("pages known peers and opens each one's own page, and shows fewer on a narrow map", async () => {
  const peers: DeviceView[] = [
    AIR,
    { ...MINI, otherVersion: { than: "older", takesWork: false, updateBy: "command" } },
    { ...STUDIO, ssh: { state: "reconnecting" } },
    ...Array.from({ length: 9 }, (_, index) => ({
      ...AIR,
      id: `fleet-${index}`,
      name: index === 0 ? "Pocket phone" : `Paired laptop ${index + 1}`,
      ...(index === 0 ? { system: "ios" as const } : {}),
      ...(index === 1
        ? { kind: "mac" as const, controlling: true, workSetup: { state: "starting" as const } }
        : { controlling: false }),
      inReach: false,
    })),
  ];
  const bridge = fakeBridge(await freshHome());
  bridge.answer("inf:devices:list", () => peers);
  bridge.answer("inf:devices:addresses", () => ({
    ...ADDRESSES,
    addresses: [...ADDRESSES.addresses, { address: "100.101.8.7", network: "private" }],
  }));
  const copy = { deviceId: MINI.id, state: "away", copyAt: 1 } as const;
  bridge.answer("inf:standby:list", () => ({ standbys: [copy] }));
  bridge.answer("inf:standby:saved-addresses", (id) =>
    id === MINI.id
      ? [
          { address: "192.168.1.51:47623", network: "local" },
          { address: "100.101.8.29:47623", network: "private" },
        ]
      : [],
  );
  await page.viewport(1330, 940);
  await openWindow(bridge);
  // Exercise the fit cache when fallback font metrics are taller than the final ones.
  const fallbackMetrics = document.createElement("style");
  fallbackMetrics.textContent = '[data-layout="map"] [data-device-select] { min-height: 200px }';
  document.head.append(fallbackMetrics);
  try {
    await openDevices();
    await openDevicesPage("network");
    await expect
      .element(page.getByRole("button", { name: m.settingsDevicesMapMode(), exact: true }))
      .toBeDisabled();
    await document.fonts.ready;
    const offPage = await shown('[data-layout="list"] [data-device-select="fleet-8"]');
    const list = page.getByRole("button", { name: m.settingsDevicesListMode(), exact: true });
    const loadFont = async (name: string) => {
      const face = new FontFace(name, `url(${recoveryFont})`);
      document.fonts.add(face);
      try {
        await face.load();
      } finally {
        document.fonts.delete(face);
      }
    };
    offPage.focus();
    await loadFont("Devices rejected retry fixture");
    await expect.element(list).toHaveFocus();
    await shown('[data-layout="list"] [data-device-select="this-mac"]');
    (await shown('[data-layout="list"] [data-device-select="fleet-8"]')).focus();
    fallbackMetrics.remove();
    await loadFont("Devices recovery fixture");
    await shown('[data-layout="map"]');
    await expect.element(list).toHaveFocus();
    await shown('[data-layout="map"] [data-device-select="this-mac"]');

    // In explicit List, font completion must only invalidate the old fit result.
    document.head.append(fallbackMetrics);
    const mapControl = page.getByRole("button", { name: m.settingsDevicesMapMode(), exact: true });
    await expect.element(mapControl).toBeDisabled();
    await userEvent.click(list);
    const focusedRow = await shown('[data-layout="list"] [data-device-select="fleet-8"]');
    focusedRow.focus();
    fallbackMetrics.remove();
    await loadFont("Devices explicit List fixture");
    await expect.element(mapControl).toBeEnabled();
    expect(document.activeElement).toBe(focusedRow);
    await shown('[data-layout="list"] [data-device-select="this-mac"]');
    await userEvent.click(mapControl);
    await shown('[data-layout="map"]');
  } finally {
    fallbackMetrics.remove();
  }
  const map = await shown('[data-layout="map"]');
  await expect.poll(() => map.querySelectorAll("[data-device-select]").length).toBe(5);
  // A reported iPhone gets a handset in both layouts; a generic view does not.
  await shown('[data-device-select="fleet-0"] [data-device-glyph="handset"]');
  await shown('[data-device-select="air"] [data-device-glyph="computer"]');
  expect(map.getBoundingClientRect().height).toBe(480);
  expect(map.querySelectorAll('path[data-contact="live"]')).toHaveLength(2);
  expect(map.querySelectorAll('path[data-contact="trying"]')).toHaveLength(1);
  for (const [id, contact, text] of [
    [MINI.id, "live", m.settingsDevicesMapNoNewWork()],
    [STUDIO.id, "trying", m.settingsDevicesMapReconnectingSsh()],
  ]) {
    expect(
      (await shown(`[data-device-select="${id}"] [data-contact="${contact}"]`)).textContent,
    ).toContain(text);
  }
  // A status the line already says stands on the line, not again under the name.
  expect((await shown('[data-topology-line="fleet-0"]')).textContent).toBe(
    m.settingsDevicesMapAway(),
  );
  expect(document.querySelector('[data-device-select="fleet-0"] [data-contact]')).toBeNull();
  expect((await shown('[data-device-select="studio"] .fm-topology-progress')).textContent).toBe(
    m.settingsDevicesMapWaitingForWork(),
  );
  const ways = await shown("[data-device-ways]");
  expect(ways.querySelector("[data-device-way]")?.getAttribute("data-device-way")).toBe("private");
  expect(bridge.requests("inf:standby:saved-addresses")).toEqual([]);
  await userEvent.click(page.getByRole("button", { name: "Next", exact: true }));
  expect(
    (await shown('[data-device-select="fleet-1"] [data-contact="live"]')).textContent,
  ).toContain(m.settingsDevicesMapWorkNotReady());
  expect((await shown('[data-device-select="fleet-1"] .fm-topology-progress')).textContent).toBe(
    m.settingsDevicesSettingUp(),
  );
  // Each page keeps this computer in the middle, with four others around it.
  await expect.poll(() => map.querySelectorAll("[data-device-select]").length).toBe(5);
  await userEvent.click(page.getByRole("button", { name: "Next", exact: true }));
  await shown('[data-device-select="fleet-8"]');
  await expect.poll(() => map.querySelectorAll("[data-device-select]").length).toBe(5);
  await userEvent.click(page.getByRole("button", { name: "Previous", exact: true }));
  await userEvent.click(page.getByRole("button", { name: "Previous", exact: true }));

  // A computer on the map opens that computer's own page, from the keyboard too.
  (await shown('[data-device-select="this-mac"]')).focus();
  await userEvent.keyboard("{ArrowRight}{ArrowRight}{Enter}");
  const miniRow = await shown('[data-device-row="mini"]');
  expect(miniRow.textContent?.split(MINI.remoteLogin ?? "")).toHaveLength(2);
  const saved = await shown("[data-device-saved-addresses]");
  expect(saved.textContent).toContain("Last reported for takeover");
  expect(saved.querySelector("dd")?.textContent).toBe("100.101.8.29:47623");
  await userEvent.click(await rowAction("mini", "remove"));
  await shown('[data-device-removing="mini"]');
  await page.getByRole("button", { name: "Keep it", exact: true }).click();
  await gone("[data-device-removing]");
  bridge.push("inf:standby:views", { standbys: [] });
  await gone("[data-device-saved-addresses]");

  // Every device stands in List, a phone with its handset, and a narrow window shows fewer on the map
  // (the approved plan for the Tailscale marks: the fit check counts the words).
  await openDevicesPage("network");
  await userEvent.click(page.getByRole("button", { name: "List", exact: true }));
  await shown('[data-layout="list"] [data-device-select="fleet-0"] [data-device-glyph="handset"]');
  await userEvent.click(page.getByRole("button", { name: "Map", exact: true }));
  const stage = await shown('[data-layout="map"]');
  await page.viewport(420, 940);
  // A narrow map keeps this computer with two others, and List still holds all thirteen.
  await expect.poll(() => stage.querySelectorAll("[data-device-select]").length).toBe(3);
  await userEvent.click(page.getByRole("button", { name: "List", exact: true }));
  await expect.poll(() => stage.querySelectorAll("[data-device-select]").length).toBe(13);
  await page.viewport(1330, 940);

  // A computer that leaves the list takes its page and its question with it.
  await selectDevice("mini");
  await userEvent.click(await rowAction("mini", "remove"));
  await shown('[data-device-removing="mini"]');
  bridge.push(
    "inf:devices",
    peers.filter((peer) => peer.id !== MINI.id),
  );
  await gone('[data-device-row="mini"]');
  await gone('[data-device-removing="mini"]');
  const local: DeviceView = {
    id: MINI.id,
    name: MINI.name,
    kind: MINI.kind,
    pairedAt: MINI.pairedAt,
    heldOnLocalNetwork: true,
    inReach: false,
  };
  const withMini = (device: DeviceView) =>
    peers.map((peer) => (peer.id === device.id ? device : peer));
  bridge.push("inf:devices", withMini(local));
  await selectDevice("mini");
  await gone('[data-device-removing="mini"]');
  await userEvent.click(
    page.getByRole("button", {
      name: m.settingsDevicesAddByAddressNamed({ device: local.name }),
    }),
  );
  await shown('[data-device-address-change="mini"]');
  bridge.push("inf:devices", withMini({ ...local, heldOnLocalNetwork: false }));
  await gone('[data-device-address-change="mini"]');
  const restored = { ...local, name: "Workshop" };
  bridge.push("inf:devices", withMini(restored));
  await expect
    .poll(() => document.querySelector('[data-device-row="mini"]')?.textContent)
    .toContain(restored.name);
  expect(document.querySelector('[data-device-address-change="mini"]')).toBeNull();
  expect(bridge.requests("inf:devices:remove")).toEqual([]);

  // The longest words keep the map too, with fewer computers on a page.
  // Use the same mounted window: this browser fixture installs a single bridge.
  const retry: DeviceView = {
    ...STUDIO,
    ssh: { state: "reconnecting" },
    workSetup: { state: "starting" },
  };
  const localized = [...Array.from({ length: 9 }, (_, i) => ({ ...AIR, id: `peer-${i}` })), retry];
  try {
    setCurrentLanguage("de");
    // A new language draws Settings again from its first page.
    await gone("[data-devices]");
    await openSettingsPlace("devices");
    bridge.push("inf:devices", localized);
    await openDevicesPage("network");
    await shown('[data-layout="map"]');
    const next = page.getByRole("button", { name: m.settingsDevicesMapNext(), exact: true });
    for (let turn = 0; turn < 9; turn++) {
      if (document.querySelector('[data-device-select="studio"]')) break;
      (await next.element()).focus();
      await userEvent.keyboard("{Enter}");
      await afterNextFrame();
    }
    const retryTile = await shown('[data-layout="map"] [data-device-select="studio"]');
    expect(retryTile.textContent).toContain(m.settingsDevicesMapReconnectingSsh());
    expect(retryTile.textContent).toContain(m.settingsDevicesMapWaitingForWork());
    expect(retryTile.textContent).toContain(m.settingsDevicesSettingUp());
  } finally {
    setCurrentLanguage("en");
  }
});
