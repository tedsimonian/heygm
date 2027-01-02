import { mkdirSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import type { Card } from "@shared/cards";
import { describe, expect, it } from "vitest";
import { assertIsolatedStateDir, personMove, protectedStateDirs } from "../scripts/bench/policy.ts";
import { scratchDir } from "./helpers/scratchDirs";

/**
 * The headless attempt driver's policy (scripts/bench/): where an attempt may never boot, and what
 * the scripted person does with a card - read from its typed actions only.
 */

function card(fields: Partial<Card>): Card {
  return {
    id: "c1",
    author: "gm",
    priority: 0,
    title: "A card",
    meta: "",
    body: "<p>body</p>",
    actions: [],
    status: "ready",
    createdAt: 1,
    ...fields,
  };
}

describe("the state directory guard", () => {
  const home = "/Users/someone";
  const [release, dev] = protectedStateDirs(home) as [string, string];

  it("refuses the app's own data, anything inside it, and anything holding it", () => {
    for (const target of [release, dev, join(release, "attempt"), join(release, "..")]) {
      expect(() => assertIsolatedStateDir(target, home)).toThrow(/overlaps the app's data/);
    }
  });

  // The HeyGM rename: the person's data lives under
  // HeyGM's folders, and GM 3000's stay on disk as the recovery copy.
  it("refuses the app's folders under both names", () => {
    expect(protectedStateDirs(home).map((dir) => basename(dir))).toEqual([
      "heygm",
      "heygm-dev",
      "gm-3000",
      "gm-3000-dev",
    ]);
    for (const target of protectedStateDirs(home)) {
      expect(() => assertIsolatedStateDir(target, home)).toThrow(/overlaps the app's data/);
    }
  });

  it("refuses a directory that already holds something", () => {
    const used = scratchDir("heygm-bench-policy-");
    writeFileSync(join(used, "gm.db"), "");
    expect(() => assertIsolatedStateDir(used, home)).toThrow(/starts empty/);
  });

  it("accepts a new or empty directory elsewhere", () => {
    const root = scratchDir("heygm-bench-policy-");
    const empty = join(root, "empty");
    mkdirSync(empty);
    expect(() => assertIsolatedStateDir(join(root, "new"), home)).not.toThrow();
    expect(() => assertIsolatedStateDir(empty, home)).not.toThrow();
  });
});

describe("the scripted person", () => {
  it("takes a card offering to land the work as the finish line, never a click", () => {
    const move = personMove(
      card({
        author: "helper",
        actions: [
          { id: "land", label: "Put it in", effect: { kind: "merge", after: "close" } },
          { id: "later", label: "Later" },
        ],
      }),
    );
    expect(move).toEqual({ kind: "ready" });
  });

  it("stops on the host's own attention card", () => {
    const stall = card({
      author: "host",
      actions: [{ id: "go", label: "Carry on", effect: { kind: "host", op: "continue-task" } }],
    });
    expect(personMove(stall)).toEqual({ kind: "host" });
  });

  it("answers a decision with the step its emitter proposed", () => {
    const plan = card({
      actions: [
        { id: "other", label: "Another way" },
        { id: "go", label: "Go ahead", default: true },
      ],
    });
    expect(personMove(plan)).toEqual({ kind: "answer", actionId: "go", label: "Go ahead" });
  });

  it("without a proposed step, answers with the first choice that destroys nothing", () => {
    const decision = card({
      actions: [
        { id: "drop", label: "Throw it away", danger: true },
        { id: "settings", label: "Open settings", effect: { kind: "open", target: "settings" } },
        { id: "keep", label: "Keep going" },
      ],
    });
    expect(personMove(decision)).toEqual({
      kind: "answer",
      actionId: "keep",
      label: "Keep going",
    });
  });

  it("leaves notes, streaming cards and cards off the stage alone", () => {
    const action = { id: "go", label: "Go", default: true };
    expect(personMove(card({}))).toEqual({ kind: "none" });
    expect(personMove(card({ status: "streaming", actions: [action] }))).toEqual({ kind: "none" });
    expect(personMove(card({ awaiting: "answer", actions: [action] }))).toEqual({ kind: "none" });
  });
});
