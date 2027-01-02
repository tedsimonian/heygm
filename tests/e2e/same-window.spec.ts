import { mkdirSync, writeFileSync } from "node:fs";
import { hostname } from "node:os";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { COMMAND_IDS, catalogKeys } from "../../src/shared/keyboard";
import { SETTINGS_INNERS, SETTINGS_PAGE_IDS } from "../../src/shared/settingsLayout";
import { openDevicesPage } from "./deviceFixtures";
import { drawnFrameIn } from "./frames";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { openSettingsPlace, settingsTab } from "./settingsPlaces";
import { setThemeViaSettings } from "./theme";
import { runFromSearch } from "./windowKeys";

/**
 * The window looks the same on a Mac, on Windows and on Linux
 * (docs/testing/same-window.md).
 *
 * - Promised result: every main screen draws its words in HeyGM's own fonts,
 *   never the computer's. With HEYGM_SAME_WINDOW naming a folder, each screen
 *   also leaves its picture and a record of everything it draws, which
 *   scripts/same-window.ts compares between the three systems.
 * - Data: none; a new person's app with a model connected.
 * - Completion signal: each screen's own heading or selected tab.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
const kept = process.env.HEYGM_SAME_WINDOW;

const even = {
  computer: hostname().replace(/\.local$/i, ""),
  macKeys: COMMAND_IDS.filter(
    (id) => catalogKeys(id, "mac").length !== catalogKeys(id, "ctrl").length,
  ) as string[],
};

/** Everything the page draws: what ends is ended, what loops stands at its start, and then moves on. */
function drawn({ computer, macKeys }: { computer: string; macKeys: string[] }) {
  // What a system or a computer itself decides is evened out while the page is
  // read, so the rest of the page can be compared to the pixel around it.
  const own = document.createElement("style");
  own.textContent = `${[
    // Cards over another app's window: Linux gives no app a key over the others (docs/card-overlay.md).
    "[data-setting=keyboard-card-overlay]",
    "[data-setting=keyboard-call-mute]",
    // Commands whose usual key a Linux or Windows desktop keeps for itself (`systemKeys`).
    ...macKeys.flatMap((id) => [`[data-keyboard-command="${id}"]`, `[data-command="${id}"]`]),
    // Shown where this computer has no Codex or Claude Code yet.
    "[data-install-client]",
    // A hint's keys are drawn as one cap that says Key: ⌘K is two caps where Ctrl+Shift+K is three.
    "kbd > :not(:first-child)",
    "kbd > :first-child > :not([data-even-key])",
  ].join()} { display: none !important; }`;
  document.head.append(own);
  const said: [Text, string][] = [];
  const evenKeys = [...document.querySelectorAll("kbd > :first-child")].map((cap) => {
    const key = document.createElement("span");
    key.setAttribute("data-even-key", "");
    key.textContent = "Key";
    cap.append(key);
    return key;
  });
  const words = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (words.nextNode()) {
    const node = words.currentNode as Text;
    const parent = node.parentElement;
    if (parent?.closest("[data-even-key]")) continue;
    const key = parent?.closest("kbd > *")
      ? ""
      : parent?.closest("kbd")
        ? node.data.replace(/.+/, "Key")
        : node.data;
    const even = key
      .replace(/[⌃⌥⇧⌘]+[^\s,.]?|\b(?:(?:Ctrl|Alt|Shift)\+)+[^\s,.]+/g, "Key")
      .replace(/\S*heygm-e2e-\S+/g, "a folder")
      // Each copy of HeyGM has an install ID of its own.
      .replace(/\b[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}\b/g, "an install ID")
      .replace(/\d+ commands with no key/, "Commands with no key")
      // Who may read whose files is each system's own rule (`anotherUserHere`).
      .replace(/(Like every user here, it can read|Windows keeps your user folder).*$/, "")
      .replaceAll(computer, "a computer");
    if (even === node.data) continue;
    said.push([node, node.data]);
    node.data = even;
  }
  const loops: Animation[] = [];
  for (const animation of document.getAnimations()) {
    // One a scroll drives stands where its scroll does.
    if (animation.timeline !== document.timeline) continue;
    if (animation.effect?.getComputedTiming().endTime === Number.POSITIVE_INFINITY) {
      animation.pause();
      animation.currentTime = 0;
      loops.push(animation);
    } else animation.finish();
  }
  const moving = loops.map((animation) => {
    const effect = animation.effect as KeyframeEffect;
    return JSON.stringify([
      (animation as CSSAnimation).animationName ?? "",
      effect.getTiming(),
      effect.getKeyframes(),
    ]);
  });
  const looks = [
    "color",
    "background",
    "border",
    "borderRadius",
    "boxShadow",
    "opacity",
    "padding",
    "fontFamily",
    "fontSize",
    "fontWeight",
    "lineHeight",
    "letterSpacing",
    "textTransform",
    "transition",
    "animation",
  ] as const;
  const elements = [...document.body.querySelectorAll<HTMLElement | SVGElement>("*")].flatMap(
    (el) => {
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return [];
      const { x, y, width, height } = el.getBoundingClientRect();
      if (width === 0 || height === 0) return [];
      const style = getComputedStyle(el);
      return [
        {
          tag: el.tagName.toLowerCase(),
          words: [...el.childNodes]
            .filter((node) => node.nodeType === Node.TEXT_NODE)
            .map((node) => node.textContent?.trim())
            .join(" ")
            .trim(),
          box: [x, y, width, height].map((side) => Math.round(side * 10) / 10),
          look: looks.map((name) => style[name]),
        },
      ];
    },
  );
  for (const loop of loops) loop.play();
  for (const [node, data] of said) node.data = data;
  for (const key of evenKeys) key.remove();
  own.remove();
  return { looks, elements, moving: moving.toSorted() };
}

/** Waits for the page's next frame, so what draws itself frame by frame is read as it stands now. */
function nextFrame(): Promise<void> {
  return new Promise((done, fail) => {
    const late = setTimeout(() => fail(new Error("the page drew no frame in 15 s")), 15_000);
    requestAnimationFrame(() => {
      clearTimeout(late);
      done();
    });
  });
}

/** The words a screen draws in a font that is the computer's own, with that font's name. */
async function computerFonts(page: Page): Promise<string[]> {
  const devtools = await page.context().newCDPSession(page);
  try {
    await devtools.send("DOM.enable");
    await devtools.send("CSS.enable");
    const { root } = await devtools.send("DOM.getDocument", { depth: -1 });
    type Node = typeof root;
    const found: string[] = [];
    const visit = async (node: Node): Promise<void> => {
      const words = (node.children ?? [])
        .filter((child) => child.nodeType === 3 && child.nodeValue.trim())
        .map((child) => child.nodeValue.trim())
        .join(" ");
      if (words && !["STYLE", "SCRIPT", "TITLE"].includes(node.nodeName)) {
        // Words the page took down meanwhile, such as a passing line, are on no screen.
        const { fonts } = await devtools
          .send("CSS.getPlatformFontsForNode", { nodeId: node.nodeId })
          .catch(() => ({ fonts: [] }));
        for (const font of fonts)
          if (!font.isCustomFont) found.push(`${font.familyName}: ${words.slice(0, 80)}`);
      }
      for (const child of node.children ?? []) await visit(child);
    };
    await visit(root);
    return [...new Set(found)];
  } finally {
    await devtools.detach();
  }
}

for (const theme of ["dark", "light"] as const) {
  test(`the window is drawn the same on every system, ${theme}`, async () => {
    test.setTimeout(600_000);
    const { app, page, close } = await launchApp({
      withMockProvider: true,
      lists: "new-profile",
      deviceScaleFactor: 1,
    });
    const foreign: string[] = [];
    const read = async (screen: string) => {
      const name = `${theme}-${screen.replace(/\W+/g, "-")}`;
      await page.evaluate(() => document.fonts.ready);
      // Off every control, so no system's pointer lights one.
      await page.mouse.move(2, 400);
      // Read until four readings agree: a list still loading or a scene still gliding is no picture.
      let record = "";
      let agreed = 0;
      await expect
        .poll(
          async () => {
            const before = record;
            // A test's window is never shown, and Windows gives such a window one frame a second.
            await page.evaluate(nextFrame);
            record = JSON.stringify(await page.evaluate(drawn, even));
            agreed = record === before ? agreed + 1 : 0;
            return agreed;
          },
          { message: `${name} comes to rest`, intervals: [300], timeout: 60_000 },
        )
        .toBeGreaterThanOrEqual(3);
      foreign.push(...(await computerFonts(page)).map((line) => `${name}: ${line}`));
      if (!kept) return;
      writeFileSync(join(kept, `${name}.json`), record);
      await page.screenshot({ path: join(kept, `${name}.png`) });
    };
    const topBar = (name: string) => page.getByRole("button", { name, exact: true });
    try {
      if (kept) mkdirSync(kept, { recursive: true });
      await resizeWindow(app, page, { width: 1280, height: 820 });
      await setThemeViaSettings(page, theme);
      // The studio opens quiet: its message box comes with the GM.
      const talk = page.getByRole("button", { name: "Talk to your GM", exact: true });
      await expect(talk).toBeVisible();
      await expect(page.locator("[data-studio-place]").first()).toBeVisible();
      await read("Home");
      await talk.click();
      await expect(page.getByLabel("Task prompt")).toBeVisible();
      await read("Home with the GM");
      await page.keyboard.press("Escape");
      await runFromSearch(app, page, "work.open");
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await read("All work");
      await page.keyboard.press("Escape");
      await topBar("Roadmap").click();
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await read("Roadmap");
      await page.keyboard.press("Escape");
      await topBar("Story").click();
      await expect(page.locator("[data-story-screen]").getByRole("heading")).toBeVisible();
      await read("Story");
      await page.keyboard.press("Escape");
      await topBar("Editors").click();
      await expect(page.locator("[data-editors-empty]").getByRole("heading")).toBeVisible();
      await read("Editors");
      await page.keyboard.press("Escape");
      await topBar("Find").click();
      await expect(page.getByRole("dialog")).toBeVisible();
      await read("Find");
      await page.keyboard.press("Escape");
      await topBar("Settings").click();
      for (const id of SETTINGS_PAGE_IDS) {
        await settingsTab(page, id).click();
        // Its rows, More options among them, arrive once the app knows this computer.
        if (id === "devices")
          await expect(page.locator("[data-settings-more-toggle]")).toBeVisible();
        await openSettingsPlace(page, id);
        await expect(settingsTab(page, id)).toHaveAttribute("aria-selected", "true");
        await read(`Settings ${id}`);
      }
      await settingsTab(page, "devices").click();
      await openDevicesPage(page, "network");
      // The ways to reach this computer arrive only once the app has asked the system.
      await expect(page.getByRole("switch", { name: "Built-in Tailscale" })).toBeVisible();
      await read("Settings devices network");
      for (const [id, inner] of Object.entries(SETTINGS_INNERS)) {
        await openSettingsPlace(page, id);
        // This one is a page of its own in a frame, which shows once it has drawn.
        if (id === "observe") await expect(drawnFrameIn(page)).toBeVisible();
        await read(`Settings ${inner.page} ${id}`);
      }
      // Every key picture and sign, those of the other systems' keys too, in each typeface.
      await page.evaluate(() => {
        for (const face of ["ui", "text", "title", "mono"]) {
          const line = document.createElement("p");
          line.style.fontFamily = `var(--font-${face})`;
          line.textContent = "⌘⌃⇧⌥⌫⎋⏎↩⇥→←↑↓✓✱⋯";
          document.body.append(line);
        }
      });
      await page.evaluate(() => document.fonts.ready);
      foreign.push(...(await computerFonts(page)).map((line) => `signs: ${line}`));
      if (kept) writeFileSync(join(kept, `${theme}-fonts.json`), JSON.stringify(foreign, null, 1));
      expect(foreign).toEqual([]);
    } finally {
      await close();
    }
  });
}
