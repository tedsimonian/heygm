/**
 * Starts an installed Mac app, looks at its shown window and presses the
 * window's own buttons (scripts/check-mac-installer.sh, docs/mac-installer.md).
 * A journey's window stays hidden, so only this sees what macOS itself draws:
 * the frame, the corners and the menu bar.
 *
 * usage: check-mac-window.ts <executable> <pictures>
 */
import { execFileSync, spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { chromium, expect } from "@playwright/test";

const [executable, pictures] = process.argv.slice(2);
if (!executable || !pictures) throw new Error("usage: check-mac-window.ts <executable> <pictures>");

const profile = mkdtempSync(join(tmpdir(), "heygm-window-"));
const app = spawn(executable, [`--user-data-dir=${profile}`, "--remote-debugging-port=0"], {
  stdio: "inherit",
});
const picture = (name: string) =>
  execFileSync("/usr/sbin/screencapture", ["-x", join(pictures, `${name}.png`)]);

try {
  const portFile = join(profile, "DevToolsActivePort");
  await expect.poll(() => existsSync(portFile), { timeout: 60_000 }).toBe(true);
  const port = readFileSync(portFile, "utf8").split("\n")[0];
  const browser = await chromium.connectOverCDP(`http://127.0.0.1:${port}`);
  const context = browser.contexts()[0];
  if (!context) throw new Error("the app shows no page");
  await expect
    .poll(() => context.pages().some((page) => page.url().includes("renderer/index.html")), {
      timeout: 60_000,
    })
    .toBe(true);
  const page = context.pages().find((one) => one.url().includes("renderer/index.html"));
  if (!page) throw new Error("the app shows no window");
  const press = (name: string) => page.getByRole("button", { name, exact: true }).click();
  const size = () => page.evaluate(() => [innerWidth, innerHeight].join("x"));
  const seen = () => page.evaluate(() => document.visibilityState);

  await expect(page.getByRole("button", { name: "Close window" })).toBeVisible({ timeout: 60_000 });
  expect(await page.evaluate(() => document.documentElement.dataset.platform)).toBe("darwin");
  await expect.poll(seen).toBe("visible");
  await page.waitForTimeout(3000);
  picture("window");
  await page.screenshot({ path: join(pictures, "page.png") });

  const first = await size();
  await press("Maximize");
  await expect.poll(size).not.toBe(first);
  await page.waitForTimeout(1000);
  picture("maximized");
  await press("Restore");
  await expect.poll(size).toBe(first);

  await press("Minimize");
  await expect.poll(seen, { timeout: 20_000 }).toBe("hidden");
  // Opening the app again, as a click in the Dock does, brings the window back.
  execFileSync("/usr/bin/open", ["-a", executable.replace(/\/Contents\/MacOS\/.*/, "")]);
  await expect.poll(seen, { timeout: 20_000 }).toBe("visible");

  await press("Close window");
  await expect.poll(() => page.isClosed(), { timeout: 20_000 }).toBe(true);
  expect(app.exitCode).toBe(null);
  console.log("The window opens, grows, shrinks, hides, comes back and closes; the app keeps working.");
  await browser.close();
} catch (error) {
  picture("failed");
  throw error;
} finally {
  app.kill();
}
