import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { seedAccountAuth, seedAccountRegistry, seedAccountStore } from "./accountFixtures";
import { launchApp } from "./launch";
import { settingRow, settingsSection } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { pressWindowKey } from "./windowKeys";

// The approval-modes-policy part of the approved enterprise controls plan
// (docs/managed-policy.md, "Approval modes"), on the person's answer
// "everyone-full": everyone gets a Studio actions setting, Full access by
// default; an administrator's `allowedApprovalModes` limits which mode they
// may pick, the studio runs the nearest stricter allowed mode, every writer
// refuses a forbidden pick naming the organization, the Organization section
// says what the keys come to, and an unreadable source allows only Ask first.

function studioActions(page: Page) {
  return page.evaluate(() => window.heygm.settings.getStudioActions());
}

test("Administrator policy: Studio actions limited to what the organization allows", async () => {
  const policyDir = scratchDir("heygm-studio-actions-");
  const file = join(policyDir, "managed-policy.json");
  const userDataDir = scratchDir("heygm-studio-actions-home-");
  // A disposable API key account, so the Models board has a model that is not Claude's.
  const accountId = "acct_studio_actions_xai";
  seedAccountStore(userDataDir, "xai", accountId, { recursive: true });
  seedAccountAuth(
    userDataDir,
    "xai",
    accountId,
    { xai: { type: "api_key", key: "disposable-key" } },
    {},
  );
  seedAccountRegistry(
    userDataDir,
    [
      {
        id: accountId,
        providerId: "xai",
        kind: "api_key",
        label: "Personal",
        enabled: true,
        createdAt: 1,
      },
    ],
    {},
    {},
  );
  const app = await launchApp({
    withMockProvider: true,
    userDataDir,
    env: { HEYGM_MANAGED_POLICY_DIR: policyDir },
  });
  try {
    const { page } = app;
    const row = settingRow(page, "studio-actions");
    const select = row.getByRole("combobox", { name: m.settingsStudioActions() });

    await test.step("unmanaged, Helper actions is Full access, and a pick of Ask first is kept", async () => {
      await pressWindowKey(app.app, ",", ["meta"]);
      await expect(settingsSection(page, "general")).toBeVisible();
      await expect(select).toHaveValue("full");
      await expect(row.locator("[data-studio-actions-runs]")).toHaveCount(0);
      await select.selectOption("ask");
      await expect.poll(async () => (await studioActions(page)).pick).toBe("ask");
      await select.selectOption("full");
      await expect.poll(async () => (await studioActions(page)).mode).toBe("full");
    });

    await test.step("a policy allowing Automatic review and Ask first: the studio runs under Automatic review", async () => {
      writeFileSync(
        file,
        JSON.stringify({
          allowedApprovalModes: ["auto", "ask"],
          autoReview: {
            environment: ["Trusted source control: git.example.com/acme"],
            soft_deny: ["Never push to a release branch", "Never delete a storage bucket"],
            hard_deny: ["Never read files under ~/.ssh"],
          },
        }),
      );
      await expect(row.locator('[data-studio-actions-runs="auto"]')).toHaveText(
        m.settingsStudioActionsRunsAs({ mode: m.settingsStudioActionsAuto() }),
      );
      await expect(row.locator('[data-policy-locked="allowedApprovalModes"]')).toHaveText(
        m.settingsPolicyLockedFrom({ sources: file }),
      );
      await expect(select.locator('option[value="full"]')).toBeDisabled();
      await expect(select).toHaveValue("full");
      expect(await studioActions(page)).toEqual({
        pick: "full",
        allowed: ["auto", "ask"],
        mode: "auto",
      });
      await openSettingsPlace(page, "helpers");
      await expect(settingRow(page, "policy-allowedApprovalModes")).toContainText(
        m.settingsPolicyListAllowedOnly({
          items: `${m.settingsStudioActionsAuto()}, ${m.settingsStudioActionsAsk()}`,
        }),
      );
      await expect(settingRow(page, "policy-autoReview")).toContainText(
        m.settingsPolicyAutoReviewRules({
          environment: "1",
          allow: "0",
          softDeny: "2",
          hardDeny: "1",
        }),
      );
    });

    await test.step("picking Full access is refused, naming the organization", async () => {
      const refused = await page.evaluate(() =>
        window.heygm.settings.setStudioActions("full").then(
          () => "",
          (error: Error) => error.message,
        ),
      );
      expect(refused).toContain(m.settingsPolicyRefused({ setting: m.settingsStudioActions() }));
      expect((await studioActions(page)).pick).toBe("full");
    });

    await test.step("a policy file that is not JSON allows only Ask first", async () => {
      writeFileSync(file, "{ allowedApprovalModes: [");
      await expect.poll(async () => (await studioActions(page)).allowed).toEqual(["ask"]);
      expect((await studioActions(page)).mode).toBe("ask");
    });

    await test.step("an empty policy gives every mode back, and the pick of Full access runs again", async () => {
      writeFileSync(file, "{}");
      await expect.poll(async () => (await studioActions(page)).mode).toBe("full");
      expect((await studioActions(page)).allowed).toEqual(["full", "auto", "ask"]);
    });
  } finally {
    await app.close();
  }
});
