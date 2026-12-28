import { CLAUDE_CLIENT_MISSING_TEXT, claudeChipInstallNote } from "@shared/claudeClient";
import type { ClientSetupState } from "@shared/clientSetup";
import * as m from "@shared/i18n/messages.generated";
import { CLAUDE_PROVIDER_ID, type ProviderView } from "@shared/providers";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { gone, shown } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * docs/claude-client.md, "Claude Code inside WSL": a person whose Claude Code
 * is only in WSL could not connect Claude on the welcome screen and was not
 * told why. The screen installs a Windows copy, and says why it needs one:
 * one button at a time, from Set up Claude to Sign in (docs/first-launch.md).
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
    "inf:accounts:add": () => new Promise(() => {}),
  });
  await openSize();
  await openWindow(bridge);
  expect((await shown("[data-connect-wsl]")).textContent).toBe(m.accountsClaudeInWsl());
  const client = "Claude Code";

  // Section: a press says each step as it comes, with the time it has run and a bar that fills.
  const setUp = await shown('[data-gate-main="set-up"]');
  expect(setUp.textContent).toBe(m.shellGateSetUp({ provider: "Claude" }));
  await expect.poll(() => getComputedStyle(setUp).visibility).toBe("visible");
  setUp.focus();
  await userEvent.keyboard("{Enter}");
  const step = await shown('[data-client-setup="downloading"]');
  expect(step.textContent).toContain(`${m.accountsSetupDownloading()}1m 05s`);
  const lit = () =>
    Number(document.querySelector('[role="progressbar"]')?.getAttribute("aria-valuenow"));
  const downloaded = lit();
  await gone("[data-connect-wsl]");
  at("installing");
  expect((await shown('[data-client-setup="installing"]')).textContent).toContain(
    m.accountsSetupInstalling(),
  );
  expect(lit()).toBeGreaterThan(downloaded);
  expect(document.querySelector("[data-gate-main]")).toBeNull();

  // Section: a failure says what went wrong, and the button is there to press again.
  at("failed", "download");
  finish(false);
  expect((await shown('[data-client-setup="failed"] [role="status"]')).textContent).toBe(
    m.accountsSetupFailedDownload({ client }),
  );
  await userEvent.click(await shown('[data-gate-main="again"]'));
  await shown('[data-client-setup="downloading"]');

  // Section: the end says so, and Sign in is the one button left, with no restart.
  at("ready");
  finish(true);
  expect((await shown('[data-client-setup="ready"] [role="status"]')).textContent).toBe(
    m.shellGateLastStep({ provider: "Claude" }),
  );
  expect((await shown("[data-gate-title]")).textContent).toBe(m.accountsSetupReady({ client }));
  await userEvent.click(await shown('[data-gate-main="sign-in"]'));
  await expect
    .poll(() => bridge.requests("inf:accounts:add").map(([provider]) => provider))
    .toEqual([CLAUDE_PROVIDER_ID]);
});
