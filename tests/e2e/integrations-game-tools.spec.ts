import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { GAME_TOOLS, isArtTool } from "../../src/shared/gameTools";
import * as m from "../../src/shared/i18n/messages.generated";
import { INTEGRATION_RULE_WORDS, INTEGRATIONS_MCP_WORDS } from "../../src/shared/integrations";
import { NOTES_LIST_TITLE, SAMPLE_NOTES } from "../helpers/mcpStandIn";
import { scratchDir } from "../helpers/scratchDirs";
import { type LaunchedApp, launchApp } from "./launch";
import { savedMcpHome, savedMcpServer } from "./mcpSavedHome";
import { settingsSection } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { pressKey, runFromSearch, typeInto, untilFocused } from "./windowKeys";

/**
 * The game tools in Settings → Integrations (docs/integrations.md, "Game
 * tools" and "Paid actions").
 *
 * - Promised result: every game tool has a button beside the MCP picks, the
 *   art and sound tools on a page of their own; one
 *   that needs the person's folder or key opens its form filled in and
 *   connects only once that is given; a paid tool's actions say they cost
 *   credits and offer no Always allow.
 * - Data: the Notes stand-in server (`tests/helpers/mcpStandIn.ts`) under a
 *   line that names ElevenLabs' package, so nothing reaches a real service.
 * - Completion signal: the form's fields and Connect, and the row's actions.
 * - Platform prerequisites: none.
 * - Shared resources: none.
 */

const STAND_IN = join(process.cwd(), "tests", "helpers", "mcpStandIn.ts");

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

test("the game tools' buttons open what each needs, and a paid action only ever asks", async () => {
  const book = join(scratchDir("heygm-game-tools-"), "elevenlabs-mcp");
  writeFileSync(book, JSON.stringify({ notes: SAMPLE_NOTES }));
  const runs = `'${process.execPath}' '${STAND_IN}' stdio modern '${book}'`;
  launched = await launchApp({
    userDataDir: savedMcpHome("heygm-game-tools-home-", [
      savedMcpServer("mcp-notion", "Notion", "https://mcp.notion.com/mcp"),
    ]),
  });
  const { app, page } = launched;
  const tab = settingsSection(page, "integrations");
  await runFromSearch(app, page, "settings.integrations");
  const chips = tab.locator('[data-connect-chips="game-tools"]');
  /** The page that adds these tools: art and sound have one, and the engines stand beside the work apps. */
  const openTools = async (place: "art" | "links") => {
    await openSettingsPlace(page, place, { keys: true });
    for (const tool of GAME_TOOLS)
      await expect(
        chips.getByRole("button", { name: m.integrationsMcpAdd({ name: tool.name }), exact: true }),
      ).toHaveCount(isArtTool(tool) === (place === "art") ? 1 : 0);
  };

  const form = tab.locator("[data-integration-mcp-form]");
  const line = form.getByLabel(INTEGRATIONS_MCP_WORDS.runs, { exact: true });
  const connect = form.getByRole("button", { name: INTEGRATIONS_MCP_WORDS.connect, exact: true });
  const chip = (id: string) => chips.locator(`[data-integration-game-tool="${id}"]`);

  await test.step("an engine asks for the project's folder first", async () => {
    await openTools("links");
    await pressKey(chip("unity"), "Enter");
    await untilFocused(line);
    await expect(form.locator('[data-integration-game-tool-hint="unity"]')).toHaveText(
      m.integrationsGameUnity(),
    );
    await expect(connect).toBeDisabled();
    await line.fill('unity mcp --project-path "/games/my game"');
    await expect(connect).toBeEnabled();
  });

  await test.step("a web tool asks for its key first", async () => {
    await openTools("art");
    await pressKey(chip("pixellab"), "Enter");
    const key = form.getByLabel(m.integrationsMcpKey(), { exact: true });
    await untilFocused(key);
    await expect(key).toHaveAttribute("type", "password");
    await expect(line).toHaveValue("https://api.pixellab.ai/mcp");
    await expect(connect).toBeDisabled();
    await typeInto(key, "pk_example");
    await expect(connect).toBeEnabled();
  });

  await test.step("a paid action says so and offers no Always allow", async () => {
    await page.evaluate((server) => window.heygm.integrations.addMcp(server), {
      name: "ElevenLabs",
      runs,
    });
    const row = tab.locator('[data-integration-row="mcp-elevenlabs"]');
    await expect(row).toBeVisible();
    await pressKey(tab.locator('[data-integration-toggle="mcp-elevenlabs"]'), "Enter");
    const action = tab.locator('[data-integration-action="list_notes"]');
    await expect(action.locator("[data-integration-action-paid]")).toHaveText(
      m.settingsIntegrationsPaid(),
    );
    const rule = action.getByRole("button", {
      name: `${NOTES_LIST_TITLE}: ${INTEGRATION_RULE_WORDS.ask}`,
    });
    await expect(rule).toHaveAttribute("aria-disabled", "true");
  });
});
