import * as m from "@shared/i18n/messages.generated";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CostNote, readLimit } from "./CostNote";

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
    const cost = m.gameCostFirst({ low: "$3", high: "$5" });
    expect(renderToStaticMarkup(<CostNote first />)).toContain(cost);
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
});
