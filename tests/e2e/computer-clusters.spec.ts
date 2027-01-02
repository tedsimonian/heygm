import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import { SettingsStore } from "../../src/core/storage/settingsStore";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { seedProject } from "../../src/core/workspace/seedProject";
import { COMPUTERS_PER_PAGE } from "../../src/renderer/src/character/studio/roster";
import type { DeviceGrant } from "../../src/shared/devices";
import { connectClient } from "../helpers/connectionClient";
import { scratchDir } from "../helpers/scratchDirs";
import { clusterFixture } from "./clusterFixture";
import { launchApp } from "./launch";
import { expectClearOf, intersects, type Rect, resizeWindow, within } from "./layout";
import { promptInput } from "./prompt";
import { expandDock, expectRecordBody, hideRecord, recordCard } from "./rails";
import { settingRow } from "./settings";
import { openSettingsPlace } from "./settingsPlaces";
import { studioSummary } from "./studio";
import { focusOn, pressKey, runFromSearch } from "./windowKeys";

function studioTargets(page: import("@playwright/test").Page) {
  return page
    .locator("[data-studio-model-name]")
    .filter({ visible: true })
    .evaluateAll((nodes) =>
      nodes.map((node) => {
        const { x, y, width, height } = node.getBoundingClientRect();
        return {
          computer: node.getAttribute("data-studio-computer") ?? "home",
          box: { x, y, width, height },
        };
      }),
    );
}

/**
 * Everyone the list of a computer, or of the tray, names: opened and walked
 * from the keyboard, as someone without a pointer does.
 */
async function listed(page: Page, place: string): Promise<string[]> {
  const list = page.locator("[data-studio-closer]");
  await pressKey(page.locator(`[data-studio-place="${place}"]`), "Enter");
  await expect(list).toHaveAttribute("data-studio-closer", place);
  const every = list.getByRole("button", { name: /^Show all/ });
  if (await every.count()) await pressKey(every, "Enter");
  const ids = await list
    .locator("[data-studio-closer-helper]")
    .evaluateAll((rows) => rows.map((row) => row.getAttribute("data-studio-closer-helper") ?? ""));
  await page.keyboard.press("Escape");
  await expect(list).toHaveCount(0);
  return ids;
}

function union(boxes: Rect[]): Rect {
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return {
    x,
    y,
    width: Math.max(...boxes.map((b) => b.x + b.width)) - x,
    height: Math.max(...boxes.map((b) => b.y + b.height)) - y,
  };
}

test("actual task placement groups work computers, and keyboard inspection opens the same records behind the stage", async () => {
  const peers: DeviceGrant[] = [];
  const userDataDir = clusterFixture([4, 6, 2], peers);
  // With studio labels off each helper's target is a box on its glyph, which
  // this test reads as where the helper sits; a label stands above its
  // glyph and is as wide as its words (docs/studio-stage.md, "Studio labels").
  const db = openDatabase(userDataDir);
  const settings = new SettingsStore(db);
  settings.setAppearance({ ...settings.getAppearance(), studioLabels: "off" });
  db.close();
  const app = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const { page } = app;
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const devices = await page.evaluate(() => window.heygm.devices.list());
    expect(board.tasks.filter((task) => task.status === "active")).toHaveLength(12);
    // The GM's own board is this computer's and carries no name.
    await expect(page.locator("[data-computer-cluster]")).toHaveCount(2);
    // Another computer's studio sit beyond the home formation, never inside it
    // or on a home helper.
    await expect
      .poll(async () => {
        const targets = await studioTargets(page);
        const home = targets.filter((t) => t.computer === "home");
        const remote = targets.filter((t) => t.computer !== "home");
        if (home.length === 0 || remote.length === 0) return ["not painted yet"];
        const formation = union(home.map((t) => t.box));
        return remote
          .filter((r) => intersects(r.box, formation) || home.some((h) => intersects(h.box, r.box)))
          .map((r) => `${r.computer} at ${Math.round(r.box.x)},${Math.round(r.box.y)}`);
      })
      .toEqual([]);
    for (const device of devices) {
      const cluster = page.locator(`[data-computer-cluster="${device.id}"]`);
      await expect(cluster).toBeVisible();
      await expect(cluster).toContainText(device.name);
      const tasks = board.tasks.filter((task) => task.executionDeviceId === device.id);
      expect(tasks.length).toBeGreaterThan(0);
      for (const task of tasks) {
        const target = page.locator(`[data-studio-model-name="${task.id}"]`);
        await expect(target).toHaveAttribute("data-studio-computer", device.id);
        await focusOn(target);
        await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", task.id);
        await pressKey(target, "Escape");
      }
    }
    const peer = peers[0];
    if (!peer) throw new Error("No reachable peer fixture");
    const connection = await connectClient({ ...peer, at: `127.0.0.1:${app.connectionPort}` });
    try {
      await expect(page.locator(`[data-computer-cluster="${peer.deviceId}"]`)).toHaveAttribute(
        "data-computer-reachable",
        "true",
      );
    } finally {
      await connection.close();
    }
    await expect(page.locator(`[data-computer-cluster="${peer.deviceId}"]`)).toHaveAttribute(
      "data-computer-reachable",
      "false",
    );
    const task = board.tasks.find((task) => task.executionDeviceId !== null);
    if (!task) throw new Error("Remote task fixture missing");
    const target = page.locator(`[data-studio-model-name="${task.id}"]`);
    await pressKey(target, "Enter");
    await expect(recordCard(page)).toHaveAttribute("data-task-record", task.id);
    await expectRecordBody(page);
    await expect(page.locator("[data-computer-cluster]").filter({ visible: true })).toHaveCount(0);
    await expect(studioSummary(page)).toHaveCount(0);
    await hideRecord(page).click();
    await expect(page.locator("[data-computer-cluster]").filter({ visible: true })).toHaveCount(2);
    await resizeWindow(app.app, page, { width: 960, height: 700 });
    await focusOn(target);
    await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", task.id);
    await expectClearOf(page, studioSummary(page), promptInput(page));
  } finally {
    await app.close();
  }
});

/** Thirteen computers with work: this one and twelve others, past one page. */
const ROSTER = [2, ...Array.from({ length: COMPUTERS_PER_PAGE + 1 }, () => 1)];

test("computer paging keeps every task reachable by keyboard without limiting the roster", async () => {
  const app = await launchApp({
    userDataDir: clusterFixture(ROSTER),
    withMockProvider: true,
  });
  // Each page shows this computer and the next others, up to the stage's own page size.
  const others = ROSTER.length - 1;
  const shownOn = (pageIndex: number) =>
    Math.min(COMPUTERS_PER_PAGE - 1, others - pageIndex * (COMPUTERS_PER_PAGE - 1));
  try {
    const { page } = app;
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const active = board.tasks.filter((task) => task.status === "active");
    const seen = new Set<string>();
    for (let pageIndex = 0; pageIndex < 2; pageIndex++) {
      const clusters = page.locator("[data-computer-cluster]");
      await expect(clusters).toHaveCount(shownOn(pageIndex));
      // This computer's own stand on its board, there to point at on every page.
      for (const task of active.filter((task) => task.executionDeviceId === null)) {
        const target = page.locator(`[data-studio-model-name="${task.id}"]`);
        await focusOn(target);
        await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", task.id);
        await pressKey(target, "Escape");
        seen.add(task.id);
      }
      // So many others are consoles, whose lists name their studio.
      const ids = await clusters.evaluateAll((nodes) =>
        nodes.map((node) => node.getAttribute("data-computer-cluster")),
      );
      for (const id of ids) {
        const own = active.filter((task) => task.executionDeviceId === id).map(({ id }) => id);
        expect(own.length).toBeGreaterThan(0);
        expect((await listed(page, `@${id}`)).sort()).toEqual(own.sort());
        for (const task of own) seen.add(task);
      }
      if (pageIndex === 0) await runFromSearch(app.app, page, "computers.next");
    }
    expect(seen).toEqual(new Set(active.map((task) => task.id)));
    await runFromSearch(app.app, page, "computers.previous");
    await expect(page.locator("[data-computer-cluster]")).toHaveCount(shownOn(0));
  } finally {
    await app.close();
  }
});

test("a crowded last-known fleet retains all 64 inspectable studio at minimum width", async () => {
  const app = await launchApp({
    userDataDir: clusterFixture([24, 16, 12, 8, 4, 0]),
    withMockProvider: true,
  });
  try {
    const { page } = app;
    await resizeWindow(app.app, page, { width: 960, height: 700 });
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const active = board.tasks.filter((task) => task.status === "active");
    expect(active).toHaveLength(64);
    // Of this computer's own the table draws as many as it has room for, and a
    // number counts the others; the other computers keep theirs in their consoles.
    const counted = async () => {
      const piled = await page
        .locator('canvas[data-studio-layer="near"]')
        .getAttribute("data-piled");
      return Number(/(?:^| )tray:(\d+)/.exec(piled ?? "")?.[1] ?? 0);
    };
    await expect
      .poll(async () => (await studioTargets(page)).length + (await counted()))
      .toBe(active.filter((task) => task.executionDeviceId === null).length);
    // The whole scene shrinks to the narrow window: every helper stays inside it.
    const viewport = await page.evaluate(() => ({
      x: 0,
      y: 0,
      width: innerWidth,
      height: innerHeight,
    }));
    await expect
      .poll(async () =>
        (await studioTargets(page)).flatMap((t) =>
          within(t.box, viewport).map((edge) => `${t.computer}: ${edge}`),
        ),
      )
      .toEqual([]);
    // An approved plan: with the Tasks panel expanded the scene fits
    // the room its rail leaves, so no helper sits under the panel.
    await expandDock(page, "now");
    const rail = page.locator('[data-rail="right"]');
    await expect
      .poll(async () => {
        const panel = await rail.boundingBox();
        if (!panel || panel.width === 0) return ["the Tasks rail is not drawn yet"];
        return (await studioTargets(page))
          .filter((t) => intersects(t.box, panel))
          .map((t) => `${t.computer} at ${Math.round(t.box.x)},${Math.round(t.box.y)}`);
      })
      .toEqual([]);
    // Everyone has a row in the list of the place they are at.
    const places = [
      "tray",
      ...new Set(active.flatMap(({ executionDeviceId: id }) => (id === null ? [] : [`@${id}`]))),
    ];
    const seen: string[] = [];
    for (const place of places) seen.push(...(await listed(page, place)));
    expect(seen.sort()).toEqual(active.map((task) => task.id).sort());
  } finally {
    await app.close();
  }
});

/**
 * The arrows the near studio layer drew, as the stage names each one it paints
 * (`data-studio-arrows`, `kind:from>to`), sorted: which arrows the stage draws
 * between computers (in place of counting canvas pixel hues).
 */
async function drawnArrows(page: import("@playwright/test").Page): Promise<string[]> {
  const arrows = await page
    .locator('canvas[data-studio-layer="near"]')
    .getAttribute("data-studio-arrows");
  return (arrows ?? "").split(" ").filter(Boolean).sort();
}

// Person: "i do think drawing a wait between computers may be helpful",
// chosen as "Solid gray, like every other wait"; "for a reviewer relationship, it
// should use the orange color that we use as active", with "the same reach as waits".
test("a wait and a review between computers draw their arrows across the stage", async () => {
  const app = await launchApp({
    userDataDir: clusterFixture([2, 2], undefined, (tasks, ids) => {
      // This Mac's first task waits on both of the other computer's tasks.
      tasks.graph.link("sample-1-0", "sample-0-0", "blocks", "host");
      tasks.graph.link("sample-1-1", "sample-0-0", "blocks", "host");
      // The other computer reviews this Mac's second task.
      const worktreeDir = join(scratchDir("gm-cluster-review-"), "review");
      mkdirSync(worktreeDir, { recursive: true });
      seedTask(tasks, {
        id: "review",
        title: "Review the work on computer 0, task 1",
        parentId: "sample-0-1",
        shape: { kind: "review", kind_source: "host:review" },
        status: "idle",
        worktreeDir,
        deviceId: ids[1],
        sessionFile: "placed-review.jsonl",
      });
    }),
    withMockProvider: true,
  });
  try {
    const { page } = app;
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const byId = new Map(board.tasks.map((task) => [task.id, task]));
    expect(byId.get("sample-0-0")?.blockedBy.sort()).toEqual(
      [byId.get("sample-1-0")?.key, byId.get("sample-1-1")?.key].sort(),
    );
    expect(byId.get("review")?.reviewOf).toBe("sample-0-1");
    await expect(page.locator("[data-computer-cluster]")).toHaveCount(1);
    const other = byId.get("review")?.executionDeviceId;
    if (!other) throw new Error("The review fixture is not on the other computer");
    for (const id of ["sample-1-0", "sample-1-1", "review"])
      await expect(page.locator(`[data-studio-model-name="${id}"]`)).toHaveAttribute(
        "data-studio-computer",
        other,
      );
    await expect
      .poll(() => drawnArrows(page))
      .toEqual(
        [
          "wait:sample-0-0>sample-1-0",
          "wait:sample-0-0>sample-1-1",
          "review:review>sample-0-1",
        ].sort(),
      );
  } finally {
    await app.close();
  }
});

/**
 * Two projects' studio on two computers: this Mac and another, each running
 * one task of the website and one or two of the shop.
 */
function twoProjectFixture(peers?: DeviceGrant[]): string {
  let ids: (string | undefined)[] = [];
  const dir = clusterFixture([0, 0], peers, (_tasks, deviceIds) => {
    ids = deviceIds;
  });
  const db = openDatabase(dir);
  seedProject(db, { id: "repo-web", name: "website", path: join(dir, "website"), addedAt: 1 });
  seedProject(db, { id: "repo-shop", name: "shop", path: join(dir, "shop"), addedAt: 2 });
  const tasks = new TaskService({ db, strict: true });
  for (const [id, repoId, computer] of [
    ["web-home", "repo-web", 0],
    ["shop-home", "repo-shop", 0],
    ["web-studio", "repo-web", 1],
    ["shop-studio", "repo-shop", 1],
  ] as const) {
    const worktreeDir = join(dir, "studio", id);
    mkdirSync(worktreeDir, { recursive: true });
    seedTask(tasks, {
      id,
      title: `Work ${id}`,
      status: "idle",
      repoId,
      worktreeDir,
      deviceId: ids[computer],
      sessionFile: ids[computer] ? `placed-${id}.jsonl` : undefined,
      outcome: "Waiting for the user.",
    });
  }
  db.close();
  return dir;
}

/** How lit a helper is on the stage as painted: its name anchor's opacity. */
function studioLight(page: Page, taskId: string): Promise<number> {
  return page
    .locator(`[data-studio-model-anchor="${taskId}"]`)
    .evaluate((anchor) => Number((anchor as HTMLElement).style.opacity || "1"));
}

// The person's approved plan: while a helper's summary is open
// the stage lights its project on every computer with the project focus's
// light; letting the summary go puts the window's own light back.
test("a helper's open summary lights its project's studio on another computer", async () => {
  const app = await launchApp({ userDataDir: twoProjectFixture(), withMockProvider: true });
  try {
    const { page } = app;
    await expect(page.locator("[data-computer-cluster]")).toHaveCount(1);
    // The other computer is out of reach, which draws its studio fainter on
    // its own, so each helper is read against its light before the summary.
    const before = new Map<string, number>();
    for (const id of ["web-studio", "shop-studio", "shop-home"]) {
      await expect.poll(() => studioLight(page, id)).toBeGreaterThan(0.05);
      before.set(id, await studioLight(page, id));
    }
    const was = (id: string) => before.get(id) ?? 0;
    const target = page.locator('[data-studio-model-name="web-home"]');
    await focusOn(target);
    await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", "web-home");
    await expect
      .poll(() => studioLight(page, "shop-studio"))
      .toBeLessThan(was("shop-studio") * 0.4);
    await expect.poll(() => studioLight(page, "shop-home")).toBeLessThan(was("shop-home") * 0.4);
    expect(await studioLight(page, "web-studio")).toBeGreaterThan(was("web-studio") * 0.7);
    await pressKey(target, "Escape");
    await expect(studioSummary(page)).toHaveCount(0);
    await expect
      .poll(() => studioLight(page, "shop-studio"))
      .toBeGreaterThan(was("shop-studio") * 0.7);
  } finally {
    await app.close();
  }
});

// The person's approved plan: Group studio animation By project
// seats each project's studio together, whichever computer runs them, and
// command search sets it too; a project group's helper opens its record by
// keys, and a computer out of reach keeps its own frozen group. The
// person's approved plan: No grouping seats every helper in reach on the
// GM's one ring, chosen in Settings → Appearance with the arrow keys
// or from command search, as By computer is, while a computer out of reach
// keeps its own group.
test("grouping the studio animation by project or not at all, and back by computer", async () => {
  const peers: DeviceGrant[] = [];
  const app = await launchApp({ userDataDir: twoProjectFixture(peers), withMockProvider: true });
  try {
    const { page } = app;
    const peer = peers[0];
    if (!peer) throw new Error("The fixture paired no work computer");
    const connection = await connectClient({ ...peer, at: `127.0.0.1:${app.connectionPort}` });
    let connected = true;
    try {
      const studio = page.locator(`[data-computer-cluster="${peer.deviceId}"]`);
      await expect(studio).toHaveAttribute("data-computer-reachable", "true");
      const projectGroups = page.locator('[data-computer-cluster^="project:"]');
      await expect(projectGroups).toHaveCount(0);

      await runFromSearch(app.app, page, "studio-grouping.project");
      await expect
        .poll(async () => (await projectGroups.allTextContents()).sort())
        .toEqual(["shop", "website"]);
      await expect(studio).toHaveCount(0);
      // Each project has a board of its own, and its studio stand on it.
      const boardOf = async (selector: string) => {
        const at = await page.locator(selector).boundingBox();
        if (!at) throw new Error(`${selector} is not on the stage`);
        const boards = await projectGroups.evaluateAll((names) =>
          names.map((name) => {
            const box = name.closest("[data-studio-place]")?.getBoundingClientRect();
            return { name: name.textContent, ...box?.toJSON() } as Rect & { name: string };
          }),
        );
        return boards
          .filter(
            ({ x, y, width, height }) =>
              at.x > x && at.x < x + width && at.y > y && at.y < y + height,
          )
          .map(({ name }) => name)
          .join();
      };
      for (const [id, group] of [
        ["web-home", "website"],
        ["web-studio", "website"],
        ["shop-home", "shop"],
        ["shop-studio", "shop"],
      ] as const)
        await expect
          .poll(() => boardOf(`[data-studio-model-anchor="${id}"]`), { message: id })
          .toBe(group);

      const grouped = page.locator('[data-studio-model-name="web-studio"]');
      await expect(grouped).toHaveAttribute("data-studio-computer", /^project:/);
      await focusOn(grouped);
      await expect(studioSummary(page)).toHaveAttribute("data-studio-summary", "web-studio");
      await pressKey(grouped, "Enter");
      await expect(recordCard(page)).toHaveAttribute("data-task-record", "web-studio");
      await hideRecord(page).click();
      await expect(recordCard(page)).toHaveCount(0);

      // Each of the three commands from search sets its choice.
      await runFromSearch(app.app, page, "studio-grouping.none");
      await expect(page.locator("[data-computer-cluster]")).toHaveCount(0);
      await runFromSearch(app.app, page, "studio-grouping.computer");
      await expect(studio).toHaveAttribute("data-computer-reachable", "true");
      await expect(projectGroups).toHaveCount(0);
      await runFromSearch(app.app, page, "studio-grouping.project");
      await expect
        .poll(async () => (await projectGroups.allTextContents()).sort())
        .toEqual(["shop", "website"]);

      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await openSettingsPlace(page, "look");
      const row = settingRow(page, "studio-grouping");
      const choice = (name: string) => row.getByRole("radio", { name, exact: true });
      await expect(choice("By project")).toBeChecked();
      await pressKey(choice("By project"), "ArrowRight");
      await expect(choice("No grouping")).toBeChecked();
      await page.keyboard.press("Escape");
      await expect(row).toHaveCount(0);
      // One ring draws no clusters and every helper on it, none naming a computer. With
      // studio labels off, the stage draws no name buttons, so the table's own list says who is on it.
      await expect(page.locator("[data-computer-cluster]")).toHaveCount(0);
      await expect(page.locator("[data-studio-computer]")).toHaveCount(0);
      await expect
        .poll(async () => {
          const label =
            (await page.locator('[data-studio-layer="near"]').getAttribute("aria-label")) ?? "";
          return [...label.matchAll(/\d+/g)].reduce((sum, [n]) => sum + Number(n), 0);
        })
        .toBe(4);

      await connection.close();
      connected = false;
      await expect(studio).toHaveAttribute("data-computer-reachable", "false");
      for (const id of ["web-studio", "shop-studio"])
        await expect(page.locator(`[data-studio-model-name="${id}"]`)).toHaveAttribute(
          "data-studio-computer",
          peer.deviceId,
        );
      for (const id of ["web-home", "shop-home"])
        await expect(page.locator(`[data-studio-model-name="${id}"]`)).toHaveAttribute(
          "data-studio-computer",
          "home",
        );
      await expect(projectGroups).toHaveCount(0);

      await page.getByRole("button", { name: "Settings", exact: true }).click();
      await openSettingsPlace(page, "look");
      await expect(choice("No grouping")).toBeChecked();
      await pressKey(choice("No grouping"), "ArrowRight");
      await expect(choice("By computer")).toBeChecked();
      await page.keyboard.press("Escape");
      await expect(row).toHaveCount(0);
      await expect(projectGroups).toHaveCount(0);
      await expect(page.locator("[data-computer-cluster]")).toHaveCount(1);
      await expect(studio).toHaveAttribute("data-computer-reachable", "false");
    } finally {
      if (connected) await connection.close();
    }
  } finally {
    await app.close();
  }
});
