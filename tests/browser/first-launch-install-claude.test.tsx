import { CLAUDE_CLIENT_MISSING_TEXT, claudeChipInstallNote } from "@shared/claudeClient";
import type { ClientSetupState } from "@shared/clientSetup";
import * as m from "@shared/i18n/messages.generated";
import { CLAUDE_PROVIDER_ID, type ProviderView } from "@shared/providers";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { button, chooseAtWelcome, gone, shown } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * docs/claude-client.md, "Claude Code inside WSL": a person whose Claude Code
 * is only in WSL could not connect Claude on the welcome screen and was not
 * told why. The screen installs a Windows copy, and says why it needs one.
 */

const CLAUDE: ProviderView = {
  id: CLAUDE_PROVIDER_ID,
  name: "Claude",
  tier: "subscription",
  authTypes: ["oauth"],
  connected: false,
  billedPerToken: false,
};
const WITHOUT_CLIENT: ProviderView = {
  ...CLAUDE,
  authTypes: [],
  unavailable: { note: claudeChipInstallNote(), detail: CLAUDE_CLIENT_MISSING_TEXT },
};

test("With WSL, the welcome screen says why Windows needs its own Claude Code, installs it by keyboard and says each step and the end", async () => {
  let state: ClientSetupState | undefined;
  let finish = (_ready: boolean) => {};
  const at = (step: ClientSetupState["step"], why?: ClientSetupState["why"]) => {
    state = { client: "claude", step, running: 65_000, ...(why ? { why } : {}) };
  };
  const bridge = fakeBridge({
    ...freshHome(),
    "inf:auth:providers": () => [state?.step === "ready" ? CLAUDE : WITHOUT_CLIENT],
    "inf:auth:missing-clients": () => (state?.step === "ready" ? [] : ["claude"]),
    "inf:auth:has-wsl": true,
    "inf:auth:client-setups": () => (state ? [state] : []),
    "inf:auth:install-client": () => {
      at("downloading");
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  });
  await openSize();
  await openWindow(bridge);
  await chooseAtWelcome("here");
  const gate = await shown('[data-first-run-gate="open"]');
  expect((await shown("[data-connect-wsl]")).textContent).toBe(m.accountsClaudeInWsl());
  const client = "Claude Code";

  // Section: a press says each step as it comes, with the time it has run.
  button(gate, m.accountsInstallClaude()).focus();
  await userEvent.keyboard("{Enter}");
  const step = await shown('[data-client-setup="downloading"]');
  expect(step.textContent).toBe(`${m.accountsSetupDownloading({ client })}1m 05s`);
  await gone("[data-connect-wsl]");
  at("installing");
  expect((await shown('[data-client-setup="installing"]')).textContent).toContain(
    m.accountsSetupInstalling({ client }),
  );

  // Section: a failure says what went wrong, and the button is there to press again.
  at("failed", "download");
  finish(false);
  expect((await shown('[data-client-setup="failed"]')).textContent).toBe(
    m.accountsSetupFailedDownload({ client }),
  );
  await userEvent.click(await shown('[data-install-client="claude"]:not(:disabled)'));
  await shown('[data-client-setup="downloading"]');

  // Section: the end says so, and the chip can be pressed with no restart.
  at("ready");
  finish(true);
  expect((await shown('[data-client-setup="ready"]')).textContent).toBe(
    m.accountsSetupReadyClaude({ client }),
  );
  await gone('[data-install-client="claude"]');
  await shown(`[data-connect-provider="${CLAUDE_PROVIDER_ID}"]:not([aria-disabled="true"])`);
});
