import { describe, expect, it } from "vitest";
import { applyChange, newJourney, readJourney } from "./path";
import { GUIDED_STORES, STORE_GUIDES, STORE_STEPS } from "./storeGuides";

const NOW = "2026-12-28T10:00:00.000Z";
const journey = () => newJourney({ name: "Moth Post", way: "idea" }, NOW);

describe("the store steps", () => {
  it.each(GUIDED_STORES)("%s has each step once, in order, and ends by playing it", (store) => {
    const { steps } = STORE_GUIDES[store];
    expect(new Set(steps.map(({ id }) => id)).size).toBe(steps.length);
    expect(steps.at(-1)?.id).toBe("download");
    for (const { page } of steps) if (page) expect(new URL(page).protocol).toBe("https:");
  });

  it("keeps a tick in its own store, in the guide's order", () => {
    let now = applyChange(
      journey(),
      { storeStep: { store: "steam", step: "upload", done: true } },
      NOW,
    );
    now = applyChange(now, { storeStep: { store: "steam", step: "fee", done: true } }, NOW);
    expect(now.storeSteps).toEqual({ steam: ["fee", "upload"] });
    now = applyChange(now, { storeStep: { store: "steam", step: "fee", done: false } }, NOW);
    expect(now.storeSteps).toEqual({ steam: ["upload"] });
  });

  it("asks a new part to be uploaded and played again, and keeps the account and the fee", () => {
    const done = STORE_STEPS.reduce(
      (now, step) => applyChange(now, { storeStep: { store: "steam", step, done: true } }, NOW),
      journey(),
    );
    const kept = applyChange(done, { again: true }, NOW).storeSteps.steam;
    expect(kept).toContain("account");
    expect(kept).toContain("fee");
    for (const step of ["upload", "check", "publish", "download"]) expect(kept).not.toContain(step);
  });

  it("opens a version 3 game, which knew no store steps", () => {
    const { storeSteps: _, ...old } = journey();
    expect(readJourney({ ...old, version: 3 })).toMatchObject({ version: 4, storeSteps: {} });
  });
});
