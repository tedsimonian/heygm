import {
  RISK_DIMENSIONS,
  RISK_LABELS,
  RISK_WORDS,
  type RiskAssessment,
  type RiskDimension,
} from "@shared/risk";
import { createRoot } from "react-dom/client";
import { expect, onTestFinished, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import { RiskChart } from "../../src/renderer/src/design/cards/RiskChart";
import { fakeBridge } from "./bridge";
import { shown } from "./devicesTab";
import { seededHome } from "./freshHome";
import { bodyDrawn, inShown, openAdvanced, SHOWN_ENTRY, stageAtRest } from "./stack";
import { openWindow } from "./window";

/**
 * A merge card whose change could cost something says so in plain words and
 * keeps all seven ratings, each with its reason, one press away
 * (docs/advanced-information.md). An answered card keeps the radar
 * (docs/card-authoring.md "The risk chart"): each dimension is read by
 * resting on its dot, or by reaching it with Tab, and its note goes by
 * leaving it or with Esc.
 */

const TITLE = "Cards open wide by default and saved widths move over";
const BEFORE = "A card at 560 px";
const AFTER = "A card at 800 px";

const RISK: RiskAssessment = {
  declared: {
    blast: { level: "high", why: "The stage, the store and every test that reads widths" },
    behavior: { level: "high", why: "Every card opens wider than before" },
    undo: { level: "medium", why: "Saved widths are rewritten by a migration" },
    evidence: { level: "medium", why: "Tests pass; the narrow window was not photographed" },
    sensitivity: { level: "medium", why: "Rewrites saved card widths" },
    novelty: { level: "medium", why: "A new width rule beside the old" },
    deps: { level: "low", why: "Nothing added" },
  },
};

const CHART = "[data-risk-chart]";
const dot = (dimension: RiskDimension) =>
  page.elementLocator(
    document.querySelector(`${CHART} [data-risk-dot="${dimension}"]`) as HTMLElement,
  );
const note = (dimension: RiskDimension) =>
  document.querySelector<HTMLElement>(`${CHART} [data-risk-note="${dimension}"]`);
const notes = () => document.querySelectorAll(`${CHART} [data-risk-note]`).length;

test("a merge card warns in words and keeps every rating in Advanced information", async () => {
  const bridge = fakeBridge(
    await seededHome({ title: TITLE, risk: RISK, before: BEFORE, after: AFTER }),
  );
  // The window marks a card seen once it shows; the core accepts it.
  bridge.answer("inf:cards:seen-update", { ok: true });
  await page.viewport(1280, 900);
  await openWindow(bridge);
  await expect.element(page.getByRole("region", { name: TITLE, exact: true })).toBeVisible();
  await bodyDrawn(TITLE);
  await stageAtRest();

  const band = inShown("[data-risk-band]");
  expect(band.dataset.riskBand).toBe("high");
  await expect.element(band).toBeInViewport({ ratio: 1 });
  expect(document.querySelector(`${SHOWN_ENTRY} ${CHART}`)).toBeNull();

  await openAdvanced(bridge, "risk");
  for (const dimension of RISK_DIMENSIONS) {
    const row = inShown(`[data-advanced-risks] [data-risk-dot="${dimension}"]`);
    const { level, why } = RISK.declared[dimension];
    expect(row.dataset.riskLevel).toBe(level);
    await expect.element(row).toHaveTextContent(RISK_LABELS[dimension].label);
    await expect.element(row).toHaveTextContent(RISK_LABELS[dimension].levels[level]);
    await expect.element(row).toHaveTextContent(why);
  }
  expect([...new Set(bridge.unanswered)]).toEqual([]);
});

test("each dot of the risk chart opens its own note by pointer and by keys", async () => {
  await page.viewport(1280, 900);
  const place = document.createElement("div");
  place.style.cssText = "position:fixed;top:200px;left:600px";
  const before = document.createElement("button");
  document.body.append(before, place);
  const root = createRoot(place);
  onTestFinished(() => {
    root.unmount();
    place.remove();
    before.remove();
  });
  root.render(<RiskChart risk={RISK} />);
  await shown(CHART);
  for (const dimension of RISK_DIMENSIONS)
    await expect
      .element(dot(dimension))
      .toHaveAttribute("data-risk-level", RISK.declared[dimension].level);
  expect(notes()).toBe(0);

  await userEvent.hover(dot("blast"));
  await expect.poll(() => note("blast")?.textContent).toContain(RISK.declared.blast.why);
  await userEvent.hover(dot("deps"));
  await expect.poll(() => note("deps")?.textContent).toContain(RISK.declared.deps.why);
  expect(notes()).toBe(1);
  await userEvent.unhover(dot("deps"));
  await expect.poll(notes).toBe(0);

  // Tab reaches the dots in the radar's order, each opening its note; Esc lets it go.
  before.focus();
  await userEvent.keyboard("{Tab}");
  await expect.element(dot("blast")).toHaveFocus();
  await expect.poll(() => note("blast") !== null).toBe(true);
  await userEvent.keyboard("{Tab}");
  await expect.element(dot("behavior")).toHaveFocus();
  await expect.poll(() => note("behavior")?.textContent).toContain(RISK.declared.behavior.why);
  await userEvent.keyboard("{Escape}");
  await expect.poll(notes).toBe(0);
  await expect.element(dot("behavior")).toHaveFocus();

  for (const dimension of RISK_DIMENSIONS) {
    (dot(dimension).element() as HTMLElement).focus();
    const rating = RISK.declared[dimension];
    await expect
      .poll(() => note(dimension)?.textContent)
      .toBe(
        `${RISK_WORDS[dimension].label} · ${RISK_WORDS[dimension].levels[rating.level]}${rating.why}`,
      );
  }
});
