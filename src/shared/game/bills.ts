import { z } from "zod";

/**
 * What one game's finished work really cost (docs/game-path.md, "The cost
 * comes first"), newest first. Work with no price is left out.
 */
export const gameBillsSchema = z.object({
  repoId: z.string(),
  /** Its first version, the checks it started included. */
  first: z.array(z.number().positive()),
  /** Each part built after it. */
  parts: z.array(z.number().positive()),
});
export type GameBills = z.infer<typeof gameBillsSchema>;

/** Older work says less about the next job than the newest. */
const BILLS_COUNTED = 5;

/** The cheapest and dearest of the newest bills: a spread, since one amount would promise too much. */
export function billSpread(
  bills: readonly number[],
): { count: number; low: number; high: number } | null {
  const newest = bills.slice(0, BILLS_COUNTED);
  if (newest.length === 0) return null;
  return { count: newest.length, low: Math.min(...newest), high: Math.max(...newest) };
}
