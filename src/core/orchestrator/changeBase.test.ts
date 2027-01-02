import type { RepoView } from "@shared/repos";
import { expect, it } from "vitest";
import type { TaskRecord } from "../storage/taskRecords";
import { changeMergesInto } from "./changeBase";

const RECORD = { id: "t1" } as TaskRecord;
const REPO = { id: "meter", path: "/meter" } as RepoView;
const main = async () => "main";

it.each([
  ["the request's own base", REPO, "staging", false, "staging"],
  ["the project's branch where no request says", REPO, undefined, false, "main"],
  [
    "the project's branch for a local merge, whatever an old request says",
    REPO,
    "staging",
    true,
    "main",
  ],
  ["nothing for a project the app does not know", undefined, undefined, false, undefined],
] as const)("names %s", async (_name, repo, base, local, branch) => {
  expect(await changeMergesInto(RECORD, repo, base, local, main)).toBe(branch);
});

it("names no branch when the project's folder cannot say, instead of a guess", async () => {
  const unread = async () => {
    throw new Error("no such folder");
  };
  expect(await changeMergesInto(RECORD, REPO, undefined, false, unread)).toBeUndefined();
});
