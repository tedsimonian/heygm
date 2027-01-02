import type { GameBills } from "@shared/game/bills";
import { noteEnd } from "@shared/game/players";
import type { TaskRecord } from "../storage/taskRecords";
import { isFirstVersion } from "./firstVersion";

/** The real cost of each game's work that went into the game, from the usage record. */
export function gameBills(
  tasks: readonly TaskRecord[],
  /** What a task and everything under it cost, its review included. */
  spend: (taskId: string) => { usd: number; unpriced: number },
): GameBills[] {
  const games = new Map<string, GameBills>();
  for (const task of [...tasks].sort((a, b) => (b.closedAt ?? 0) - (a.closedAt ?? 0))) {
    const first = isFirstVersion(task);
    // Only what offered a version is a part: an answer or a picture says nothing about one.
    if (!task.repoId || (!first && !task.delivery?.gameVersions?.length)) continue;
    if (noteEnd(task) !== "fixed") continue;
    const { usd, unpriced } = spend(task.id);
    // A bill with a piece missing would read too low.
    if (unpriced > 0 || usd <= 0) continue;
    const bills = games.get(task.repoId) ?? { repoId: task.repoId, first: [], parts: [] };
    bills[first ? "first" : "parts"].push(usd);
    games.set(task.repoId, bills);
  }
  return [...games.values()];
}
