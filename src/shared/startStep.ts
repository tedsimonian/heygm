/** Marks name the work just completed, so the next entry names the work in progress. */
export const START_STEPS = [
  "launch",
  "saved-data-check",
  "pi-accounts",
  "account-warm",
  "shell-path",
  "database-open",
  "settings-runbooks",
  "projects",
  "forges",
  "stores-quota",
  "devices",
  "personal-workspace",
  "task-channel",
  "studio-plugins",
  "local-orchestrator",
  "gm-wiring",
  "door",
  "connected",
] as const;
export type StartStep = (typeof START_STEPS)[number];
