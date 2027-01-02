import { z } from "zod";

/**
 * How a Claude Code policy on the GM's computer sets the mode Claude
 * runs in there (docs/harness-policies.md, "Claude Code's policy"), for
 * Settings, General. `bypass` is a computer whose policy leaves permission
 * bypass on, which Settings shows nothing for; `auto` is Claude Code's auto
 * mode; `stopped` is a mode in which no tool runs without a yes nobody can
 * give. For the studio, `stopped` is Claude Code's ask-first mode, which a
 * helper works in since the action gate answers each of its prompts
 * (docs/action-gate.md, "Claude"); the value keeps its name for views that
 * read it.
 */
export const claudeStudioModeSchema = z.object({
  studio: z.enum(["bypass", "auto", "stopped"]),
  gm: z.enum(["bypass", "default", "auto", "stopped"]),
});
export type ClaudeStudioMode = z.infer<typeof claudeStudioModeSchema>;
