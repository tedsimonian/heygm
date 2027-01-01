import { z } from "zod";

/**
 * What one finished tool call put in its conversation (docs/usage.md, "Tools
 * and skills"): sizes and names only, never the arguments or the answer. No
 * provider bills a tool call, so its size is an estimate from its text.
 */
export const toolSpendSchema = z.object({
  /** The app tool a shell command line ran, when the call was one. */
  tool: z.string().optional(),
  /** The skill the call opened. */
  skill: z.string().optional(),
  /** Estimated tokens of the arguments the model wrote and the answer it read. */
  tokens: z.number(),
});
export type ToolSpend = z.infer<typeof toolSpendSchema>;
