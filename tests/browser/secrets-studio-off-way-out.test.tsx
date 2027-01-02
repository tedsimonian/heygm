import { expect, test } from "vitest";
import { page, userEvent } from "vitest/browser";
import * as m from "../../src/shared/i18n/messages.generated";
import type { SecretsDesktop, SecretsView } from "../../src/shared/secrets";
import { fakeBridge } from "./bridge";
import { freshHome } from "./freshHome";
import { openSettingsPlace } from "./settingsPlaces";
import { openSize, openWindow } from "./window";

// Intent: #479, after an earlier task's reproduction - on a deb, rpm or Arch install
// whose own desktop polkit cannot reach (no seat that can show one, or only a
// remote login), Settings -> Secrets' notice that no new secret use can be
// allowed names setting up an approving phone, Mac or Windows PC, the route
// that works there, instead of a desktop session at that computer.
// Outside report #1491: where the Windows account has no password, the notice
// names setting one or an approving device, and the recovery notice only the
// password, since no device restores Secrets.
test("the studio-off notice on a package install names the way out its desktop allows", async () => {
  await openSize();
  const home = freshHome();
  const studioOff = (desktop?: SecretsDesktop): SecretsView => ({
    ...(home["gm:secrets:view"] as SecretsView),
    availability: "available",
    allows: "nowhere",
    install: "package",
    ...(desktop ? { desktop } : {}),
  });
  const bridge = fakeBridge({
    ...home,
    "gm:secrets:shown": { shown: true },
    "gm:secrets:view": studioOff("none"),
  });
  await openWindow(bridge);
  await userEvent.click(page.getByRole("button", { name: m.shellTopBarSettings(), exact: true }));
  await openSettingsPlace("keys-kept");
  const notice = () => document.querySelector("[data-secrets-studio-off]")?.textContent ?? "";

  await expect.poll(notice).toContain(m.settingsSecretsStudioOffNoDesktop());
  expect(notice()).toContain(m.settingsSecretsStudioOffBody());
  expect(notice()).not.toContain(m.settingsSecretsStudioOffPackage());

  bridge.answer("gm:secrets:view", studioOff("remote"));
  bridge.push("gm:secrets:changed", {});
  await expect.poll(notice).toContain(m.settingsSecretsStudioOffRemote());
  expect(notice()).not.toContain(m.settingsSecretsStudioOffPackage());

  bridge.answer("gm:secrets:view", studioOff());
  bridge.push("gm:secrets:changed", {});
  await expect.poll(notice).toContain(m.settingsSecretsStudioOffPackage());
  expect(notice()).not.toContain(m.settingsSecretsStudioOffRemote());

  const noPassword = { ...studioOff(), install: "other", noPassword: true } as const;
  bridge.answer("gm:secrets:view", noPassword);
  bridge.push("gm:secrets:changed", {});
  await expect.poll(notice).toContain(m.settingsSecretsStudioOffNoPassword());
  expect(notice()).toContain(m.settingsSecretsStudioOffApprover());
  expect(notice()).not.toContain(m.settingsSecretsStudioOffOther());

  bridge.answer("gm:secrets:view", { ...noPassword, availability: "lost" });
  bridge.push("gm:secrets:changed", {});
  const recovery = () =>
    document.querySelector("[data-secrets-recovery-cannot-confirm]")?.textContent ?? "";
  await expect.poll(recovery).toContain(m.settingsSecretsStudioOffNoPassword());
  expect(recovery()).not.toContain(m.settingsSecretsStudioOffApprover());
  expect(recovery()).not.toContain(m.settingsSecretsStudioOffOther());
});
