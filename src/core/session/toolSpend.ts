import type { ToolSpend } from "@shared/toolSpend";
import { bridgedToolFromShellCommand } from "../axi/appToolRegistry";
import { estimateTokens } from "../routing/capability";

/**
 * A picture's rough size in tokens. Providers count a picture by its size in
 * pixels, about 1,600 for a one-megapixel one on Claude; the app reads no
 * picture to count it.
 */
export const PICTURE_TOKENS = 1_600;

/** A skill's own file, or a file in a skill folder an AI tool keeps; never a game's own `skills` folder. */
const SKILL_FILE = /([^\\/\s"'`]+)[\\/]+SKILL\.md\b/;
const SKILL_FOLDER = /[\\/]\.(?:claude|agents|codex|pi)[\\/]+skills[\\/]+([^\\/\s"'`]+)[\\/]/;

const PATH_KEYS = ["path", "file_path", "filePath", "command"] as const;

function record(value: unknown): Record<string, unknown> | undefined {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}

function skillOf(toolName: string, input: Record<string, unknown> | undefined): string | undefined {
  // The client's own skill tool names it, behind the plugin that brings it.
  if (toolName === "Skill" && typeof input?.skill === "string")
    return input.skill.slice(input.skill.lastIndexOf(":") + 1) || undefined;
  for (const key of PATH_KEYS) {
    const text = input?.[key];
    if (typeof text !== "string") continue;
    const found = SKILL_FILE.exec(text) ?? SKILL_FOLDER.exec(text);
    if (found?.[1]) return found[1];
  }
  return undefined;
}

/** Estimated tokens of text, content blocks or any other value a call carried. */
export function contentTokens(content: unknown): number {
  if (content === undefined || content === null) return 0;
  if (typeof content === "string") return estimateTokens(content);
  if (Array.isArray(content))
    return content.reduce<number>((sum, block) => sum + contentTokens(block), 0);
  const block = record(content);
  if (block?.type === "image") return PICTURE_TOKENS;
  if (block?.type === "text" && typeof block.text === "string") return estimateTokens(block.text);
  return estimateTokens(JSON.stringify(content) ?? "");
}

/** What a call is and what its arguments took, read as it starts. */
export function callSpend(toolName: string, input: unknown): ToolSpend {
  const args = record(input);
  const command = typeof args?.command === "string" ? args.command : undefined;
  const tool =
    command && toolName.toLowerCase() === "bash"
      ? bridgedToolFromShellCommand(command)?.tool
      : undefined;
  const skill = skillOf(toolName, args);
  return {
    ...(tool ? { tool } : {}),
    ...(skill ? { skill } : {}),
    tokens: contentTokens(input),
  };
}

/** The finished call: its arguments with the answer the model reads. */
export function answeredSpend(started: ToolSpend, answer: unknown): ToolSpend {
  return { ...started, tokens: started.tokens + contentTokens(answer) };
}
