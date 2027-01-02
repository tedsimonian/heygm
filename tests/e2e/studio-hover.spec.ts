import { mkdirSync } from "node:fs";
import { expect, type Locator, type Page, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { STUDIO_HOVER } from "../../src/renderer/src/character/studio/hoverMeasures";
import { restState } from "../../src/renderer/src/character/studio/restWords";
import { type ChecksSpan, checksSpanOf, checksSpanWords } from "../../src/shared/checksSpan";
import * as m from "../../src/shared/i18n/messages.generated";
import { MODEL_WHY_WORDS } from "../../src/shared/modelChoice";
import { modelDisplayName } from "../../src/shared/modelDisplayName";
import { modelReasonLine } from "../../src/shared/modelReason";
import type { NowGroup } from "../../src/shared/nowPanel";
import { type Reasoning, reasoningNote, reasoningWord } from "../../src/shared/reasoning";
import type { PlanItem } from "../../src/shared/taskPlan";
import { type TaskStatusInput, taskStatusOf } from "../../src/shared/taskPresentation";
import { BOARD_RECENT_MS } from "../../src/shared/tasks";
import { CHECK_WORDS } from "../../src/shared/vocabulary";
import { launchApp } from "./launch";
import { expectClearOf, type Point, slidePointer } from "./layout";
import { SPAWN_PROMPT_MARKER } from "./mockProvider";
import { promptInput } from "./prompt";
import {
  closeAdvanced,
  expandDock,
  expectRecordBody,
  hideRecord,
  nowFrame,
  nowRow,
  openGroup,
  openRecordDetails,
  POINT_SUMMARY,
  recordCard,
  recordTab,
  restOnRow,
  rowAtRest,
  rowSummary,
  shownTaskFacts,
  slideOnStill,
  taskFact,
} from "./rails";
import {
  TASK_FILES_FIRST_TITLE,
  TASK_FILES_PICTURES,
  TASK_FILES_PROMPT_MARKER,
  TASK_FILES_SECOND_TITLE,
  taskFiles,
} from "./scenarios/taskFiles";
import { clickInBody, minimizeForLegacyView } from "./stack";
import {
  nextFrame,
  pointAtHelper,
  studioFormation,
  studioInspecting,
  studioModelName,
  studioModelNames,
  studioSummary,
} from "./studio";
import { type StudioRouting, studioRoster } from "./studioRoster";
import { boardTile, openBoardButton } from "./taskBoard";
import { setThemeViaSettings } from "./theme";
import { focusOn } from "./windowKeys";

/** The helper's summary and task record share the task's facts.
 * Pointer and keyboard journeys protect access; stage-clock easing and
 * placement arithmetic belong in their focused tests. */

/**
 * Every helper fixes a bug the finished basis task reproduced, served at
 * medium as asked.
 */
const ROUTING = {
  shape: { kind: "fix", basis: "hover-studio-basis", basis_verified: true },
  rule: "R6",
  asked: "medium",
  served: "medium",
} satisfies StudioRouting;

const CHANGE = { prNumber: 612, ci: "pending", startedAgo: 15 * 60_000 } as const;

/** The second helper's plan, sent with its note: two done, one current, one next. */
const PLAN: PlanItem[] = [
  { label: "Reproduce the failure locally", short: "Reproduce", state: "done" },
  { label: "Find the cause", short: "Find cause", state: "done" },
  { label: "Fix it and add a regression test", short: "Fix + test", state: "current" },
  { label: "Open the pull request and get the checks green", short: "Pull request", state: "next" },
];

const roster = (count: number) =>
  studioRoster(count, {
    idPrefix: "hover-studio",
    title: (index) => `Hover example ${index + 1}`,
    note: (index) => `Checked example ${index + 1}.`,
    routing: () => ROUTING,
    change: (index) => (index === 1 ? CHANGE : undefined),
    plan: (index) => (index === 1 ? PLAN : undefined),
  });

/**
 * The readout under a helper's model: the level the fixture's decision
 * served, the reasoning its dispatch recorded, and the footnote, which says
 * only why that reasoning is lower and is absent when it is not. Why the
 * model was chosen is the full record's alone (the person's
 * ruling: "don't show this in the hover preview of a task. only show in the
 * full task card").
 */
function readoutOf(reasoning: Reasoning | undefined): {
  tier: string;
  reasoning: string;
  reason: string | null;
} {
  if (!reasoning) throw new Error("The fixture recorded no reasoning for this helper");
  return {
    tier: ROUTING.served,
    reasoning: reasoningWord(reasoning),
    reason: reasoningNote(reasoning),
  };
}

/** How a job goes, in the pop-up's own plain words; every wait's wording is the task card's. */
function stateOf(task: TaskStatusInput): string {
  return restState(taskStatusOf(task).mark);
}

/**
 * The checks fact's words while they run, by the host's own start:
 * one for each whole minute from `least` after the start to the clock
 * reading `now`. The fact counts on the app's minute clock, which ticks once
 * a minute, never runs ahead of the real one and never counts back
 * (`useMinute`), so a reading falls in a range of minutes, never on one.
 */
function runningWords(span: ChecksSpan, least: number, now: number): string[] {
  const words: string[] = [];
  const last = Math.floor((now - span.startedAt) / 60_000);
  for (let minute = Math.floor(least / 60_000); minute <= last; minute++)
    words.push(checksSpanWords(CHECK_WORDS.pending, span, span.startedAt + minute * 60_000));
  return words;
}

function summaryFacts(page: Page) {
  return studioSummary(page).evaluate((panel) => {
    const fact = (name: string) => panel.querySelector(`[data-task-fact="${name}"]`);
    const state = fact("status");
    return {
      id: panel.getAttribute("data-studio-summary"),
      state: state?.textContent ?? null,
      stateCut: state ? state.scrollWidth > state.clientWidth : true,
      title: fact("task")?.textContent ?? null,
      note: fact("now")?.textContent ?? null,
      // A block for each step, each one's state in its order.
      blocks: [...panel.querySelectorAll('[data-task-fact="plan"] [data-plan-item]')].map((block) =>
        block.getAttribute("data-plan-item"),
      ),
      // Every fact it shows, by identity.
      facts: [...panel.querySelectorAll("[data-task-fact]")].map((el) =>
        el.getAttribute("data-task-fact"),
      ),
    };
  });
}

test("pointing at a helper opens its summary, Escape closes it and clicking opens its record", async () => {
  const fixture = await roster(3);
  const app = await launchApp({ ...fixture, withMockProvider: true });
  try {
    const { page } = app;
    mkdirSync(test.info().outputPath("studio-hover"), { recursive: true });
    await expect(studioModelNames(page)).toHaveCount(3);
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const task = board.tasks.find((row) => row.id === "hover-studio-1");
    if (!task) throw new Error("The seeded task is missing");
    const span = task.delivery && checksSpanOf(task.delivery);
    if (!span) throw new Error("The seeded checks have no start");
    const { x, y } = await studioFormation(page);
    // Inside the zone but beyond every helper, and outside the zone on the bare stage.
    const inside = { x: x + 190, y };

    let pointer = { x: 0, y: 0 };
    const readout = readoutOf(fixture.openings[task.id]);
    await test.step("on a helper its summary opens", async () => {
      pointer = await pointAtHelper(page, task.id);

      await expect(studioSummary(page)).toBeVisible();
      // The note fills in when the record answers.
      await expect(taskFact(studioSummary(page), "now")).toHaveText("Checked example 2.");
      await expect(taskFact(studioSummary(page), "why")).toHaveCount(0);
      const summary = await summaryFacts(page);
      // "A. Picture first": how it goes, the title, one line and a block for
      // each step. Its AI, number, change, checks and project are the job's page's.
      expect(summary).toEqual({
        id: task.id,
        title: "Hover example 2",
        state: stateOf(task),
        stateCut: false,
        note: "Checked example 2.",
        blocks: ["done", "done", "current", "next"],
        facts: ["status", "task", "now", "plan"],
      });
      for (const detail of [task.key, "#612", modelDisplayName(fixture.models[1])])
        await expect(studioSummary(page)).not.toContainText(detail);
      await expect(page.locator(`[data-studio-target="${task.id}"]`)).toBeVisible();
      await page.screenshot({ path: test.info().outputPath("studio-hover/paused-summary.png") });
    });

    await test.step("Esc closes the summary and lets the stage go until the pointer leaves that helper", async () => {
      await page.keyboard.press("Escape");
      await expect(studioSummary(page)).toHaveCount(0);

      expect(await studioInspecting(page)).toBeNull();
      // Still on it: a small move does not reopen what Esc closed.
      await page.mouse.move(pointer.x + 2, pointer.y);
      await nextFrame(page);
      expect(await studioInspecting(page)).toBeNull();
    });

    await test.step("a click on the helper opens its task record, and nothing opens under it", async () => {
      await page.mouse.move(inside.x, inside.y);
      await nextFrame(page);
      await pointAtHelper(page, task.id);
      await expect(studioSummary(page)).toBeVisible();
      await page.mouse.down();
      await page.mouse.up();
      await expect(recordCard(page)).toHaveAttribute("data-task-record", task.id);
      await expect(studioSummary(page)).toHaveCount(0);
      // The record has what the pop-up leaves out, with Why this model. The
      // fixture's routing row saved no comparison, so it draws the steps and
      // no other models. The checks' running time counts on, so it is read below.
      // Its newest word stands on the job's page and the rest in Advanced information.
      const facts = await openRecordDetails(page);
      const recordFacts = async () => [
        ...(await shownTaskFacts(recordCard(page))),
        ...(await shownTaskFacts(facts)),
      ];
      const detail = await page.evaluate((id) => window.heygm.tasks.detail(id), task.id);
      const reason = detail.modelReason ? modelReasonLine(detail.modelReason) : null;
      if (!reason) throw new Error("The fixture's routing decision has no wording");
      // The reasoning and its footnote the preview leaves out show here.
      await expect
        .poll(async () =>
          Object.fromEntries(
            (await recordFacts())
              .filter(([id]) => !["checks", "status", "task"].includes(id))
              // The job's page says the word without its age, which its step's story keeps.
              .map(([id, text]) => [id, id === "now" ? text.replace(/ @$/, "") : text]),
          ),
        )
        .toEqual({
          now: "Checked example 2.",
          model: modelDisplayName(fixture.models[1]),
          intelligence: expect.any(String),
          change: "#612",
          reasoning: readout.reasoning,
          ...(readout.reason ? { reason: readout.reason } : {}),
          // The record draws the steps that chose the model, its
          // reason kept as the drawing's accessible name.
          why: expect.stringMatching(
            new RegExp(
              `^${MODEL_WHY_WORDS.summary}${m.modelWhyStepKind()}.*${m.modelWhyStepModel()}.*${MODEL_WHY_WORDS.notRecorded}$`,
            ),
          ),
        });
      await expect(taskFact(facts, "intelligence")).toHaveAttribute("data-slot", readout.tier);
      await expect(taskFact(facts, "why").locator("[data-task-why-steps]")).toHaveAttribute(
        "aria-label",
        `${reason}.`,
      );
      // Its checks by the host's own start: at least the seeded quarter hour,
      // and no longer than the clock says.
      const { checks } = Object.fromEntries(await recordFacts());
      expect(runningWords(span, CHANGE.startedAgo, Date.now())).toContain(checks);
      for (const [at, item] of PLAN.entries())
        await expect(recordCard(page).locator("[data-quest-step]").nth(at)).toContainText(
          item.label,
        );
      // The record's Activity is a tab of its own.
      await expect(recordTab(page, "activity")).toBeVisible();
      await page.screenshot({ path: test.info().outputPath("studio-hover/record-facts.png") });

      // Under the record the studio are not there to point at.
      await page.mouse.move(inside.x, inside.y);
      await page.mouse.move(inside.x - 2, inside.y);
      await nextFrame(page);
      expect(await studioInspecting(page)).toBeNull();

      await hideRecord(page).click();
      await expect(studioModelNames(page)).toHaveCount(3);
    });
  } finally {
    await app.close();
  }
});

/** A task that waits for the person's Start, seeded beside the studio. */
function seedBacklog(userDataDir: string, id: string, title: string): void {
  const db = openDatabase(userDataDir);
  try {
    seedTask(new TaskService({ db, strict: true }), {
      id,
      title,
      status: "queued",
      startPolicy: "on-request",
    });
  } finally {
    db.close();
  }
}

const DAY = 24 * 60 * 60 * 1000;

/** Done eight days ago: the board no longer lists it, and the filter finds it in earlier work. */
function seedEarlier(userDataDir: string, id: string, title: string): void {
  const db = openDatabase(userDataDir);
  try {
    const tasks = new TaskService({ db, strict: true, now: () => Date.now() - 8 * DAY });
    tasks.create({ id, title, prompt: "p", repoId: null });
    tasks.close(id, { status: "done", reason: "settled", actor: "host" });
  } finally {
    db.close();
  }
}

test("resting on a backlog, an idle or a done Tasks row opens the same summary beside the row", async () => {
  const fixture = await roster(2);
  seedBacklog(fixture.userDataDir, "hover-backlog", "Backlog example");
  seedEarlier(fixture.userDataDir, "hover-earlier", "Reconcile walrus answers");
  const app = await launchApp({ ...fixture, withMockProvider: true });
  try {
    const { page } = app;
    mkdirSync(test.info().outputPath("row-hover"), { recursive: true });
    await expect(studioModelNames(page)).toHaveCount(2);
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const byId = (id: string) => {
      const task = board.tasks.find((row) => row.id === id);
      if (!task) throw new Error(`The seeded task ${id} is missing`);
      return task;
    };
    const idle = byId("hover-studio-1");
    const backlog = byId("hover-backlog");
    const done = byId("hover-studio-basis");
    await expandDock(page, "now");
    // The backlog and done are collapsed to their counts until opened.
    const collapsed: NowGroup[] = ["backlog", "landed"];
    for (const group of collapsed) await openGroup(page, group);
    for (const task of [idle, backlog, done]) await expect(nowRow(page, task.key)).toBeVisible();

    let onStage: [string, string][] = [];
    await test.step("the helper's own summary, read on the stage", async () => {
      await pointAtHelper(page, idle.id);
      await expect(studioSummary(page)).toBeVisible();
      await expect(taskFact(studioSummary(page), "now")).toHaveText("Checked example 2.");
      onStage = await shownTaskFacts(studioSummary(page));
      await page.mouse.move(4, 400);
      await expect(studioSummary(page)).toHaveCount(0);
    });

    await test.step("resting on the idle row opens that same summary beside it, and the stage is untouched", async () => {
      await restOnRow(page, idle.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, idle.id);
      const summary = rowSummary(page).locator("[data-studio-summary]");
      await expect(summary).toHaveAttribute("data-studio-summary", idle.id);
      await expect(taskFact(summary, "now")).toHaveText("Checked example 2.");
      await expect.poll(() => shownTaskFacts(summary)).toEqual(onStage);
      // Read once it has settled: the summary slides in from the row.
      await expectClearOf(
        page,
        rowSummary(page).locator("[data-studio-summary]"),
        nowRow(page, idle.key),
        page.locator("[data-prompt-dock]"),
      );
      expect(await studioInspecting(page)).toBeNull();
      await page.screenshot({ path: test.info().outputPath("row-hover/idle-row.png") });
    });

    await test.step("a backlog row and a done row each open theirs", async () => {
      for (const task of [backlog, done]) {
        await restOnRow(page, task.key);
        await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, task.id);
        const summary = rowSummary(page).locator("[data-studio-summary]");
        await expect(summary).toHaveAttribute("data-studio-summary", task.id);
        await expect(taskFact(summary, "status")).toHaveText(stateOf(task));
        await expect(taskFact(summary, "task")).toHaveText(task.title);
        // Read once it has settled: the summary moves over from the row before.
        await expectClearOf(
          page,
          rowSummary(page).locator("[data-studio-summary]"),
          nowRow(page, task.key),
          page.locator("[data-prompt-dock]"),
        );
        await page.screenshot({
          path: test
            .info()
            .outputPath(`row-hover/${task.id === backlog.id ? "backlog" : "done"}-row.png`),
        });
      }
    });

    await test.step("a row the filter finds in earlier work opens its summary too", async () => {
      expect(BOARD_RECENT_MS).toBeLessThan(8 * DAY);
      const earlier = await page.evaluate(() => window.heygm.tasks.detail("hover-earlier"));
      await page
        .locator('[data-side-panel="now"]')
        .getByRole("button", { name: "Search tasks" })
        .click();
      const query = nowFrame(page).locator("[data-now-query]");
      await query.fill("walrus");
      await expect(nowRow(page, earlier.key)).toHaveCount(1);
      await restOnRow(page, earlier.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, earlier.id);
      const summary = rowSummary(page).locator("[data-studio-summary]");
      await expect(summary).toHaveAttribute("data-studio-summary", earlier.id);
      await expect(taskFact(summary, "task")).toHaveText(earlier.title);
      await expectClearOf(
        page,
        rowSummary(page).locator("[data-studio-summary]"),
        nowRow(page, earlier.key),
        page.locator("[data-prompt-dock]"),
      );
      await page.screenshot({ path: test.info().outputPath("row-hover/earlier-row.png") });
      await query.fill("");
      await expect(nowRow(page, earlier.key)).toHaveCount(0);
    });

    await test.step("leaving the row closes it", async () => {
      // Rest on a row first: the list that just changed under the pointer
      // may have opened whichever row slid under it.
      await restOnRow(page, idle.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, idle.id);
      await page.mouse.move(4, 400);
      await expect(rowSummary(page)).toHaveCount(0);
    });

    await test.step("Esc closes it until the pointer leaves that row", async () => {
      await restOnRow(page, backlog.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, backlog.id);
      await page.keyboard.press("Escape");
      await expect(rowSummary(page)).toHaveCount(0);
      const box = await nowRow(page, backlog.key).boundingBox();
      if (!box) throw new Error("The backlog row is not on screen");
      await page.mouse.move(box.x + box.width / 2 + 3, box.y + box.height / 2);
      await nextFrame(page);
      await expect(rowSummary(page)).toHaveCount(0);
    });

    await test.step("a press closes it and still opens the task's record, where the row summary reads over it", async () => {
      await restOnRow(page, idle.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, idle.id);
      const row = nowRow(page, idle.key);
      await focusOn(row);
      // The row dismisses its summary on pointerdown, before its click opens the record.
      await row.dispatchEvent("pointerdown");
      await expect(rowSummary(page)).toHaveCount(0);
      await clickInBody(row);
      await expect(recordCard(page)).toHaveAttribute("data-task-record", idle.id);
      await expect(rowSummary(page)).toHaveCount(0);
      await closeAdvanced(page);
      await restOnRow(page, done.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, done.id);
      await expect(rowSummary(page).locator("[data-studio-summary]")).toBeInViewport();
      await page.screenshot({ path: test.info().outputPath("row-hover/over-record.png") });
      // Esc closes the summary over the record, not the record under it -
      // with the keyboard in the window itself, where Esc also hides a record.
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await page.keyboard.press("Escape");
      await expect(rowSummary(page)).toHaveCount(0);
      await expect(recordCard(page)).toHaveAttribute("data-task-record", idle.id);
      await page.mouse.move(4, 400);
      await expectRecordBody(page);
      await hideRecord(page).click();
    });
  } finally {
    await app.close();
  }
});

test("sliding into a Tasks row from either side opens its summary", async () => {
  const fixture = await roster(2);
  const app = await launchApp({ ...fixture, withMockProvider: true, gpuBenchmarking: true });
  try {
    const { page } = app;
    await expect(studioModelNames(page)).toHaveCount(2);
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const task = board.tasks.find((row) => row.id === "hover-studio-1");
    if (!task) throw new Error("The seeded task hover-studio-1 is missing");
    await expandDock(page, "now");
    await expect(nowRow(page, task.key)).toBeVisible();
    // Only the synthetic mouse from here on: Playwright's leaves the frame
    // believing the pointer is still on the last row it moved to.
    await rowAtRest(page, task.key);
    const [row, panel] = await Promise.all([
      nowRow(page, task.key).boundingBox(),
      page.locator('[data-side-panel="now"]').boundingBox(),
    ]);
    if (!row || !panel) throw new Error("The Tasks row is not on screen");
    const middle = { x: row.x + row.width / 2, y: row.y + row.height / 2 };
    const starts: [string, Point][] = [
      // From the stage, crossing the panel's edge into the row.
      ["left", { x: panel.x - 150, y: middle.y }],
      // From the panel's own edge beyond the row.
      ["right", { x: panel.x + panel.width - 4, y: middle.y }],
    ];
    for (const [side, start] of starts) {
      await test.step(`from the ${side}`, async () => {
        await slidePointer(page, start, start, 1);
        await expect(rowSummary(page)).toHaveCount(0);
        await slidePointer(page, start, middle, 12);
        await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, task.id);
        await page.screenshot({ path: test.info().outputPath(`row-slide/from-${side}.png`) });
      });
    }
  } finally {
    await app.close();
  }
});

/**
 * An earlier task ("hover a task anywhere, highlight it everywhere"): a helper on
 * the stage and its Tasks row light each other, by the pointer and by the
 * keyboard, with the stage neither slowed nor paused by a rest on the row.
 */
test("a helper and its Tasks row light each other, and the stage keeps its speed", async () => {
  const fixture = await roster(2);
  const app = await launchApp({ ...fixture, withMockProvider: true });
  try {
    const { page } = app;
    mkdirSync(test.info().outputPath("lit-task"), { recursive: true });
    await expect(studioModelNames(page)).toHaveCount(2);
    const board = await page.evaluate(() => window.heygm.tasks.board());
    const byId = (id: string) => {
      const task = board.tasks.find((row) => row.id === id);
      if (!task) throw new Error(`The seeded task ${id} is missing`);
      return task;
    };
    const first = byId("hover-studio-0");
    const second = byId("hover-studio-1");
    await expandDock(page, "now");
    const formation = page.locator("[data-studio-formation]");

    await test.step("pointing at a helper lights its row at once, and moving off clears it", async () => {
      await pointAtHelper(page, second.id);
      await expect(nowRow(page, second.key)).toHaveAttribute("data-now-lit", "");
      await expect(nowRow(page, first.key)).not.toHaveAttribute("data-now-lit", "");
      await page.mouse.move(4, 400);
      await expect(nowRow(page, second.key)).not.toHaveAttribute("data-now-lit", "");
    });

    await test.step("resting on a row puts brackets on its helper, with no summary and no slowing", async () => {
      await restOnRow(page, second.key);
      await expect(rowSummary(page)).toHaveAttribute(POINT_SUMMARY, second.id);
      await expect(formation).toHaveAttribute("data-studio-lit", second.id);
      await expect(page.locator(`[data-studio-lit-target="${second.id}"]`)).toBeVisible();
      // The stage's own summary and its pause are for the pointer on a helper.
      await expect(page.locator("[data-studio-target]")).toHaveCount(0);
      expect(await studioInspecting(page)).toBeNull();
      await page.screenshot({ path: test.info().outputPath("lit-task/row-to-helper.png") });
      await page.mouse.move(4, 400);
      await expect(formation).not.toHaveAttribute("data-studio-lit", /.+/);
      await expect(page.locator("[data-studio-lit-target]")).toHaveCount(0);
    });

    await test.step("the keyboard lights the same: a focused name lights its row, a focused row its helper", async () => {
      await focusOn(studioModelName(page, first.id));
      await expect(nowRow(page, first.key)).toHaveAttribute("data-now-lit", "");
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      await expect(nowRow(page, first.key)).not.toHaveAttribute("data-now-lit", "");
      await focusOn(nowRow(page, second.key));
      await expect(formation).toHaveAttribute("data-studio-lit", second.id);
      expect(await studioInspecting(page)).toBeNull();
    });
  } finally {
    await app.close();
  }
});

/**
 * An earlier task (studio-hover.spec.ts:514 in run 40092988228: a studio target stayed
 * where none was expected): the summary's beat comes due just as the
 * pointer leaves its helper, and nothing opens. The beat's timer is held
 * in the page and comes due in the very task that lets the helper go,
 * before any later task, so the order the failing run met by chance is the
 * order of every run. The data: two helpers. The completion signal: the
 * window has let the helper go and the held beat has had its turn.
 * Platform and shared resources: none beyond the hermetic launch.
 */
test("a pointer that leaves a helper as its summary's beat comes due opens no summary", async () => {
  const fixture = await roster(2);
  const app = await launchApp({ ...fixture, withMockProvider: true });
  try {
    const { page } = app;
    await expect(studioModelNames(page)).toHaveCount(2);
    await page.evaluate((beat) => {
      type Held = { run: () => void; cleared: boolean };
      const held = new Map<number, Held>();
      const state = { held: 0, armed: false, letGo: false };
      Object.assign(window, { heldBeats: state });
      const setTimer = window.setTimeout.bind(window);
      const clearTimer = window.clearTimeout.bind(window);
      let next = -1;
      window.setTimeout = ((handler: TimerHandler, delay?: number, ...args: unknown[]) => {
        if (delay !== beat || typeof handler !== "function")
          return setTimer(handler, delay, ...args);
        const id = next--;
        held.set(id, { run: () => handler(...args), cleared: false });
        state.held += 1;
        return id;
      }) as typeof window.setTimeout;
      window.clearTimeout = ((id?: number) => {
        const timer = id === undefined ? undefined : held.get(id);
        if (timer) timer.cleared = true;
        else clearTimer(id);
      }) as typeof window.clearTimeout;
      // The window lets the helper go: every beat still held comes due now.
      const formation = document.querySelector("[data-studio-formation]");
      if (!formation) throw new Error("The helpers formation is not drawn");
      new MutationObserver(() => {
        if (!state.armed || state.letGo || formation.hasAttribute("data-studio-inspecting")) return;
        state.letGo = true;
        for (const timer of held.values()) {
          if (timer.cleared) continue;
          timer.cleared = true;
          timer.run();
        }
      }).observe(formation, { attributes: true, attributeFilter: ["data-studio-inspecting"] });
    }, STUDIO_HOVER.dwellMs);
    type Beats = { held: number; armed: boolean; letGo: boolean };
    const read = () => page.evaluate(() => (window as unknown as { heldBeats: Beats }).heldBeats);

    await pointAtHelper(page);
    expect((await read()).held).toBeGreaterThan(0);
    await page.evaluate(() => {
      (window as unknown as { heldBeats: Beats }).heldBeats.armed = true;
    });
    await page.mouse.move(4, 400);
    await expect.poll(async () => (await read()).letGo).toBe(true);
    await nextFrame(page);
    expect(await studioInspecting(page)).toBeNull();
    await expect(page.locator("[data-studio-target]")).toHaveCount(0);
  } finally {
    await app.close();
  }
});

test("a job's pop-up leads with its newest picture at its helper, its row and its board tile, in both themes", async () => {
  const launched = await launchApp({
    scenarios: [taskFiles],
    withMockProvider: true,
    gpuBenchmarking: true,
  });
  try {
    const { page } = launched;
    mkdirSync(test.info().outputPath("job-rest"), { recursive: true });
    const shot = (name: string) =>
      page.screenshot({ path: test.info().outputPath(`job-rest/${name}.png`) });
    const input = promptInput(page);
    await input.fill(`${SPAWN_PROMPT_MARKER} ${TASK_FILES_PROMPT_MARKER}`);
    await input.press("Enter");
    // The helper makes its files and shows two cards; the newest picture is the second's.
    const titles = [TASK_FILES_FIRST_TITLE, TASK_FILES_SECOND_TITLE];
    await expect
      .poll(
        () =>
          page.evaluate(async () => (await window.heygm.cards.list()).map(({ title }) => title)),
        { timeout: 30_000 },
      )
      .toEqual(expect.arrayContaining(titles));
    for (const title of titles) await minimizeForLegacyView(page, title);
    const { tasks } = await page.evaluate(() => window.heygm.tasks.board());
    const task = tasks.find((row) => row.status === "active");
    if (!task) throw new Error("No helper started");
    const expectPicture = async (panel: Locator) => {
      await expect(panel).toHaveAttribute("data-studio-summary", task.id);
      await expect(taskFact(panel, "task")).toHaveText(task.title);
      const picture = panel.locator("[data-studio-summary-picture] img");
      // Drawn, not only named: the card's own kept copy of its newest picture.
      await expect
        .poll(() => picture.evaluate((img: HTMLImageElement) => img.naturalWidth))
        .toBe(TASK_FILES_PICTURES.second.width);
      const [picked, title] = [
        await picture.boundingBox(),
        await taskFact(panel, "task").boundingBox(),
      ];
      expect((picked?.y ?? 0) + (picked?.height ?? 0)).toBeLessThan(title?.y ?? 0);
    };
    // A routed pointer, as a real mouse is: it tells the row's frame when it leaves.
    const aside = { x: 40, y: 400 };
    for (const theme of ["dark", "light"] as const) {
      await setThemeViaSettings(page, theme);
      await expandDock(page, "now");
      const row = nowRow(page, task.key);
      await slideOnStill(page, row);
      await expectPicture(rowSummary(page).locator("[data-studio-summary]"));
      await shot(`row-${theme}`);
      const box = await row.boundingBox();
      if (!box) throw new Error("The row left");
      await slidePointer(page, box, aside, 8);
      await expect(rowSummary(page)).toHaveCount(0);
    }
    await pointAtHelper(page, task.id);
    await expectPicture(studioSummary(page));
    await shot("helper");
    await page.mouse.move(aside.x, aside.y);
    // Last, because the board stands over the studio.
    await openBoardButton(page).click();
    await focusOn(boardTile(page, task.key));
    await expectPicture(rowSummary(page).locator("[data-studio-summary]"));
    await shot("tile");
  } finally {
    await launched.close();
  }
});
