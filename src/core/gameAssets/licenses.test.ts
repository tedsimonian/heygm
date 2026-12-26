import { describe, expect, it } from "vitest";
import { licenseProblems } from "./licenses";
import type { AssetRecord } from "./records";

/** Intent: docs/game-assets.md, "License rules" - nothing ships on a license nobody can show. */

const record = (part: Partial<AssetRecord>): AssetRecord => ({
  id: "spr_a_b",
  kind: "sprite",
  file: "art/ready/sprites/spr_a_b.png",
  status: "approved",
  origin: "library",
  license: "CC0-1.0",
  checksum: `sha256:${"0".repeat(64)}`,
  ...part,
});
const ok = (part: Partial<AssetRecord>) => licenseProblems(record(part)).length === 0;

describe("what a license lets ship", () => {
  it("lets free work ship, with a credit where the license asks for one", () => {
    expect(ok({})).toBe(true);
    expect(ok({ license: "MIT" })).toBe(true);
    expect(ok({ license: "CC-BY-4.0" })).toBe(false);
    expect(ok({ license: "CC-BY-4.0", credit: "Ada" })).toBe(true);
  });

  it("asks the person about a share-alike license", () => {
    expect(ok({ license: "CC-BY-SA-4.0", credit: "Ada" })).toBe(false);
    expect(ok({ license: "CC-BY-SA-4.0", credit: "Ada", person_confirmed: true })).toBe(true);
    expect(ok({ license: "GPL-3.0-or-later" })).toBe(false);
  });

  it("never ships non-commercial, no-changes or unknown work, whatever was confirmed", () => {
    for (const license of ["CC-BY-NC-4.0", "CC-BY-NC-SA-4.0", "CC-BY-ND-4.0", "unknown", "free!"])
      expect(ok({ license, credit: "Ada", person_confirmed: true }), license).toBe(false);
  });

  it("needs a tool's terms and the plan it was made on, and asks about a free or local one", () => {
    const made = {
      origin: "ai-generated",
      license: "tool-terms",
      tool: "tripo",
      license_url: "https://example.com/terms",
    } as const;
    expect(ok(made)).toBe(false);
    expect(ok({ ...made, plan_when_made: "paid" })).toBe(true);
    for (const plan_when_made of ["free", "local"] as const) {
      expect(ok({ ...made, plan_when_made }), plan_when_made).toBe(false);
      expect(ok({ ...made, plan_when_made, person_confirmed: true }), plan_when_made).toBe(true);
    }
  });

  it("does not let AI-made work pass as the person's own", () => {
    expect(ok({ origin: "ai-generated", license: "own-work", tool: "x" })).toBe(false);
    expect(ok({ origin: "own-work", license: "own-work" })).toBe(true);
  });
});
