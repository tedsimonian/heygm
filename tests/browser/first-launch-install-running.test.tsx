import { CLAUDE_CLIENT_MISSING_TEXT, claudeChipInstallNote } from "@shared/claudeClient";
import * as m from "@shared/i18n/messages.generated";
import { CLAUDE_PROVIDER_ID, type ProviderView } from "@shared/providers";
import { expect, test } from "vitest";
import { fakeBridge } from "./bridge";
import { chooseAtWelcome, shown } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * docs/subscriptions-tab.md: an install goes on at the home while no page
 * shows it, so a page opened later still says where it stands.
 */

const WITHOUT_CLIENT: ProviderView = {
  id: CLAUDE_PROVIDER_ID,
  name: "Claude",
  tier: "subscription",
  authTypes: [],
  unavailable: { note: claudeChipInstallNote(), detail: CLAUDE_CLIENT_MISSING_TEXT },
  connected: false,
  billedPerToken: false,
};
test("A page opened during an install shows it, without WSL's note on a computer with none", async () => {
  const bridge = fakeBridge({
    ...freshHome(),
    "inf:auth:providers": [WITHOUT_CLIENT],
    "inf:auth:missing-clients": ["claude"],
    "inf:auth:has-wsl": false,
    "inf:auth:client-setups": [{ client: "claude", step: "installing", running: 9_000 }],
  });
  await openSize();
  await openWindow(bridge);
  expect((await shown('[data-client-setup="installing"]')).textContent).toContain(
    m.accountsSetupInstalling(),
  );
  // The other AIs stay one press away, and Claude's row there starts no second install.
  await chooseAtWelcome("here");
  await shown('[data-install-client="claude"]:disabled');
  await expect.poll(() => bridge.requests("inf:auth:has-wsl").length).toBe(1);
  expect(document.querySelector("[data-connect-wsl]")).toBeNull();
});
