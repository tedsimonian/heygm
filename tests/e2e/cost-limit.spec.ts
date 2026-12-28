import { expect, test } from "@playwright/test";
import { captainTurn, renderWake } from "../../src/core/orchestrator/wakes";
import { CostLimitStore } from "../../src/core/storage/costLimitStore";
import { openDatabase } from "../../src/core/storage/db";
import { SettingsStore } from "../../src/core/storage/settingsStore";
import { UsageStore } from "../../src/core/storage/usageStore";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import {
  COST_LIMIT_WORDS,
  costLimitDescription,
} from "../../src/renderer/src/settings/costLimitWords";
import { PROJECT_COST_WORDS } from "../../src/renderer/src/settings/projectCostWords";
import {
  COST_LIMIT_DEFAULT_USD,
  costHoldTitle,
  DEFAULT_COST_LIMIT,
  RECENT_COST_DAYS,
  taskCostWords,
} from "../../src/shared/costLimit";
import * as m from "../../src/shared/i18n/messages.generated";
import { DEFAULT_PAID_JOB_LIMIT } from "../../src/shared/paidJobs";
import { scratchDir } from "../helpers/scratchDirs";
import { waitForFirstmateIdle } from "./crew";
import { cardBody } from "./frames";
import { launchApp } from "./launch";
import { regionShot } from "./pictures";
import { seedHostedOrigins } from "./projectSeed";
import { projectLine, projectSettings } from "./projects";
import { promptInput } from "./prompt";
import { served } from "./providerRequest";
import { recordCard, taskKeyLinks, taskKeyPart } from "./rails";
import { readSavedData } from "./savedData";
import { BASIS_PROBE, basisPlacement } from "./scenarios/basisPlacement";
import { settingRow } from "./settings";
import { expectNoCard, shownCard } from "./stack";
import { SEEDED_USAGE_TASKS, seedUsageLedger } from "./usage";
import { focusOn, pressKey, pressWindowKey, typeInto } from "./windowKeys";

/**
 * The app's own cost limit in Settings → Intelligence (INF-3112's plan,
 * built by INF-3131; docs/usage.md, "The cost limit"): over a seeded
 * ledger whose dearest task spent $10.50, the row shows the $50 default and
 * that none of the recent tasks would have asked; the captain lowers it to
 * $8 by keys, the row then counts the two tasks that spent that much, and
 * the switch turns the asking off. Each answer is read back from the saved
 * settings.
 */
test("the captain sets the app's cost limit by keys and sees which recent tasks it would ask about", async () => {
  const userDataDir = scratchDir("heygm-cost-limit-");
  seedUsageLedger(userDataDir);
  const launched = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const { app, page } = launched;
    const saved = () =>
      readSavedData(userDataDir, (db) => new SettingsStore(db).getTaskCostLimit());
    const recent = (asked: number) => ({
      asked,
      tasks: SEEDED_USAGE_TASKS,
      days: RECENT_COST_DAYS,
    });
    await pressWindowKey(app, ",", ["meta"]);
    const intelligence = page.locator('[role="tab"][id$="-tab-subscriptions"]');
    await focusOn(intelligence);
    await pressKey(intelligence, "Enter");
    const row = settingRow(page, "cost-limit");
    const toggle = row.getByRole("switch", { name: COST_LIMIT_WORDS.switchLabel });
    const amount = row.getByRole("spinbutton", { name: COST_LIMIT_WORDS.amountLabel });
    await expect(toggle).toBeChecked();
    await expect(amount).toHaveValue(String(COST_LIMIT_DEFAULT_USD));
    await expect(row).toContainText(
      costLimitDescription({ limit: DEFAULT_COST_LIMIT, recent: recent(0) }),
    );

    await focusOn(amount);
    await pressKey(amount, "ControlOrMeta+a");
    await typeInto(amount, "8");
    await pressKey(amount, "Enter");
    await expect(row).toContainText(costLimitDescription({ limit: { usd: 8 }, recent: recent(2) }));
    expect(saved()).toEqual({ usd: 8 });

    await focusOn(toggle);
    await pressKey(toggle, "Space");
    await expect(toggle).not.toBeChecked();
    await expect(amount).toHaveCount(0);
    expect(saved()).toEqual({ none: true });
  } finally {
    await launched.close();
  }
});

/**
 * When a paid art, sound or voice job asks first (docs/game-assets.md, "Paid
 * jobs"; Ted's approved asset plan of 2026-12-26): the rows open at $1 and
 * every new 3D model, and by keys the person raises the amount, stops the
 * asking by amount, and stops the asking for models. Each answer is read
 * back from the saved settings; no paid service is reached.
 */
test("the person sets when a paid art or sound job asks, by keys", async () => {
  const userDataDir = scratchDir("heygm-paid-job-limit-");
  const launched = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const { app, page } = launched;
    const saved = () => readSavedData(userDataDir, (db) => new SettingsStore(db).getPaidJobLimit());
    await pressWindowKey(app, ",", ["meta"]);
    const intelligence = page.locator('[role="tab"][id$="-tab-subscriptions"]');
    await focusOn(intelligence);
    await pressKey(intelligence, "Enter");
    const row = settingRow(page, "paid-job-limit");
    const toggle = row.getByRole("switch", { name: m.settingsPaidJobLimitSwitchLabel() });
    const amount = row.getByRole("spinbutton", { name: m.settingsPaidJobLimitAmountLabel() });
    const models = settingRow(page, "paid-job-models").getByRole("switch");
    await expect(toggle).toBeChecked();
    await expect(models).toBeChecked();
    await expect(amount).toHaveValue(String(DEFAULT_PAID_JOB_LIMIT.usd));

    await focusOn(amount);
    await pressKey(amount, "ControlOrMeta+a");
    await typeInto(amount, "5");
    await pressKey(amount, "Enter");
    await expect.poll(saved).toEqual({ usd: 5, everyModel: true });
    await expect(row).toContainText(m.settingsPaidJobLimitDescription({ limit: "$5" }));

    await focusOn(models);
    await pressKey(models, "Space");
    await expect.poll(saved).toEqual({ usd: 5, everyModel: false });

    await focusOn(toggle);
    await pressKey(toggle, "Space");
    await expect(amount).toHaveCount(0);
    await expect.poll(saved).toEqual({ usd: null, everyModel: false });
    await expect(row).toContainText(m.settingsPaidJobLimitDescriptionOff());
  } finally {
    await launched.close();
  }
});

/**
 * INF-3112's approved second piece: a project's choice applies to its
 * task records, includes the work under each task, and persists by keys.
 * Uses the same reported-usage ledger as Usage, with its review under the
 * implementation it reviews; no provider, account or external service.
 */
test("the captain sets a project's cost limit by keys and reads family spend in its task record", async () => {
  const userDataDir = scratchDir("heygm-project-cost-");
  seedUsageLedger(userDataDir);
  const db = openDatabase(userDataDir);
  seedHostedOrigins(db, userDataDir);
  const tasks = new TaskService({ db });
  const parent = tasks.list().find((task) => task.title === "Build command search");
  const review = tasks.list().find((task) => task.title === "Review keyboard changes");
  if (!parent || !review) throw new Error("Usage fixture is missing its implementation or review");
  tasks.setParent(review.id, parent.id, "host");
  const spent = new CostLimitStore(db).familySpend(parent.id);
  db.close();
  const launched = await launchApp({ userDataDir, withMockProvider: true });
  try {
    const { app, page } = launched;
    const saved = () =>
      readSavedData(userDataDir, (db) => new CostLimitStore(db).limitOf("project", "repo-fm"));
    await pressWindowKey(app, ",", ["meta"]);
    const projects = page.locator('[role="tab"][id$="-tab-projects"]');
    await focusOn(projects);
    await pressKey(projects, "Enter");
    const expand = projectLine(page, "repo-fm").getByRole("button");
    await focusOn(expand);
    await pressKey(expand, "Enter");
    const project = projectSettings(page, "repo-fm");
    const control = project.locator("[data-project-cost-limit]");
    const follow = control.getByRole("radio", {
      name: PROJECT_COST_WORDS.choices[0].label,
      exact: true,
    });
    const own = control.getByRole("radio", {
      name: PROJECT_COST_WORDS.choices[1].label,
      exact: true,
    });
    const none = control.getByRole("radio", {
      name: PROJECT_COST_WORDS.choices[2].label,
      exact: true,
    });
    await expect(follow).toBeChecked();
    await focusOn(own);
    await pressKey(own, "Space");
    const amount = control.getByRole("spinbutton", { name: PROJECT_COST_WORDS.amount });
    await focusOn(amount);
    await pressKey(amount, "ControlOrMeta+a");
    await typeInto(amount, "75");
    await pressKey(amount, "Enter");
    await expect.poll(saved).toEqual({ usd: 75 });
    await focusOn(none);
    await pressKey(none, "Space");
    await expect.poll(saved).toEqual({ none: true });
    await focusOn(follow);
    await pressKey(follow, "Space");
    await expect.poll(saved).toBeNull();
    // A fresh read supplies the same persisted choice after the tab remounts.
    const usage = page.locator('[role="tab"][id$="-tab-usage"]');
    await focusOn(usage);
    await pressKey(usage, "Enter");
    // Each task's cost waits behind the tab's own fold.
    const numbers = page.getByText(m.settingsUsageAllNumbers(), { exact: true });
    await focusOn(numbers);
    await pressKey(numbers, "Enter");
    const taskKey = taskKeyPart(
      taskKeyLinks(page.locator(`[data-usage-task="${parent.key}"]`)),
      "number",
    );
    await focusOn(taskKey);
    await pressKey(taskKey, "Enter");
    const details = recordCard(page).locator("[data-record-details]");
    await focusOn(details);
    await pressKey(details, "Enter");
    const cost = recordCard(page).locator("[data-record-cost]");
    await expect(cost).toContainText(
      taskCostWords({ ...spent, limit: DEFAULT_COST_LIMIT, source: "app" }).amount,
    );
    // The compact strip preserves room for the record's frame. Its complete
    // family/source explanation remains readable from the keyboard (the
    // task-record-height and prepared-card regressions in the cost display).
    await focusOn(cost, { focusVisible: true });
    await expect(page.locator("[data-icon-label]")).toBeVisible();
    await expect(page.locator("[data-icon-label]")).toContainText(
      taskCostWords({ ...spent, limit: DEFAULT_COST_LIMIT, source: "app" }).detail,
    );
    await page.evaluate(() => window.heygm.settings.setCostLimit({ usd: 100 }));
    await expect(cost).toContainText(
      taskCostWords({ ...spent, limit: { usd: 100 }, source: "app" }).amount,
    );
  } finally {
    await launched.close();
  }
});

/**
 * A plan's round counts with its plan, found on Windows with a real plan: the
 * first mate files the round beside the approved plan, on its basis, so the
 * round used to begin a limit of its own. The plan alone spent past the
 * limit, the round is started for real, and its first response stops it on a
 * card naming the plan; Allow more by its key lets it finish.
 */
test("a round built from an approved plan stops at the limit they share, and goes on once allowed", async () => {
  const userDataDir = scratchDir("heygm-plan-round-cost-");
  const planTitle = "Plan the ferry game";
  const db = openDatabase(userDataDir);
  const tasks = new TaskService({ db });
  seedTask(tasks, { id: "plan", title: planTitle, status: "idle" });
  tasks.close("plan", { status: "done", reason: "answered", actor: "captain" });
  new UsageStore(db).record({
    taskId: "plan",
    usage: { input: 900_000, output: 40_000, cost: 50.5 },
    at: Date.now(),
  });
  const plan = tasks.get("plan")?.key;
  db.close();
  if (!plan) throw new Error("The seeded plan has a key");
  const launched = await launchApp({
    userDataDir,
    withMockProvider: true,
    scenarios: [basisPlacement],
  });
  try {
    const { page, mockProvider } = launched;
    if (!mockProvider) throw new Error("The round needs the stand-in provider");
    await waitForFirstmateIdle(page);
    const title = "Build round 1";
    const words = `${BASIS_PROBE}: build round 1 of the plan`;
    const turn = mockProvider.scriptFirstmateTurn(
      served({ kind: "user", origin: "captain", body: renderWake(captainTurn(words, false)) }),
      [
        {
          name: "spawn_crewmate",
          args: {
            title,
            goal: words,
            user_words: words,
            constraints: [{ kind: "read-only" }],
            shape: { kind: "fix", basis: plan, skipped_plan_because: "Its plan is approved" },
          },
        },
      ],
    );
    const input = promptInput(page);
    await typeInto(input, words);
    await pressKey(input, "Enter");
    await expect.poll(() => turn.outcome().state, { timeout: 30_000 }).toBe("closed");
    const asked = costHoldTitle(title, COST_LIMIT_DEFAULT_USD);
    const card = shownCard(page, asked);
    await expect(card).toBeVisible({ timeout: 45_000 });
    await regionShot(card, test.info().outputPath("round-held-with-its-plan.png"));
    await expect(cardBody(page, asked).locator("body")).toContainText(planTitle);
    const round = () =>
      page.evaluate(async (named) => {
        const { tasks } = await window.heygm.tasks.board();
        const found = tasks.find((task) => task.title === named);
        return found ? window.heygm.tasks.detail(found.id) : undefined;
      }, title);
    expect((await round())?.parentId ?? null).toBeNull();
    const allow = page.getByRole("button", { name: "Allow $50 more", exact: true });
    await pressKey(allow, "Enter");
    await expectNoCard(page, asked);
    expect(
      readSavedData(userDataDir, (db) => new CostLimitStore(db).limitOf("task", "plan")),
    ).toEqual({ usd: 100 });
    await expect
      .poll(async () => Boolean((await round())?.outcome), { timeout: 45_000 })
      .toBe(true);
  } finally {
    await launched.close();
  }
});
