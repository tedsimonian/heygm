export const FORBIDDEN_TOOLS: string[];
export const AGENT_TIMEOUT_MS: number;
export function readFence(cwd: string): string[];
export function settingsFor(reviewer: { model: string; tools: readonly string[] }, cwd: string): {
  permissions: { defaultMode: string; allow: string[]; deny: string[] };
  switchModelsOnFlag: boolean;
  disableAllHooks: boolean;
};
export function claudeArgs(reviewer: { model: string; tools: readonly string[] }, files: { settingsFile: string; promptFile: string; stream?: boolean }): string[];
export function claudeEnv(options: { token?: string; home: string; path?: string }): Record<string, string>;
export type AgentResult = {
  refused?: string[];
  error?: string;
  limited?: boolean;
  flagged?: boolean;
  answer?: unknown;
  tokens?: { input: number; output: number; cacheRead: number; cacheWrite: number };
  turns?: number | null;
  costUsd?: number | null;
  denials?: { count: number; tools: string[] };
};
export function noResultReason(stderr: string): string;
export function readResult(stdout: string, stderr?: string, key?: string | null): AgentResult;
export function runClaude(run: {
  claude: string;
  args: string[];
  env: Record<string, string>;
  cwd: string;
  input: string;
}): Promise<{ stdout: string; stderr: string; code: number | null }>;
