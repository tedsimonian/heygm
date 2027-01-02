/**
 * The Claude login a live benchmark attempt runs on: the one of the Claude
 * helper's client that started it, as a live evaluation's Claude role does
 * (docs/account-evaluation.md, "The Claude helper's client").
 *
 * Kept apart from `attempt.ts`, which boots the whole core, so a unit test
 * reads it without loading the model clients.
 */

import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { CLAUDE_FOLDER_FILE, readOwnFolder } from "../../src/core/claude/claudeAuth.ts";
import { CLAUDE_PROVIDER_ID } from "../../src/shared/providers.ts";
import {
  seedAccountRegistry,
  seedAccountRoot,
  seedAccountStore,
} from "../../tests/e2e/accountFixtures.ts";
import { claudeStudioClient, claudeStudioFolder } from "../evals/runner.ts";

/**
 * The running app holds the client's folder for the client's whole life, so
 * its own renewal never runs beside the attempt's clients; `underClient` says
 * whether the attempt still runs under that client.
 */
export type StudioLogin = { folder: string; underClient: () => boolean };

/** Read from the helper's shell before its session variables leave this process. */
export function studioLogin(env: NodeJS.ProcessEnv = process.env): StudioLogin {
  return { folder: claudeStudioFolder(env), underClient: claudeStudioClient(env) };
}

/** The one Claude account a live attempt's state starts with. */
export const STUDIO_ACCOUNT_ID = "acct_studiologin";

/**
 * Give a live attempt's new state one Claude account whose login is the
 * helper client's own folder, as Connect leaves an account once its
 * sign-in is in (docs/claude-client.md, "Each Claude account's own folder"),
 * so the core serves Claude with no sign-in of its own. Written before the
 * core boots, as the journeys seed a profile, since no vault has opened the
 * state yet. Only an account's own folder can be named that way: a client
 * on the Terminal's `~/.claude` would leave an account the GM asks
 * to sign in once more, and the attempt would stop on that card.
 */
export function seedStudioLogin(stateDir: string, login: StudioLogin): void {
  if (!login.underClient()) {
    throw new Error(
      "A live attempt runs under a Claude helper's own client, on its login (docs/account-evaluation.md, \"The Claude helper's client\"): start it from that helper's shell.",
    );
  }
  seedAccountRoot(stateDir);
  seedAccountStore(stateDir, CLAUDE_PROVIDER_ID, STUDIO_ACCOUNT_ID);
  const accountDir = join(stateDir, "accounts", CLAUDE_PROVIDER_ID, STUDIO_ACCOUNT_ID);
  writeFileSync(
    join(accountDir, CLAUDE_FOLDER_FILE),
    `${JSON.stringify({ version: 1, configDir: login.folder })}\n`,
    { mode: 0o600 },
  );
  if (readOwnFolder(accountDir) !== login.folder) {
    throw new Error(
      `The Claude helper's client runs on ${login.folder}, not on an account's own folder: start the attempt from a helper whose account has its own folder.`,
    );
  }
  seedAccountRegistry(stateDir, [
    {
      id: STUDIO_ACCOUNT_ID,
      providerId: CLAUDE_PROVIDER_ID,
      kind: "subscription_oauth",
      label: "Personal",
      enabled: true,
      createdAt: Date.now(),
    },
  ]);
}
