import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  STUDIO_ACCOUNT_ID,
  type StudioLogin,
  seedStudioLogin,
} from "../scripts/bench/studioLogin.ts";
import { claudeAccountFolder } from "../scripts/evals/runner.ts";
import { ownFolderFor } from "../src/core/claude/claudeAuth.ts";
import { scratchDir } from "./helpers/scratchDirs";

/**
 * A live benchmark attempt runs on the Claude login of the helper's client that started it, with
 * no sign-in of its own, as a live evaluation's Claude role does ("runs a live Claude
 * attempt with no browser sign-in, on the Claude login of the helper's own client as the studio
 * evaluations do"; docs/account-evaluation.md, "The Claude helper's client").
 */

/** A helper client's folder as Connect names an account's own (`ownFolderFor`), in a scratch home. */
function studioFolder(): { home: string; folder: string } {
  const home = scratchDir("heygm-bench-home-");
  return { home, folder: ownFolderFor(join(home, ".claude"), "acct_5e1d93c2") };
}

const underClient = (folder: string): StudioLogin => ({ folder, underClient: () => true });

describe("a live attempt's Claude login", () => {
  it("is the helper client's own folder, as a live evaluation's lease reads it", () => {
    const state = scratchDir("heygm-bench-state-");
    const { folder } = studioFolder();
    seedStudioLogin(state, underClient(folder));
    // The evaluations' own check: an enabled Claude account, no cut-off, whose folder the vault,
    // with the backend production binds through, resolves to the helper client's.
    expect(claudeAccountFolder(state, STUDIO_ACCOUNT_ID, folder)).toBe(folder);
  });

  it("refuses a helper client on the Terminal's own login", () => {
    const state = scratchDir("heygm-bench-state-");
    const { home } = studioFolder();
    expect(() => seedStudioLogin(state, underClient(join(home, ".claude")))).toThrow(
      /not on an account's own folder/,
    );
    expect(existsSync(join(state, "accounts", "registry.json"))).toBe(false);
  });

  it("refuses outside a Claude helper's client, before any account is written", () => {
    const state = scratchDir("heygm-bench-state-");
    const { folder } = studioFolder();
    expect(() => seedStudioLogin(state, { folder, underClient: () => false })).toThrow(
      /runs under a Claude helper's own client/,
    );
    expect(existsSync(join(state, "accounts"))).toBe(false);
  });
});
