import type { HomeUpdate } from "@shared/homeUpdate";
import { CATALOG_LANGUAGES } from "@shared/i18n/messages.generated";
import type { UpdateStatus } from "@shared/update";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { HomeUpdateIndicator } from "../../src/renderer/src/app/HomeUpdateNotice";
import { useHomeUpdateState } from "../../src/renderer/src/app/homeUpdateState";
import { UpdatePanel } from "../../src/renderer/src/app/UpdateIndicator";
import { setUpdateNoticeOpen } from "../../src/renderer/src/app/updateState";
import type { ViewMac } from "../../src/renderer/src/devices/viewWords";
import { fakeBridge } from "./bridge";
import { speak } from "./languageSweep";
import "../../src/renderer/src/design/styles.css";

/**
 * The ask: in every language, the desktop's update notice reads in that
 * language. The defect it guards: Check for updates and Update and restart
 * fit side by side in the notice in English, while in French, German
 * or Russian they ran out of it on the left.
 */
const NOW = 1_800_000_000_000;
const OFFERED: UpdateStatus = {
  currentVersion: "0.8.20",
  channel: "stable",
  latestVersion: "0.8.21",
  updateAvailable: true,
  releaseUrl: null,
  upgradeCommand: "",
  checkedAt: NOW,
  phase: "idle",
  install: { asksPassword: false, restarts: true },
  channelChoice: true,
};
const HOME_OFFERED: HomeUpdate = {
  version: "0.8.20",
  channel: "stable",
  offered: "0.8.21",
  step: "offered",
  waitingFor: [],
  stops: { tasks: [], jobs: 0 },
  problem: null,
  checkedAt: NOW,
  channelChoice: true,
};
const HOME: ViewMac = {
  role: "view",
  name: "Mac mini",
  address: "192.168.1.20",
  joinedAt: NOW,
  contact: "in-reach",
  readOnly: null,
  heardAt: null,
  caughtUp: 1,
  homeUpdates: true,
  homeUpdateChecks: true,
};

let mounted: { host: HTMLElement; root: Root } | null = null;

afterEach(() => {
  mounted?.root.unmount();
  mounted?.host.remove();
  mounted = null;
  setUpdateNoticeOpen(false);
  useHomeUpdateState.setState({ update: null });
  speak("en");
});

/** Draws `what` in the window, where the notice opens over the studio. */
async function draw(what: React.ReactNode, notice: string): Promise<HTMLElement> {
  const host = document.createElement("div");
  host.style.cssText = "position: absolute; inset: 0;";
  document.body.append(host);
  const root = createRoot(host);
  mounted = { host, root };
  flushSync(() => root.render(what));
  await expect.poll(() => document.querySelectorAll(`${notice} button`).length).toBeGreaterThan(1);
  await document.fonts.ready;
  const drawn = document.querySelector(notice) as HTMLElement;
  // The notice opens with a scale, which shrinks its box but not the padding the reading takes off.
  await Promise.all(drawn.getAnimations().map((motion) => motion.finished));
  return drawn;
}

/** Each labelled button of the notice's foot, and how far its words and box leave the notice's padding, in px. */
function buttonsOf(notice: HTMLElement): { label: string | null; past: number }[] {
  const foot = notice.querySelector<HTMLElement>("[data-update-buttons]") as HTMLElement;
  const box = foot.getBoundingClientRect();
  const style = getComputedStyle(foot);
  const left =
    box.left + Number.parseFloat(style.paddingLeft) + Number.parseFloat(style.borderLeftWidth);
  const right =
    box.right - Number.parseFloat(style.paddingRight) - Number.parseFloat(style.borderRightWidth);
  return [...notice.querySelectorAll("[data-update-buttons] button")].map((button) => {
    const ink = document.createRange();
    ink.selectNodeContents(button);
    const past = [button.getBoundingClientRect(), ink.getBoundingClientRect()].flatMap((at) => [
      left - at.left,
      at.right - right,
    ]);
    return { label: button.textContent, past: Math.max(0, Math.round(Math.max(...past))) };
  });
}

/** The foot's rows of buttons: one when they stand side by side. */
const rowsOf = (notice: HTMLElement): number =>
  new Set(
    [...notice.querySelectorAll("[data-update-buttons] button")].map((button) =>
      Math.round(button.getBoundingClientRect().top),
    ),
  ).size;

test.each(CATALOG_LANGUAGES)("both notices keep their buttons inside in %s", async (tag) => {
  speak(tag);
  const own = await draw(
    <div className="fm-update-tray">
      <UpdatePanel status={OFFERED} now={NOW} onAction={() => {}} />
    </div>,
    "[data-update-channel]",
  );
  expect(buttonsOf(own).map(({ past }) => past)).toEqual([0, 0]);
  // English fits side by side, as it always did.
  if (tag === "en") expect(rowsOf(own)).toBe(1);
  mounted?.root.unmount();
  mounted?.host.remove();

  const bridge = fakeBridge({ "inf:home-update:status": HOME_OFFERED });
  Object.assign(window, { heygm: bridge.api });
  useHomeUpdateState.setState({ update: HOME_OFFERED });
  setUpdateNoticeOpen(true);
  const home = await draw(<HomeUpdateIndicator mac={HOME} />, "[data-home-update-notice]");
  expect(buttonsOf(home).map(({ past }) => past)).toEqual([0, 0]);
});
