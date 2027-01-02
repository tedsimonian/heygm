import { z } from "zod";

/**
 * A job's copy of the game as Git holds it (`gm:tasks:branches`,
 * docs/advanced-information.md, "The branch drawing"): the lines to draw,
 * and the points on them, each naming the points it grew from.
 */
const branchLineSchema = z.object({
  /** The game's own line, the copy asked about, or another open copy beside it. */
  kind: z.enum(["game", "own", "other"]),
  /** The line's name in Git. */
  branch: z.string(),
  /** The job that works on another open copy. */
  title: z.string().optional(),
});
export type BranchLine = z.infer<typeof branchLineSchema>;

const branchPointSchema = z.object({
  id: z.string(),
  /** Its line, as a place in `lines`. */
  line: z.number().int().nonnegative(),
  /** The save's own words, empty where the copy holds no save yet. */
  subject: z.string(),
  at: z.number(),
  /** The points it grew from: the one before it first, then each line it took in. */
  from: z.array(z.string()),
  /** The saves on its line between it and the point before it that the drawing leaves out. */
  skipped: z.number().int().nonnegative(),
});
export type BranchPoint = z.infer<typeof branchPointSchema>;

/** The points run newest first, and none stands below one that it grew from. */
export const taskBranchesSchema = z.object({
  lines: z.array(branchLineSchema),
  points: z.array(branchPointSchema),
});
export type TaskBranches = z.infer<typeof taskBranchesSchema>;
