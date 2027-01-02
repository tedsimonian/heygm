import * as m from "@shared/i18n/messages.generated";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { billWords, CostNote, readLimit } from "./CostNote";

// The button's place in the settings needs the whole window.
vi.mock("../app/shellCommands", () => ({ openCostLimit: () => {} }));

function saved(app: unknown, repos: unknown[]) {
  vi.stubGlobal("window", {
    heygm: {
      settings: { getCostLimit: async () => ({ limit: app }) },
      repos: { list: async () => repos },
    },
  });
}
afterEach(() => vi.unstubAllGlobals());

describe("what a start says about its cost", () => {
  it("names what a first version cost before, and only there", () => {
    const cost = m.gameCostFirst({ low: "$3", high: "$5", deep: "$16" });
    expect(renderToStaticMarkup(<CostNote work="first" />)).toContain(cost);
    const next = renderToStaticMarkup(<CostNote />);
    expect(next).toContain(m.gameCostUses());
    expect(next).not.toContain(cost);
  });

  it("follows the project's own limit before the app's, and says when there is none", async () => {
    saved({ usd: 50 }, [{ id: "moth", costLimit: { usd: 8 } }, { id: "fog" }]);
    expect(await readLimit(undefined)).toEqual({ limit: { usd: 50 }, own: false });
    expect(await readLimit("fog")).toEqual({ limit: { usd: 50 }, own: false });
    expect(await readLimit("moth")).toEqual({ limit: { usd: 8 }, own: true });
    saved({ usd: 50 }, [{ id: "moth", costLimit: { none: true } }]);
    expect(await readLimit("moth")).toEqual({ limit: { none: true }, own: true });
  });

  it("starts from the person's own bills, every game's for a first version, this game's for a part", () => {
    const games = [
      { repoId: "moth", first: [4.2], parts: [] },
      { repoId: "fog", first: [15.91], parts: [6, 2.5] },
    ];
    expect(billWords("first", games)[0]).toBe(
      m.gameCostOwnFirst({ count: 2, low: "$4.20", high: "$15.91" }),
    );
    expect(billWords("part", games, "fog")).toEqual([
      m.gameCostParts({ count: 2, low: "$2.50", high: "$6" }),
    ]);
    expect(billWords("part", games, "moth")).toEqual([m.gameCostOnlyFirst({ usd: "$4.20" })]);
    expect(billWords("part", games, "new")).toEqual([]);
    expect(billWords(undefined, games, "fog")).toEqual([]);
  });
});
