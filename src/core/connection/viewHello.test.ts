import { type DeviceView, deviceViewSchema } from "@shared/devices";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { connectClient } from "../../../tests/helpers/connectionClient";
import { home } from "../../../tests/helpers/connectionHome";
import type { CoreDispatch } from "../dispatcher";
import { lookFor } from "./cardCompatibility";
import { unnumberedFor, unreadLook, viewHas } from "./viewHello";

// A view that says `android` gets the rules a phone gets
// (`ios`): it has only what its hello lists, and no unnumbered push.
describe("a view's hello that says android", () => {
  const android = { protocolVersion: "16.0.0", system: "android", changes: ["card-files"] };
  const ios = { ...android, system: "ios" };
  const mac = { protocolVersion: "16.0.0", system: "macos" };

  it("has only the changes it lists, as an iPhone does, whatever major it speaks", () => {
    expect(viewHas(android, "card-files")).toBe(true);
    expect(viewHas(android, "font-choice")).toBe(false);
    expect(viewHas(ios, "font-choice")).toBe(viewHas(android, "font-choice"));
    expect(viewHas(mac, "font-choice")).toBe(true);
  });

  it("is sent no unnumbered push, as an iPhone is not", () => {
    expect(unnumberedFor(android, "computer-readings-live")).toBe("none");
    expect(unnumberedFor(ios, "computer-readings-live")).toBe("none");
    expect(unnumberedFor(mac, "computer-readings-live")).toBe("live");
  });
});

// A view reads the device list's system word strictly, so a view whose hello
// does not list `android-system` reads `ios` for an Android phone instead.
describe("a device list sent to a view that may not know android", () => {
  const pixel = { id: "d-pixel", name: "Test Pixel", kind: "view", system: "android" };
  const mac = { id: "d-mac", name: "Studio Mac", kind: "work", system: "macos" };
  const older = { protocolVersion: "16.0.0", system: "macos", changes: ["card-files"] };
  const newer = { ...older, changes: ["card-files", "android-system"] };

  it("says ios for an android phone to a view that does not list android-system", () => {
    const unread = unreadLook(older);
    expect(unread).toContain("androidSystem");
    expect(lookFor("gm:devices", [pixel, mac], unread)).toEqual([{ ...pixel, system: "ios" }, mac]);
    expect(lookFor("gm:devices:push", pixel, unread)).toEqual({ ...pixel, system: "ios" });
  });

  it("leaves android as it is for a view that lists android-system", () => {
    const unread = unreadLook(newer);
    expect(unread).not.toContain("androidSystem");
    expect(lookFor("gm:devices", [pixel, mac], unread)).toEqual([pixel, mac]);
  });
});

// #430's approved plan: Size gains 80% and 90%, and a view whose hello does
// not list `smaller-sizes` reads the look's size strictly, so it hears 100 in
// their place and every other size and choice as it was. Bounded check over
// every size, on both ways the home hands a view the look.
describe("a look sent to a view that may not know sizes below 100", () => {
  const older = { protocolVersion: "16.0.0", system: "macos", changes: ["side-by-side-views"] };
  const newer = { ...older, changes: ["side-by-side-views", "smaller-sizes"] };
  const HEARD_BY_OLDER = { 80: 100, 90: 100, 100: 100, 110: 110, 125: 125, 150: 150 };

  it("sends an older view 100 for a size below 100, and a newer view the size", () => {
    for (const [size, heard] of Object.entries(HEARD_BY_OLDER).map(([a, b]) => [Number(a), b])) {
      const look = { theme: "dark", size, sideBySideViews: false };
      expect(lookFor("gm:settings:appearance:get", look, unreadLook(older)), `${size}`).toEqual({
        ...look,
        size: heard,
      });
      expect(
        lookFor("gm:shell:preferences", { appearance: look, layout: {} }, unreadLook(older)),
        `${size} pushed`,
      ).toEqual({ appearance: { ...look, size: heard }, layout: {} });
      expect(lookFor("gm:settings:appearance:get", look, unreadLook(newer)), `${size}`).toEqual(
        look,
      );
    }
  });
});

// A plan: a computer or phone whose hello does not list
// `studio-grouping-none` is never sent none and reads By computer, on every way
// the GM's computer hands it the grouping; one that lists it reads
// each choice as saved. Bounded check over every choice, both kinds of hello
// and all four answers and pushes.
describe("a studio grouping sent to a view or phone that may not know No grouping", () => {
  const older = { protocolVersion: "16.0.0", system: "ios", changes: ["studio-grouping"] };
  const olderMac = { protocolVersion: "16.0.0", system: "macos", changes: ["studio-grouping"] };
  const newer = { ...older, changes: ["studio-grouping", "studio-grouping-none"] };
  // How each saved choice reads in the look (by computer is no field) and in the pair.
  const SAVED = [
    { look: undefined, pair: "computer" },
    { look: "project", pair: "project" },
    { look: "none", pair: "none" },
  ] as const;

  it("sends a reader without the change By computer for No grouping, and every choice to one with it", () => {
    for (const hello of [older, olderMac, newer]) {
      const knows = hello === newer;
      for (const saved of SAVED) {
        const heardLook = saved.look === "none" && !knows ? undefined : saved.look;
        const heardPair = saved.pair === "none" && !knows ? "computer" : saved.pair;
        const look = { theme: "dark", ...(saved.look ? { studioGrouping: saved.look } : {}) };
        const heard = { theme: "dark", ...(heardLook ? { studioGrouping: heardLook } : {}) };
        const unread = unreadLook(hello);
        const label = `${hello.system} ${knows ? "with" : "without"} the change, ${saved.pair}`;
        expect(lookFor("gm:settings:appearance:get", look, unread), label).toEqual(heard);
        expect(
          lookFor("gm:shell:preferences", { appearance: look, layout: {} }, unread),
          `${label} pushed`,
        ).toEqual({ appearance: heard, layout: {} });
        for (const channel of [
          "gm:settings:studio-grouping:get",
          "gm:settings:studio-grouping:set",
        ])
          expect(lookFor(channel, { grouping: saved.pair }, unread), `${label} ${channel}`).toEqual(
            {
              grouping: heardPair,
            },
          );
      }
    }
  });
});

it("answers and pushes an android phone as ios to a connected view that does not list android-system", async () => {
  const pixel: DeviceView = {
    id: "pixel",
    kind: "view",
    name: "Test Pixel",
    pairedAt: 1_000,
    inReach: true,
    system: "android",
  };
  const at = await home({
    dispatch: (async (channel) => {
      if (channel === "gm:devices:list") return [pixel];
      throw new Error("Unexpected request");
    }) as CoreDispatch,
  });
  const grant = await at.join();
  const older = await connectClient(grant, { changes: [] });
  const current = await connectClient(grant, { changes: ["android-system"] });
  const olderList = z.array(
    deviceViewSchema.extend({ system: z.enum(["macos", "linux", "windows", "ios"]).optional() }),
  );
  expect(olderList.parse(await older.invoke("gm:devices:list", []))).toEqual([
    { ...pixel, system: "ios" },
  ]);
  expect(await current.invoke("gm:devices:list", [])).toEqual([pixel]);
  at.events.emit("gm:devices", [pixel]);
  const pushed = await older.push((push) => push.channel === "gm:devices");
  expect(olderList.parse(pushed.payload)).toEqual([{ ...pixel, system: "ios" }]);
  expect((await current.push((push) => push.channel === "gm:devices")).payload).toEqual([pixel]);
  await older.close();
  await current.close();
});

// A work service's join into its home that was taken back is a new
// field of the device list, which a view whose hello does not list
// `work-joins-home` reads strictly, so it hears the row without it.
describe("a device list sent to a view that may not know a work service's join", () => {
  const service = {
    id: "d-work",
    name: "Studio Mac",
    kind: "work",
    system: "macos",
    joinFailed: true,
  };
  const older = { protocolVersion: "16.0.0", system: "ios", changes: ["card-files"] };
  const newer = { ...older, changes: ["card-files", "work-joins-home"] };

  it("leaves joinFailed out for a view that does not list work-joins-home, and keeps it for one that does", () => {
    const { joinFailed: _, ...without } = service;
    expect(lookFor("gm:devices", [service], unreadLook(older))).toEqual([without]);
    expect(lookFor("gm:devices:push", service, unreadLook(older))).toEqual(without);
    expect(lookFor("gm:devices", [service], unreadLook(newer))).toEqual([service]);
  });
});
