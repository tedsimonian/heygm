import type { Card } from "@shared/cards";
import type { GameVersion } from "@shared/factory/gameVersions";
import { expect, it, vi } from "vitest";
import type { TaskRecord } from "../storage/taskRecords";
import { noteGameWords } from "./gameWords";

const MERGE = { id: "merge", label: "Merge", effect: { kind: "merge", after: "close" } };
const card = (actions: object[]) =>
  ({ id: "c", taskId: "t", body: "", actions }) as unknown as Card;

function noted(on: Card, gameVersions: GameVersion[] | undefined, words: string[]) {
  const recordChangeEvidence = vi.fn();
  const tasks = {
    get: () => ({ delivery: { mode: "local-only", gameVersions } }) as unknown as TaskRecord,
    delivery: { recordChangeEvidence },
  } as unknown as Parameters<typeof noteGameWords>[0];
  noteGameWords(tasks, on, words);
  return recordChangeEvidence.mock.calls;
}

it("keeps the person's words with the version a merge card of a game offered", () => {
  const versions = [
    { head: "a", at: 1 },
    { head: "b", at: 2 },
  ];
  expect(noted(card([MERGE]), versions, ["Too loud", "Here too"])).toEqual([
    [
      "t",
      {
        gameVersions: [
          { head: "a", at: 1 },
          { head: "b", at: 2, words: "Too loud\nHere too", sentBack: ["person"] },
        ],
      },
    ],
  ]);
});

it("keeps nothing for a question's card or for work that is no game", () => {
  const go = { id: "go", label: "Go ahead" };
  expect(noted(card([go]), [{ head: "a", at: 1 }], ["Too loud"])).toEqual([]);
  expect(noted(card([MERGE]), undefined, ["Too loud"])).toEqual([]);
});
