import { expect, type Locator, test } from "@playwright/test";
import { SettingsStore } from "../../src/core/storage/settingsStore";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import {
  seedAccountAuth,
  seedAccountRegistry,
  seedAccountRoot,
  seedAccountStore,
} from "./accountFixtures";
import { type LaunchedApp, launchApp } from "./launch";
import { readSavedData } from "./savedData";
import { openSettingsPlace } from "./settingsPlaces";
import { focusOn, pressKey, pressWindowKey } from "./windowKeys";

/**
 * An approved plan, part 1: the Image generation list in Settings >
 * Intelligence (docs/image-generation.md). Its Codex row shows after Web
 * search while a Codex account is connected, starts on (the person's
 * `image_default` answer, "On, like the Web search rows"), turns off by
 * keyboard and stays off after a restart; with no Codex account the list is
 * not there. An approved plan adds a Grok row after Codex while a
 * Grok subscription sign-in is connected, on until switched off; a Grok API
 * key shows no row. An OpenRouter account adds a row that starts off, since
 * each picture costs money, and stays on once turned on.
 */

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

/** A Codex plan account, on, with no allowance reading yet. */
function seedCodex(userDataDir: string): void {
  seedAccountRoot(userDataDir);
  seedAccountStore(userDataDir, "openai-codex", "acct-codex");
  seedAccountAuth(userDataDir, "openai-codex", "acct-codex", {
    "openai-codex": {
      type: "oauth",
      access: "a",
      refresh: "r",
      expires: Date.now() + 30 * 24 * 60 * 60 * 1000,
    },
  });
  seedAccountRegistry(userDataDir, [
    {
      id: "acct-codex",
      providerId: "openai-codex",
      kind: "subscription_oauth",
      label: "Personal",
      enabled: true,
      createdAt: Date.parse("2026-08-01T00:00:00Z"),
    },
  ]);
}

/** A Grok sign-in, on, of the kind given: a subscription or an API key. */
function seedGrok(
  userDataDir: string,
  kind: "subscription_oauth" | "api_key",
): {
  id: string;
  providerId: string;
  kind: "subscription_oauth" | "api_key";
  label: string;
  enabled: boolean;
  createdAt: number;
} {
  seedAccountStore(userDataDir, "xai", "acct-grok");
  seedAccountAuth(userDataDir, "xai", "acct-grok", {
    xai:
      kind === "subscription_oauth"
        ? {
            type: "oauth",
            access: "a",
            refresh: "r",
            expires: Date.now() + 30 * 24 * 60 * 60 * 1000,
          }
        : { type: "api_key", key: ["xai", "invented-key-for-tests"].join("-") },
  });
  return {
    id: "acct-grok",
    providerId: "xai",
    kind,
    label: "Personal",
    enabled: true,
    createdAt: Date.parse("2026-08-01T00:00:00Z"),
  };
}

async function openIntelligence(app: LaunchedApp): Promise<void> {
  await pressWindowKey(app.app, ",", ["meta"]);
  await openSettingsPlace(app.page, "paid", { keys: true });
}

const imageList = (app: LaunchedApp) =>
  app.page.locator("[data-intelligence-block='image-generation']");

const codexSwitch = (list: Locator) =>
  list.getByRole("switch", { name: m.settingsImageGenerationAllow({ source: "Codex" }) });

const grokSwitch = (list: Locator) =>
  list.getByRole("switch", { name: m.settingsImageGenerationAllow({ source: "Grok" }) });

const savedChoice = (userDataDir: string) =>
  readSavedData(userDataDir, (db) => new SettingsStore(db).getImageGeneration());

test("the Image generation list shows a connected Codex plan, and its switch turned off by keyboard stays off", async () => {
  const userDataDir = scratchDir("heygm-image-generation-list-");
  seedCodex(userDataDir);
  launched = await launchApp({ userDataDir, withMockProvider: true });
  const { homeDir } = launched;
  await openIntelligence(launched);
  let list = imageList(launched);
  await expect(list).toBeVisible();
  await expect(list).toContainText(m.settingsImageGenerationHeading());
  const rows = list.locator("[data-setting-row]");
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toContainText("Codex");
  await expect(rows.nth(0)).toContainText(m.settingsImageGenerationCodexUses());
  await expect(rows.nth(0)).toContainText(m.settingsImageGenerationCodexWhere());
  const codex = codexSwitch(list);
  await expect(codex).toHaveAttribute("aria-checked", "true");

  await focusOn(codex);
  await pressKey(codex, "Space");
  await expect(codex).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => savedChoice(userDataDir)).toEqual({ codex: false });

  await launched.close();
  launched = await launchApp({ userDataDir, homeDir, withMockProvider: true });
  await openIntelligence(launched);
  list = imageList(launched);
  await expect(codexSwitch(list)).toHaveAttribute("aria-checked", "false");
});

test("with no Codex account the Image generation list is not there", async () => {
  launched = await launchApp({ withMockProvider: true });
  await openIntelligence(launched);
  // The list was read, and drew no row and took no room.
  const list = imageList(launched);
  await expect(list).toBeAttached();
  await expect(list).toBeHidden();
  await expect(list.locator("[data-setting-row]")).toHaveCount(0);
});

test("a connected Grok subscription shows its row after Codex, on, and its switch turned off by keyboard stays off", async () => {
  const userDataDir = scratchDir("heygm-image-generation-grok-");
  seedCodex(userDataDir);
  const grok = seedGrok(userDataDir, "subscription_oauth");
  seedAccountRegistry(userDataDir, [
    {
      id: "acct-codex",
      providerId: "openai-codex",
      kind: "subscription_oauth",
      label: "Personal",
      enabled: true,
      createdAt: Date.parse("2026-08-01T00:00:00Z"),
    },
    grok,
  ]);
  launched = await launchApp({ userDataDir, withMockProvider: true });
  const { homeDir } = launched;
  await openIntelligence(launched);
  let list = imageList(launched);
  const rows = list.locator("[data-setting-row]");
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText("Codex");
  await expect(rows.nth(1)).toContainText("Grok");
  await expect(rows.nth(1)).toContainText(m.settingsImageGenerationGrokUses());
  await expect(rows.nth(1)).toContainText(m.settingsImageGenerationGrokWhere());
  const grokRow = grokSwitch(list);
  await expect(grokRow).toHaveAttribute("aria-checked", "true");

  await focusOn(grokRow);
  await pressKey(grokRow, "Space");
  await expect(grokRow).toHaveAttribute("aria-checked", "false");
  await expect(codexSwitch(list)).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => savedChoice(userDataDir)).toEqual({ grok: false });

  await launched.close();
  launched = await launchApp({ userDataDir, homeDir, withMockProvider: true });
  await openIntelligence(launched);
  list = imageList(launched);
  await expect(grokSwitch(list)).toHaveAttribute("aria-checked", "false");
});

test("a Grok API key alone shows no Image generation list", async () => {
  const userDataDir = scratchDir("heygm-image-generation-grok-key-");
  seedAccountRoot(userDataDir);
  seedAccountRegistry(userDataDir, [seedGrok(userDataDir, "api_key")]);
  launched = await launchApp({ userDataDir, withMockProvider: true });
  await openIntelligence(launched);
  const list = imageList(launched);
  await expect(list).toBeAttached();
  await expect(list).toBeHidden();
  await expect(list.locator("[data-setting-row]")).toHaveCount(0);
});

test("a connected OpenRouter account shows its row, off, and its switch turned on by keyboard stays on", async () => {
  const userDataDir = scratchDir("heygm-image-generation-openrouter-");
  seedAccountRoot(userDataDir);
  seedAccountStore(userDataDir, "openrouter", "acct-openrouter");
  seedAccountAuth(userDataDir, "openrouter", "acct-openrouter", {
    openrouter: { type: "api_key", key: ["openrouter", "invented-key-for-tests"].join("-") },
  });
  seedAccountRegistry(userDataDir, [
    {
      id: "acct-openrouter",
      providerId: "openrouter",
      kind: "api_key",
      label: "Personal",
      enabled: true,
      createdAt: Date.parse("2026-08-01T00:00:00Z"),
    },
  ]);
  launched = await launchApp({ userDataDir, withMockProvider: true });
  const { homeDir } = launched;
  await openIntelligence(launched);
  const openRouterSwitch = (app: LaunchedApp) =>
    imageList(app).getByRole("switch", {
      name: m.settingsImageGenerationAllow({ source: "OpenRouter" }),
    });
  const rows = imageList(launched).locator("[data-setting-row]");
  await expect(rows).toHaveCount(1);
  await expect(rows.nth(0)).toContainText(m.settingsImageGenerationOpenrouterUses());
  await expect(rows.nth(0)).toContainText(m.settingsImageGenerationOpenrouterWhere());
  const row = openRouterSwitch(launched);
  await expect(row).toHaveAttribute("aria-checked", "false");

  await focusOn(row);
  await pressKey(row, "Space");
  await expect(row).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => savedChoice(userDataDir)).toEqual({ openrouter: true });

  await launched.close();
  launched = await launchApp({ userDataDir, homeDir, withMockProvider: true });
  await openIntelligence(launched);
  await expect(openRouterSwitch(launched)).toHaveAttribute("aria-checked", "true");
});
