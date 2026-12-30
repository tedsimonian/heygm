/**
 * A list of models holds every model of every connected account
 * (docs/model-lists.md, "The by-name controls"): the GM's list and the
 * story writer's group them by company, older models too, and the button
 * under each list opens the page where a missing one's account is connected.
 */

import { join } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { seedAccountAuth, seedAccountRegistry, seedAccountStore } from "./accountFixtures";
import { expectClaudeConnected, launchSignedInClaude } from "./claudeAccount";
import type { LaunchedApp } from "./launch";
import { settled } from "./layout";
import { writeMockClaudeClient } from "./mockClaudeClient";
import { openSettingsPlace, settingsPanel } from "./settingsPlaces";

const CLAUDE = "acct_claude";
const KEYED = ["xai", "openrouter"] as const;

let app: LaunchedApp | undefined;
test.afterEach(async () => {
  await app?.close();
  app = undefined;
});

/** Claude, Codex, Grok and OpenRouter, each connected with a sign-in that reaches nobody. */
async function launch(): Promise<LaunchedApp> {
  const dir = scratchDir("heygm-e2e-connected-");
  seedAccountStore(dir, "anthropic-claude", CLAUDE);
  seedAccountStore(dir, "openai-codex", "acct_codex");
  seedAccountAuth(dir, "openai-codex", "acct_codex", {
    "openai-codex": {
      type: "oauth",
      access: "disposable",
      refresh: "disposable",
      expires: Date.now() + 24 * 60 * 60_000,
      accountId: "disposable",
    },
  });
  for (const id of KEYED) {
    seedAccountStore(dir, id, `acct_${id}`);
    seedAccountAuth(dir, id, `acct_${id}`, { [id]: { type: "api_key", key: "disposable-key" } });
  }
  const account = (id: string, providerId: string, kind: string, createdAt: number) => ({
    id,
    providerId,
    kind,
    label: "Personal",
    enabled: true,
    createdAt,
  });
  seedAccountRegistry(dir, [
    account(CLAUDE, "anthropic-claude", "subscription_oauth", 1),
    account("acct_codex", "openai-codex", "subscription_oauth", 2),
    ...KEYED.map((id, index) => account(`acct_${id}`, id, "api_key", 3 + index)),
  ]);
  return launchSignedInClaude(CLAUDE, {
    withMockProvider: true,
    userDataDir: dir,
    env: {
      PI_OFFLINE: "1",
      HEYGM_CLAUDE_USAGE_URL: "http://127.0.0.1:9/usage",
      HEYGM_CLAUDE_CLI: writeMockClaudeClient(join(dir, "claude-stub"), {}),
    },
  });
}

/** The companies a list groups its models under, in order. */
const companies = (select: Locator) =>
  select
    .locator("optgroup")
    .evaluateAll((groups) => groups.map((group) => group.getAttribute("label")));

test("every connected account's models are listed, and a missing one leads to AI accounts", async () => {
  app = await launch();
  const { page } = app;
  await expectClaudeConnected(page, CLAUDE);
  await page.getByRole("button", { name: "Settings" }).click();
  const ai = await openSettingsPlace(page, "ai");

  const gm = ai.locator('[data-setting="firstmate-model"]');
  const gmList = gm.locator("select");
  await expect(gmList.locator("optgroup")).toHaveCount(5);
  expect(await companies(gmList)).toEqual(
    expect.arrayContaining(["Claude", "Codex", "Grok", "OpenRouter"]),
  );
  // An older model is a choice of its own, and picking it holds.
  const older = await page.evaluate(async () => {
    const { byName } = await window.heygm.models.slots();
    const model = byName.find((row) => row.provider === "openai-codex");
    return model && { provider: model.provider, id: model.id };
  });
  if (!older) throw new Error("The Codex account serves no older model");
  const key = `${older.provider}/${older.id}`;
  const saved = () => page.evaluate(() => window.heygm.settings.getFirstmateModel());
  await gmList.selectOption(key);
  await expect.poll(saved).toEqual(older);
  await expect(gmList).toHaveValue(key);
  await gmList.selectOption("");
  await expect.poll(saved).toBeNull();
  // OpenRouter serves hundreds, which stay behind the field that finds them by typing.
  await expect(gmList.getByText(m.settingsGeneralModelByName())).toHaveCount(1);

  const story = ai.locator('[data-setting="story-writer"]');
  expect(await companies(story.locator("select"))).toEqual(
    expect.arrayContaining(["Claude", "Codex", "Grok", "OpenRouter"]),
  );
  await story.scrollIntoViewIfNeeded();
  await page.screenshot({ path: test.info().outputPath("story.png") });

  await gm.scrollIntoViewIfNeeded();
  await gmList.click();
  await expect(gmList.locator("optgroup").first()).toBeVisible();
  await settled(page, () => gmList.locator("optgroup").first().boundingBox());
  await page.screenshot({ path: test.info().outputPath("gm-open.png") });
  await page.keyboard.press("Escape");

  for (const place of ["gm", "story", "models"] as const) {
    await openSettingsPlace(page, "ai");
    const holder =
      place === "models" ? await openSettingsPlace(page, "models") : place === "gm" ? gm : story;
    await expect(holder.getByText(m.modelMissing())).toBeVisible();
    if (place === "models") await page.screenshot({ path: test.info().outputPath("models.png") });
    await holder.getByRole("button", { name: m.modelMissingConnect() }).click();
    await expect(settingsPanel(page, "accounts")).toBeVisible();
  }
  await page.screenshot({ path: test.info().outputPath("accounts.png") });
});
