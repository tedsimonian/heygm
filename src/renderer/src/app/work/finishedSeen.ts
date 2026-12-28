import { z } from "zod";
import { create } from "zustand";

/**
 * Which finished work the person has already looked at in this window: all of
 * it up to `before`, and the pieces opened since. A window that never kept one
 * starts now, so an older game does not open with a week of finished work.
 */
export type FinishedSeen = { before: number; opened: readonly string[] };

const KEY = "heygm.finishedSeen";
/** The most opened pieces kept: finished work leaves the board after a week. */
const KEPT = 200;
const shape = z.object({ before: z.number(), opened: z.array(z.string()) });

function keep(seen: FinishedSeen): FinishedSeen {
  try {
    globalThis.localStorage?.setItem(KEY, JSON.stringify(seen));
  } catch {
    // A window that keeps nothing still counts right until it closes.
  }
  return seen;
}

function kept(): FinishedSeen {
  try {
    const read = shape.safeParse(JSON.parse(globalThis.localStorage?.getItem(KEY) ?? "null"));
    if (read.success) return read.data;
  } catch {
    // Unreadable: start again from now.
  }
  return keep({ before: Date.now(), opened: [] });
}

export const useFinishedSeen = create<FinishedSeen>()(kept);

export const sawFinished = (taskId: string): void => {
  const { before, opened } = useFinishedSeen.getState();
  useFinishedSeen.setState(keep({ before, opened: [...opened, taskId].slice(-KEPT) }));
};

export const clearFinished = (): void =>
  useFinishedSeen.setState(keep({ before: Date.now(), opened: [] }));
