import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join } from "node:path";
import { expect, test } from "@playwright/test";
import type { TaskDetail } from "@shared/tasks";
import { type LaunchedApp, launchApp } from "./launch";
import { SPAWN_PROMPT_MARKER } from "./mockProvider";
import { promptInput } from "./prompt";
import {
  OWN_FILE_MARKER,
  OWN_FILE_REPORT,
  OWN_GAME_TITLE,
  ownFilePages,
  SERVED_PAGE_MARKER,
  SERVED_PAGE_REPORT,
} from "./scenarios/ownFilePages";
import { stopTaskBrowsers } from "./taskBrowser";

/**
 * Two helpers at work on one game each see their own copy
 * (docs/task-browser.md, "A page from the project"): the second is told an
 * address is on a port the first one's browser had open, and its own game
 * opens by its file with no server of its own.
 */

let launched: LaunchedApp;

test.beforeAll(async () => {
  launched = await launchApp({ withMockProvider: true, scenarios: [ownFilePages] });
});

test.afterAll(async () => {
  await launched.close();
});

test("a helper is told a page may be another helper's, and shows its own by its file", async () => {
  test.setTimeout(120_000);
  const evidence = process.env.HEYGM_TASK_EVIDENCE_DIR;
  const { page } = launched;
  const server = createServer((_request, response) => {
    response.writeHead(200, { "content-type": "text/html; charset=utf-8" });
    response.end("<title>Sun game</title><h1>Sun game</h1>");
  });
  await new Promise<void>((ready) => server.listen(0, "127.0.0.1", ready));
  const { port } = server.address() as AddressInfo;
  const ask = async (title: string, report: string): Promise<TaskDetail> => {
    const detail = async () =>
      page.evaluate(async (wanted) => {
        const row = (await window.heygm.tasks.board()).tasks.find((task) => task.title === wanted);
        return row ? window.heygm.tasks.detail(row.id) : null;
      }, title);
    await promptInput(page).fill(`${SPAWN_PROMPT_MARKER} ${title}`);
    await promptInput(page).press("Enter");
    await expect
      .poll(async () => (await detail())?.outcome ?? "", { timeout: 45_000 })
      .toContain(report);
    return (await detail()) as TaskDetail;
  };
  try {
    const first = await ask(`${SERVED_PAGE_MARKER}http://127.0.0.1:${port}/`, SERVED_PAGE_REPORT);
    expect(first.browser).toMatchObject({ state: "open", title: "Sun game" });

    const second = await ask(`${OWN_FILE_MARKER}http://localhost:${port}/`, OWN_FILE_REPORT);
    expect(second.outcome).toContain(`Another task's browser had port ${port}`);
    expect(second.browser).toMatchObject({ state: "open", title: OWN_GAME_TITLE });
    expect(second.outcome).toContain("after.png");
    const own = second.browser && "url" in second.browser ? second.browser.url : "";
    expect(new URL(own ?? "").port).not.toBe(String(port));
    if (evidence) await page.screenshot({ path: join(evidence, "own-file-page.png") });

    // The second helper's browser closes its own server and leaves the first's page alone.
    await stopTaskBrowsers(page);
    await expect(fetch(own ?? "")).rejects.toThrow();
    expect((await fetch(`http://127.0.0.1:${port}/`)).ok).toBe(true);
  } finally {
    await stopTaskBrowsers(page);
    server.close();
  }
});
