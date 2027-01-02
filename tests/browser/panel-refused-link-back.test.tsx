import { expect, test } from "vitest";
import { fakeBridge } from "./bridge";
import { freshHome, subscribed } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * A panel the window could not mount is mounted again when its link to the
 * GM comes back (a person's report: every panel kept "This panel
 * could not be opened" after an update). Around an update the window and the
 * GM running beside it can be on different versions for a moment, so
 * the window refuses the GM's panel files; the GM then starts
 * again on the window's version and the link comes back with no notice that
 * would start the window over. The refusal must not outlive that gap.
 */

const refused = () => document.querySelectorAll("[data-frame-mount-failed]").length;
const mounted = () => document.querySelectorAll("iframe[data-frame-mount]").length;

test("a refused panel mounts again once the link to the GM comes back", async () => {
  const home = subscribed(freshHome());
  const bridge = fakeBridge(home);
  const mountAnswer = home["gm:frames:mount"];
  // The GM is on another version: the window refuses its panels.
  bridge.answer("gm:frames:mount", () => ({ refused: "other-version" }));
  await openSize();
  await openWindow(bridge);
  await expect.poll(refused).toBeGreaterThan(0);
  const panels = refused();
  expect(mounted()).toBe(0);

  // The GM started again on the window's version, and the link came back.
  if (typeof mountAnswer !== "function") throw new Error("the fresh home answers every mount");
  bridge.answer("gm:frames:mount", mountAnswer);
  bridge.push("gm:devices:this-mac", { role: "home", left: null, linkBack: 1 });

  await expect.poll(refused).toBe(0);
  expect(mounted()).toBe(panels);
});
