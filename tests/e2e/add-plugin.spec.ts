import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import { runbookAddedLine, runbookConsentTitle } from "../../src/core/runbooks/words";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { regionShot, windowShot } from "./pictures";
import { feedLine } from "./rails";
import { settingRow } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { shownCard } from "./stack";
import { pressKey } from "./windowKeys";

// Intent: a person adds a plugin made for another AI tool without knowing any HeyGM word:
// they paste its folder in Settings, read what it brings on the card, say yes, and can take it
// away in the same place. Keyboard only, isolated files, no account and no network.
// Completion: nothing is added before Add it; the row then has a switch and Remove, and Remove
// asks once and takes the row away.
// biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture argument before testInfo.
test("add a plugin from Settings, read what it brings, and remove it", async ({}, testInfo) => {
  const source = join(scratchDir("inf-plugin-source-"), "sprite-kit");
  const write = (file: string, text: string) => {
    mkdirSync(join(source, file, ".."), { recursive: true });
    writeFileSync(join(source, file), text);
  };
  write(
    "plugin.json",
    JSON.stringify({
      name: "sprite-kit",
      displayName: "Sprite Kit",
      version: "1.2.0",
      description: "Cuts sprite sheets and names each frame.",
      author: { name: "Rin" },
    }),
  );
  write(
    "skills/cut-sheets/SKILL.md",
    "---\nname: cut-sheets\ndescription: Cut a sprite sheet into named frames.\n---\nRun scripts/cut.py.\n",
  );
  write("skills/cut-sheets/scripts/cut.py", "print('cut')\n");
  write("hooks.json", "{}");
  write(
    "mcp.json",
    JSON.stringify({ mcpServers: { aseprite: { command: "npx", args: ["-y", "aseprite-mcp"] } } }),
  );
  const at = await launchApp({ withMockProvider: true });
  const books = () => at.page.evaluate(() => window.heygm.settings.getRunbooks());
  const openRunbooks = async () => {
    await at.page.getByRole("button", { name: "Settings", exact: true }).click();
    await openSettingsPlace(at.page, "guides");
  };
  try {
    await resizeWindow(at.app, at.page, { width: 1280, height: 900 });
    await openRunbooks();
    const yours = at.page.locator('[data-runbooks-group="yours"]');
    const field = yours.getByRole("textbox", { name: m.settingsPluginsAddField() });
    await field.fill("something for sprites please");
    await pressKey(field, "Enter");
    await expect(yours.getByRole("status")).toHaveText(m.settingsPluginsUnread());
    await field.fill(source);
    await pressKey(field, "Enter");
    await expect(yours.getByRole("status")).toHaveText(m.settingsPluginsAsked());
    await regionShot(yours, testInfo.outputPath("add-box.png"));
    expect((await books()).some((book) => book.id === "sprite-kit")).toBe(false);
    await at.page.keyboard.press("Escape");

    const title = runbookConsentTitle("Sprite Kit");
    await expect(shownCard(at.page, title)).toBeVisible();
    const body = cardBody(at.page, title).locator("body");
    await expect(body).toContainText("cut-sheets/scripts/cut.py");
    await expect(body).toContainText(m.cardConsentToolsList({ list: "aseprite" }));
    await expect(body).toContainText(m.cardConsentLeavesOutParts({ list: "hooks (1)" }));
    await expect(body).toContainText(m.cardConsentProgramsNote());
    await windowShot(at.page, testInfo.outputPath("add-card.png"));
    await pressKey(at.page.getByRole("button", { name: "Add it", exact: true }), "Enter");
    await expect(feedLine(at.page, runbookAddedLine("Sprite Kit", "Rin"))).toBeVisible();

    await openRunbooks();
    const row = settingRow(at.page, "runbook-sprite-kit");
    await expect(row.getByRole("switch")).toHaveAttribute("aria-checked", "true");
    await regionShot(yours, testInfo.outputPath("added-row.png"));
    await pressKey(row.getByRole("button", { name: "Remove Sprite Kit" }), "Enter");
    await pressKey(row.getByRole("button", { name: "Remove", exact: true }), "Enter");
    await expect(row).toHaveCount(0);
    expect((await books()).some((book) => book.id === "sprite-kit")).toBe(false);
  } finally {
    await at.close();
  }
});
