/**
 * Which local lands name the person as their sender on the change receipt:
 * only one the person's merge card click sent. Project files
 * count every land as his whoever sent it, so this decides only
 * whose the receipt says the merge was.
 *
 * A bounded check over every case: each actor a land can run as, with and
 * without a direction behind it, and each intent a quit could have kept
 * for it to resume.
 */
import { expect, it } from "vitest";
import type { DirectionApproval, PendingSettleIntent } from "../storage/taskRecords";
import { landClickedByPerson, localLandFacts } from "./localLandReceipt";
import type { MergeActor } from "./settleRefusals";

const ACTORS: readonly MergeActor[] = ["person", "gm", "app"];
const DIRECTION: DirectionApproval = {
  cardId: "card-merge-meter",
  id: "direction-merge-small-fixes",
  revision: 1,
  words: "Merge small fixes once their checks pass.",
  head: "a".repeat(40),
  row: 1,
};
const PENDING: readonly (PendingSettleIntent["actor"] | null)[] = [null, "person", "gm", "app"];

/** The only cases the person's own click sends: straight from the press, or the press resumed after a quit. */
const CLICKED = new Set(["person/none/none", "person/none/person"]);

it("counts a land as the person's only when the person's own merge click sent it, in every case", () => {
  const cases: string[] = [];
  for (const actor of ACTORS)
    for (const direction of [undefined, DIRECTION])
      for (const pending of PENDING) {
        const name = `${actor}/${direction ? "direction" : "none"}/${pending ?? "none"}`;
        cases.push(name);
        const byPerson = landClickedByPerson(actor, direction, pending && { actor: pending });
        expect(byPerson, name).toBe(CLICKED.has(name));
      }
  expect(cases).toHaveLength(24);
});

it("stamps the person only on a land that brought commits in, and names each key so a later land clears an earlier one's", () => {
  const landed = { sha: "b".repeat(40), from: "c".repeat(40) };
  expect(localLandFacts(landed, true)).toEqual({
    mergedSha: landed.sha,
    landedFrom: landed.from,
    landedBy: "person",
  });
  expect(localLandFacts(landed, false)).toStrictEqual({
    mergedSha: landed.sha,
    landedFrom: landed.from,
    landedBy: undefined,
  });
  expect(localLandFacts(undefined, true)).toStrictEqual({
    mergedSha: undefined,
    landedFrom: undefined,
    landedBy: undefined,
  });
});
