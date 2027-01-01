import type { AuthPromptView, ProviderView } from "@shared/providers";
import { expect, test } from "vitest";
import { userEvent } from "vitest/browser";
import { fakeBridge } from "./bridge";
import { shown } from "./devicesTab";
import { freshHome } from "./freshHome";
import { openSize, openWindow } from "./window";

/**
 * docs/first-launch.md: an empty key is never sent as a sign-in, so it saves no
 * account, and Escape cancels the page that asks for one.
 */

const provider = (id: string, name: string, type: "oauth" | "api_key"): ProviderView => ({
  id,
  name,
  tier: "subscription",
  authTypes: [type],
  connected: false,
  billedPerToken: false,
});

const KEY: AuthPromptView = {
  promptId: "key-1",
  providerId: "openrouter",
  accountId: "acct_new",
  kind: "secret",
  message: "Enter OpenRouter API key",
};

test("An empty key cannot be sent, and Escape cancels the page that asks for a key", async () => {
  const bridge = fakeBridge({
    ...freshHome(),
    "inf:auth:providers": () => [
      provider("openai-codex", "Codex", "oauth"),
      provider("openrouter", "OpenRouter", "api_key"),
    ],
    "inf:auth:missing-clients": ["codex"],
    "inf:accounts:add": () => new Promise(() => {}),
    "inf:auth:prompt-reply": { ok: true },
  });
  await openSize();
  await openWindow(bridge);
  await userEvent.click(await shown("[data-gate-another-ai], [data-gate-main='choose']"));
  const row = await shown('[data-connect-provider="openrouter"]');
  // Codex signs in without its client, so nothing here offers to install one.
  expect(document.querySelector('[data-install-client="codex"]')).toBeNull();
  await userEvent.click(row);
  bridge.push("inf:auth:prompt", KEY);

  const field = (await shown('.fm-gate input[type="password"]')) as HTMLInputElement;
  const submit = await shown('.fm-gate button[type="submit"]');
  await expect.poll(() => document.activeElement).toBe(field);
  expect((submit as HTMLButtonElement).disabled).toBe(true);
  await userEvent.keyboard("{Enter}");
  await userEvent.keyboard("  {Enter}");
  expect(bridge.requests("inf:auth:prompt-reply")).toEqual([]);

  // Section: Escape is the key page's Cancel.
  await userEvent.keyboard("{Escape}");
  await expect.poll(() => bridge.requests("inf:auth:prompt-reply")).toEqual([["key-1", null]]);
});
