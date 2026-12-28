import { type ChildProcess, spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { type Browser, chromium, expect, type Page, test } from "@playwright/test";
import { GIT_FOR_WINDOWS } from "../../src/core/windowsGit";
import * as m from "../../src/shared/i18n/messages.generated";
import { withoutRunnerSession } from "../helpers/runnerSession";
import { scratchDir } from "../helpers/scratchDirs";

/**
 * The first start on a fresh Windows PC, with nothing pretended
 * (docs/windows.md, "The first setup"): the packaged app finds no Git and no
 * Claude Code, and its own buttons download and run the makers' real
 * installers. It changes the PC it runs on, so it runs only where the job
 * says the PC is a throwaway one. Nobody signs in here: it stops at the
 * sign-in page Claude's own client opens.
 */
test.skip(process.env.HEYGM_THROWAWAY_PC !== "1", "it installs real programs on this PC");
test.describe.configure({ mode: "serial" });

const pictures = process.env.HEYGM_INSTALLED_EVIDENCE ?? "test-results/first-setup";
const client = join(process.env.USERPROFILE ?? "", ".local", "bin", "claude.exe");
// Git's installer picks the second folder where, as on GitHub's machine, everyone is an administrator.
const gits = [join(process.env.LOCALAPPDATA ?? "", "Programs"), process.env.ProgramFiles ?? ""].map(
  (folder) => join(folder, "Git", "cmd", "git.exe"),
);

type Started = { browser: Browser; close: () => Promise<void> };

async function start(name: string, env: Record<string, string> = {}): Promise<Started> {
  mkdirSync(pictures, { recursive: true });
  const executable = process.env.HEYGM_INSTALLED_APP ?? "";
  const log: string[] = [];
  const app: ChildProcess = spawn(
    executable,
    [`--user-data-dir=${scratchDir("heygm-first-setup-")}`, "--remote-debugging-port=0"],
    {
      env: { ...(withoutRunnerSession(process.env) as Record<string, string>), ...env },
      stdio: ["ignore", "pipe", "pipe"],
    },
  );
  const hear = (chunk: Buffer) => {
    log.push(String(chunk));
    writeFileSync(join(pictures, `${name}.log`), log.join(""));
  };
  app.stdout?.on("data", hear);
  app.stderr?.on("data", hear);
  let port = "";
  await expect
    .poll(
      () => {
        port = /DevTools listening on ws:\/\/[^:/\s]+:(\d+)\//.exec(log.join(""))?.[1] ?? "";
        return port;
      },
      { timeout: 60_000 },
    )
    .not.toBe("");
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  return {
    browser,
    close: async () => {
      await browser.close().catch(() => undefined);
      if (app.exitCode !== null) return;
      const exited = new Promise((done) => app.once("exit", done));
      app.kill();
      await exited;
    },
  };
}

/** The first window that shows `selector`: the Git window comes before the app's own. */
async function windowWith(browser: Browser, selector: string, timeout = 90_000): Promise<Page> {
  let found: Page | undefined;
  await expect
    .poll(
      async () => {
        for (const page of browser.contexts().flatMap((context) => context.pages()))
          if (
            await page
              .locator(selector)
              .first()
              .isVisible()
              .catch(() => false)
          )
            found = page;
        return found !== undefined;
      },
      { timeout },
    )
    .toBe(true);
  return found as Page;
}

const picture = (page: Page, name: string) =>
  page.screenshot({ path: join(pictures, `${name}.png`) }).catch(() => undefined);

/** Reads the bar until `ended` holds, keeping a picture whenever its words change. */
async function watchBar(page: Page, name: string, ended: () => Promise<boolean>) {
  const seen: { at: number; full: number; words: string }[] = [];
  const began = Date.now();
  while (!(await ended().catch(() => false))) {
    if (Date.now() - began > 6 * 60_000) throw new Error(`${name} did not end in six minutes`);
    const bar = await page
      .locator('[role="progressbar"]')
      .first()
      .evaluate(
        (node) => ({
          full: Number(node.getAttribute("aria-valuenow")),
          words: node.getAttribute("aria-valuetext") ?? "",
        }),
        undefined,
        { timeout: 500 },
      )
      .catch(() => undefined);
    const last = seen.at(-1);
    if (bar && (bar.full !== last?.full || bar.words !== last.words)) {
      seen.push({ at: Date.now() - began, ...bar });
      if (bar.words !== last?.words) await picture(page, `${name}-${seen.length}`);
    }
    await new Promise((done) => setTimeout(done, 250));
  }
  writeFileSync(join(pictures, `${name}.json`), JSON.stringify(seen, null, 2));
  return seen;
}

test("a fresh PC gets Git and Claude Code from HeyGM's own buttons", async () => {
  test.setTimeout(20 * 60_000);
  expect(existsSync(client), "the PC starts with no Claude Code").toBe(false);
  expect(gits.filter(existsSync), "the PC starts with no Git").toEqual([]);
  const { browser, close } = await start("first-start");
  try {
    const git = await windowWith(browser, 'button[value="install"]');
    await expect(git.locator("h1")).toHaveText(m.gitSetupTitle());
    await picture(git, "git-ask");
    await git.locator('button[value="install"]').click({ noWaitAfter: true });
    const gitBar = await watchBar(git, "git-bar", async () => {
      const title = await git.locator("h1").innerText({ timeout: 500 });
      expect(title).not.toBe(m.accountsSetupStopped());
      return title === m.gitSetupReady();
    }).finally(() => picture(git, "git-end"));
    expect(gitBar.length).toBeGreaterThan(2);
    expect(gits.filter(existsSync), `Git ${GIT_FOR_WINDOWS.version} is installed`).toHaveLength(1);

    const app = await windowWith(browser, '[data-gate-main="set-up"]');
    await picture(app, "welcome");
    await app.locator('[data-gate-main="set-up"]').click();
    const ended = app.locator('[data-client-setup="ready"], [data-client-setup="failed"]');
    const bar = await watchBar(app, "claude-bar", () => ended.isVisible());
    await picture(app, "claude-end");
    await expect(ended).toHaveAttribute("data-client-setup", "ready");
    expect(existsSync(client)).toBe(true);
    const fills = bar.map((step) => step.full);
    expect(fills, "the bar never goes back").toEqual([...fills].sort((a, b) => a - b));

    await app.locator('[data-gate-main="sign-in"]').click();
    await expect(app.locator("[data-first-run-gate]")).not.toHaveAttribute(
      "data-gate-step",
      "install-ready",
    );
    await app.waitForTimeout(15_000);
    await picture(app, "sign-in");
    writeFileSync(join(pictures, "sign-in.txt"), await app.locator("body").innerText());
  } finally {
    await close();
  }
});

test("the next start asks for nothing it already has", async () => {
  test.setTimeout(5 * 60_000);
  const { browser, close } = await start("second-start");
  try {
    const app = await windowWith(browser, '[data-gate-main="sign-in"]');
    await picture(app, "second-start");
  } finally {
    await close();
  }
});

test("a download that cannot start says so and offers another try", async () => {
  test.setTimeout(5 * 60_000);
  renameSync(client, `${client}.aside`);
  const nowhere = "http://127.0.0.1:9";
  const { browser, close } = await start("no-network", {
    HTTPS_PROXY: nowhere,
    https_proxy: nowhere,
  });
  try {
    const app = await windowWith(browser, '[data-gate-main="set-up"]');
    await app.locator('[data-gate-main="set-up"]').click();
    await expect(app.locator('[data-client-setup="failed"]')).toBeVisible({ timeout: 90_000 });
    await picture(app, "claude-no-network");
    await expect(app.locator('[data-gate-main="again"]')).toBeVisible();
  } finally {
    await close();
    renameSync(`${client}.aside`, client);
  }
  expect(readFileSync(client).length).toBeGreaterThan(0);
});
