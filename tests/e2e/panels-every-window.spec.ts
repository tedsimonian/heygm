import { cpSync, existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { appPathsFor } from "../../src/core/paths";
import { COMPUTER } from "../../src/shared/deviceNames";
import { scratchDir } from "../helpers/scratchDirs";
import { seedMockModelCatalog } from "./accountFixtures";
import { endCommands, run, runEnv } from "./commandRun";
import { chooseWhereGmLives } from "./firstLaunch";
import { panelBody } from "./frames";
import { type LaunchedApp, launchApp } from "./launch";
import { mockModelsJson } from "./mockModels";
import { startMockProvider } from "./mockProvider";
import { clickInBody } from "./stack";

/**
 * Panels in every window (docs/view.md, "Panels in every window"): the
 * person's answer panels=every-window on a plan, which takes in
 * an earlier task. The GM keeps each panel of the person's, its built
 * files and its data; every window that shows that GM asks it for
 * them and draws them itself, whether the window is its own program's, one
 * opened beside a command, or one on another computer. Data: two of the
 * panel fixtures under tests/fixtures/personal/, in the GM's own
 * workspace before it starts: `shaky`, which is always present, and
 * `open-items`, present while its store holds items. Shared resources: one
 * mock provider per journey, and each app's own loopback port.
 */

test.afterEach(endCommands);

/** The line tests/fixtures/personal/shaky/panel.tsx draws, and the one a journey saves over it. */
const SHAKY_LINE = "steady as she goes";
const SHAKY_REBUILT_LINE = "steadier still";
const PANELS = ["open-items", "shaky"];

/** The GM's workspace with the two fixture panels, before it starts. */
function seedPanels(userDataDir: string): string {
  const workspace = appPathsFor(userDataDir).personalWorkspaceDir;
  mkdirSync(workspace, { recursive: true });
  for (const panel of PANELS)
    cpSync(join(process.cwd(), "tests", "fixtures", "personal", panel), join(workspace, panel), {
      recursive: true,
    });
  return workspace;
}

/**
 * What a window that is not the GM's own program does with its
 * panels: it draws one from the files the GM built, a panel's
 * action runs at the GM and its answer shows here, and a panel the
 * GM builds again while the window is open is drawn anew.
 */
async function drawsTheGmsPanels(page: Page, workspace: string): Promise<void> {
  await test.step("draws a panel from the files the GM built", async () => {
    await expect(page.locator('[data-side-panel="shaky"]')).toBeVisible({ timeout: 60_000 });
    await expect(panelBody(page, "shaky").locator("[data-fixture]")).toHaveText(SHAKY_LINE);
    expect(
      (await page.evaluate(() => window.heygm.plugins.personal.list())).extensions.map(
        (extension) => extension.id,
      ),
    ).toEqual(PANELS);
  });

  await test.step("a panel's action runs at the GM, and its data shows here", async () => {
    const panel = page.locator('[data-side-panel="open-items"]');
    await expect(panel).toHaveCount(0);
    const filled = await page.evaluate(() =>
      window.heygm.plugins.invoke("open-items", "fill", ["alpha", "beta", "gamma"]),
    );
    expect(filled).toEqual({ ok: true, result: { filled: 3, host: "string" } });
    await expect(panel).toBeVisible();
    const body = panelBody(page, "open-items");
    await expect(body.locator("[data-fixture-item]")).toHaveCount(3);
    // The panel's own button asks the GM from inside its frame.
    await clickInBody(body.locator("[data-fixture-clear]"));
    await expect(panel).toHaveCount(0);
  });

  await test.step("a panel built again while the window is open is drawn anew", async () => {
    const source = join(workspace, "shaky", "panel.tsx");
    writeFileSync(source, readFileSync(source, "utf8").replace(SHAKY_LINE, SHAKY_REBUILT_LINE));
    await expect(panelBody(page, "shaky").locator("[data-fixture]")).toHaveText(
      SHAKY_REBUILT_LINE,
      { timeout: 30_000 },
    );
  });
}

/** A panel the GM builds while a window on another computer is open, reading settings. */
const LOOK_PANEL = "look-glance";
/** The lines LOOK_PANEL_CODE draws before and after the joined window changes its own look. */
const LOOK_AT_START = "dark theme, music off, notifications off";
const LOOK_CHANGED = "light theme, music on, notifications off";
const LOOK_PANEL_CODE = `import type { PanelProps, PanelSettings } from "@heygm/contracts";
import { useEffect, useState } from "react";

type Read = PanelSettings<"theme" | "ambient-music" | "notifications">;

export default function Panel({ reads }: PanelProps) {
  const [now, setNow] = useState<Read | null>(null);
  useEffect(
    () =>
      reads.subscribe(
        "settings.current",
        { names: ["theme", "ambient-music", "notifications"] },
        setNow,
      ),
    [reads],
  );
  if (!now) return <p>Reading</p>;
  return (
    <p data-look>
      {\`\${now.theme.theme} theme, music \${now["ambient-music"].on ? "on" : "off"}, notifications \${now.notifications.enabled ? "on" : "off"}\`}
    </p>
  );
}
`;

/**
 * The person's choice on a review (docs/view.md, "The switch and
 * the layout"): a panel in a window on another computer reads that window's
 * own look, which a change there never sends to the GM, and reads
 * the GM's own settings, such as notifications, from it.
 */
async function readsItsOwnLook(home: Page, page: Page, workspace: string): Promise<void> {
  await test.step("a panel reading settings follows this window's look and the GM's notifications", async () => {
    await home.evaluate(() => window.heygm.settings.setNotifications(false));
    const homeLook = await home.evaluate(() => window.heygm.settings.getAppearance());
    const dir = join(workspace, LOOK_PANEL);
    mkdirSync(dir, { recursive: true });
    writeFileSync(
      join(dir, "manifest.json"),
      JSON.stringify({
        title: "Look",
        placement: { x: "right", y: "top" },
        size: "content",
        presence: { always: true },
        reads: ["settings.current"],
      }),
    );
    writeFileSync(join(dir, "panel.tsx"), LOOK_PANEL_CODE);
    const look = panelBody(page, LOOK_PANEL).locator("[data-look]");
    await expect(look).toHaveText(LOOK_AT_START, { timeout: 60_000 });
    await page.evaluate(async () => {
      const own = await window.heygm.settings.getAppearance();
      await window.heygm.settings.setAppearance({
        ...own,
        theme: "light",
        ambientMusic: true,
      });
    });
    await expect(look).toHaveText(LOOK_CHANGED);
    expect(await home.evaluate(() => window.heygm.settings.getAppearance())).toEqual(homeLook);
  });
}

/**
 * Promised result: the window opened beside HeyGM started by a
 * command, which has no GM of its own, shows the person's panels
 * from that GM. Completion: the panel's own line in its frame, an
 * action's answer and data, and the rebuilt line.
 */
test("the window opened beside a command draws the GM's panels, runs their actions there and follows a rebuild", async () => {
  test.setTimeout(180_000);
  const provider = await startMockProvider();
  try {
    const userDataDir = scratchDir("heygm-panels-beside-");
    seedMockModelCatalog(userDataDir, mockModelsJson(provider.port));
    const workspace = seedPanels(userDataDir);
    const ran = run(await runEnv(userDataDir));
    await ran.started();
    const opened = await launchApp({ userDataDir });
    try {
      await drawsTheGmsPanels(opened.page, workspace);
    } finally {
      await opened.close();
    }
    ran.child.kill("SIGTERM");
    expect(await ran.exited, ran.error()).toBe(0);
  } finally {
    await provider.close();
  }
});

/**
 * Promised result: a window on another computer, joined with a link, shows
 * the panels of the GM it controls, built there. Completion: the
 * same three results as the window beside a command, in the joined window,
 * whose own data folder holds no panel; then a panel reading settings shows
 * the joined window's own look and the GM's notifications.
 */
test("a window on another computer draws the panels of the GM it controls, runs their actions there and follows a rebuild", async () => {
  test.setTimeout(240_000);
  const homeDir = scratchDir("heygm-panels-view-home-");
  const workspace = seedPanels(homeDir);
  const provider = await startMockProvider();
  const pro: LaunchedApp = await launchApp({
    userDataDir: homeDir,
    reuseMockProvider: provider,
    env: { HEYGM_DEVICE_NAME: "MacBook Pro" },
  });
  let air: LaunchedApp | undefined;
  try {
    await expect(pro.page.locator('[data-side-panel="shaky"]')).toBeVisible({ timeout: 60_000 });
    const invite = await pro.page.evaluate(() => window.heygm.devices.invite({ kind: "mac" }));
    air = await launchApp({ env: { HEYGM_DEVICE_NAME: "MacBook Air" } });
    const { page } = air;
    await expect(page.locator('[data-first-run-gate="open"]')).toBeVisible();
    await chooseWhereGmLives(page, "running");
    await page.locator("[data-join-chip]").click();
    await page.getByLabel(`The link from your other ${COMPUTER.one}`).fill(invite.link);
    await page.getByRole("button", { name: "Continue" }).click();
    await page.getByRole("button", { name: "Control it from here" }).click();
    await expect(page.locator("[data-remote-control]").first()).toHaveAttribute(
      "data-remote-control",
      "in-reach",
      { timeout: 60_000 },
    );
    // The panels are the other computer's: this one's own folder holds none.
    expect(existsSync(join(appPathsFor(air.userDataDir).personalWorkspaceDir, "shaky"))).toBe(
      false,
    );
    await drawsTheGmsPanels(page, workspace);
    await readsItsOwnLook(pro.page, page, workspace);
  } finally {
    await air?.close();
    await pro.close();
    await provider.close();
  }
});
