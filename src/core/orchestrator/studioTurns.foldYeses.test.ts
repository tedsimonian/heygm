/**
 * Outside request #1523: a fold the host heard serves the task's current
 * Already allowed list after its fold line, since the summary may have
 * dropped the list the conversation was served or kept one since changed
 * (docs/delivery-rigor.md, "What the person already allowed").
 */
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { NOTHING_ALREADY_ALLOWED } from "@shared/personAllowances";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import {
  endTurn,
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";

fakeStudioTimersEachTest();

const FOLDED = "Your conversation was folded into a summary since your last input";
const COVERS = "run the meter's live check against the staging database, for the rest of this task";

async function foldedTurn(yes: boolean) {
  const saved = join(scratchDir("studio-fold-yeses"), "s1.jsonl");
  writeFileSync(saved, "");
  const helper = fakeHelper({ resume: { backend: "pi", sessionFile: saved } });
  const h = setup(helper);
  const { taskId } = await h.supervisor.intake.commission({
    title: "Fix the meter",
    intent: intentOf("Make the press meter count every press."),
  });
  await tick();
  if (yes)
    h.tasks.delivery.recordAllowance(taskId, {
      words: 'You chose "Allow for this task" on "May I use the staging database?"',
      covers: COVERS,
      card: "card-staging-consent",
      at: Date.now(),
    });
  await endTurn(helper, taskId, "Counting presses now.");
  helper.emit({ type: "context_compacted" });
  await tick();
  await h.supervisor.steer.steerHelper(taskId, "Report when the meter passes.");
  await tick();
  const next = helper.promptCalls.at(-1) ?? "";
  return next.slice(next.indexOf(FOLDED));
}

describe("#1523: a heard fold serves the task's current list", () => {
  it("serves a yes recorded on the task after the fold line", async () => {
    const told = await foldedTurn(true);
    expect(told.startsWith(FOLDED)).toBe(true);
    expect(told).toContain(COVERS);
  });

  it("says nothing is allowed now when no yes stands", async () => {
    const told = await foldedTurn(false);
    expect(told.startsWith(FOLDED)).toBe(true);
    expect(told).toContain(NOTHING_ALREADY_ALLOWED);
  });
});
