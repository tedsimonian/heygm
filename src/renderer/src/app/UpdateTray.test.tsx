import type { UpdateStatus } from "@shared/update";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UpdatePanel } from "./UpdateIndicator";

/**
 * The update tray (design skill components/core/UpdatePanel): one filled
 * button at a time, a bar only while a download says how far it is, and what
 * few people look for under Details.
 */

const OFFER: UpdateStatus = {
  currentVersion: "0.8.20",
  channel: "stable",
  latestVersion: "0.8.21",
  updateAvailable: true,
  releaseUrl: "https://example.com/release",
  upgradeCommand: "",
  phase: "idle",
  install: { restarts: true, asksPassword: false },
};

const draw = (status: Partial<UpdateStatus>) =>
  renderToStaticMarkup(<UpdatePanel status={{ ...OFFER, ...status }} />).replace(/<!-- -->/g, "");
const front = (markup: string) => markup.slice(0, markup.indexOf("<details"));
const buttons = (markup: string) => [...markup.matchAll(/<button /g)].length;

describe("the update tray", () => {
  it("offers a new version with one step and Later, and keeps the rest under Details", () => {
    const markup = draw({});
    expect(markup).toContain("A new HeyGM is here");
    expect(buttons(front(markup))).toBe(2);
    expect(front(markup)).toContain('data-update-action="install"');
    expect(front(markup)).toContain("Later");
    expect(front(markup)).not.toContain("0.8.21");
    expect(markup.slice(markup.indexOf("<details"))).toContain('data-update-action="check"');
    expect(markup).not.toContain('role="progressbar"');
  });

  it("fills its bar as the download's percent does, with nothing to press but the way back", () => {
    const markup = draw({ phase: "downloading", percent: 42 });
    expect(markup).toContain('aria-valuenow="8"');
    expect(markup).toContain('aria-valuetext="42%"');
    expect(buttons(front(markup))).toBe(1);
    expect(front(markup)).toContain("Back to my studio");
  });

  it("says a stop in one line with Try again", () => {
    const markup = draw({ phase: "error", problem: "The download stopped." });
    expect(front(markup)).toContain("The download stopped.");
    expect(front(markup)).toContain("Try again");
  });
});
