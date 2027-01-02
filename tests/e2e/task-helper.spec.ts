import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { renderWake, replyWordsSpan, type TypedWake } from "../../src/core/orchestrator/wakes";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { reportSummary } from "../../src/shared/feed";
import { helperName } from "../../src/shared/helperNames";
import * as m from "../../src/shared/i18n/messages.generated";
import { HELPER_TAB_VIA } from "../../src/shared/provenance";
import { HELPER_WORDS } from "../../src/shared/studioTranscript";
import { INFO_TAB_LABEL } from "../../src/shared/taskBrowser";
import type { TaskDetail } from "../../src/shared/tasks";
import { scratchDir } from "../helpers/scratchDirs";
import { seedDelivery } from "../helpers/taskDelivery";
import { claudeQueued } from "./claudeSeat";
import { launchClaudeStudio } from "./claudeStudio";
import {
  callTo,
  helperView,
  RANDOM_HELPER,
  sentBy,
  sentWords,
  studioBlock,
  studioComposer,
  studioLineKinds,
  studioLines,
} from "./helperTab";
import { launchApp } from "./launch";
import { SPAWN_PROMPT_MARKER } from "./mockProvider";
import { encodePng } from "./pictureFixtures";
import { heroShot, regionShot } from "./pictures";
import { expandDock, openGroup, pressRow, recordCard, recordFrame, taskKey } from "./rails";
import { shownCard, stageAtRest } from "./stack";
import {
  CLAUDE_STEER_MARKER,
  CLAUDE_STUDIO_PROMPT_MARKER,
  MOCK_CLAUDE_CARD_TITLE,
  MOCK_CLAUDE_STEERED_REPORT,
} from "./studioScripts";
import { showTabByKeys, taskTabs } from "./taskBrowser";
import { setThemeViaSettings } from "./theme";
import { seedStudioTranscript } from "./transcriptFixtures";
import { focusOn, pressKey, runFromSearch, typeInto, untilFocused } from "./windowKeys";

/**
 * The task card's Helper tab (docs/task-card-tabs.md, "The Helper tab"):
 * the helper's own session read as a CLI agent's transcript, which the
 * person reaches from the card's tabs by keys, opens folds in, and types
 * into - his line a steer on the helper's own lane, ⌃C his interrupt.
 *
 * Pictures of the tab land in HEYGM_HELPER_EVIDENCE_DIR when it is set,
 * and the release note's hero pair when HEYGM_HELPER_HERO is.
 */

const evidence = process.env.HEYGM_HELPER_EVIDENCE_DIR;
const shoot = async (region: Parameters<typeof regionShot>[0], name: string) => {
  if (evidence) await regionShot(region, join(evidence, name));
};

const REPLAY = "helper-replay";
const UNDERWAY = "helper-underway";
const SESSION = "7c1f2a3b-0e00-4bcd-8e11-2a6f0c9d7b20";
const WORKTREE = "/work/theme-toggle";
const FILE = "src/settings/AppearanceTab.tsx";
const BRIEF =
  "Goal: add a Theme toggle to Settings, Look and sound, so a person can switch Light and Dark.";
const SAID = "I'll read the Settings code first, then add the toggle beside the other switches.";
const READ_OUTPUT = [
  "export function AppearanceTab() {",
  "  const prefs = usePreferences();",
  "  return <section>{prefs.layout}</section>;",
  "}",
].join("\n");
const TESTS_RAN = "Run the Settings tests";
const TYPED = "Keep the toggle reachable with Tab too";
const CARD = { id: "merge-toggle", title: "Merge the Theme toggle?" };
const CHANGE_TITLE = "feat(settings): a Theme toggle in Appearance";
const REPORT = {
  text: "Added a Theme toggle to Settings, Look and sound.\n\nThe Settings tests pass, and the toggle is reachable with Tab.",
  summary: "Added a Theme toggle; the tests pass.",
};

const typedLine = (words: string): TypedWake => ({ facts: { kind: "helper-tab-line", words } });

/**
 * Two tasks the app boots into with the same helper's session, kept as the
 * Claude client writes one: one closed after its merge, one still underway
 * and idle, whose prompt the hero picture shows.
 */
function seededReplay(): string {
  const userDataDir = scratchDir("heygm-helper-replay-");
  const db = openDatabase(userDataDir);
  const base = Date.now() - 60 * 60_000;
  let at = base;
  const tasks = new TaskService({ db, strict: true, now: () => at });
  for (const id of [REPLAY, UNDERWAY]) {
    at = base;
    seedTask(tasks, {
      id,
      title: "Add a Theme toggle to Settings",
      intent: { goal: "Light and Dark from Settings.", userWords: "add a theme toggle" },
      status: "idle",
      worktreeDir: WORKTREE,
      ...(id === UNDERWAY ? { shape: { kind: "implement" as const, area: "ui" as const } } : {}),
    });
    const typed = typedLine(TYPED);
    at = base + 6 * 60_000;
    const words = replyWordsSpan(typed);
    tasks.turns.recordSteer(id, {
      text: renderWake(typed),
      actor: "person",
      outcome: "mid-turn",
      via: HELPER_TAB_VIA,
      decision: null,
      cardId: null,
      inboxId: null,
      ...(words ? { words } : {}),
    });
    at = base + 9 * 60_000;
    seedDelivery(
      tasks,
      id,
      { prNumber: 42, prUrl: "https://github.com/example/settings/pull/42", ci: "green" },
      { kind: "pr_opened", text: "Opened pull request #42" },
    );
  }
  new CardStore(db).upsert({
    id: `card-${REPLAY}-${CARD.id}`,
    taskId: REPLAY,
    title: CARD.title,
    author: "helper",
    priority: 50,
    meta: "Add a Theme toggle to Settings",
    body: "<p>The toggle is in, and the checks passed.</p>",
    status: "ready",
    createdAt: at,
    actions: [{ id: "merge", label: "Merge" }],
  });
  new CardStore(db).resolve(`card-${REPLAY}-${CARD.id}`, "merge");
  at = base + 10 * 60_000;
  tasks.turns.recordReport(REPLAY, REPORT);
  at = base + 12 * 60_000;
  tasks.close(REPLAY, { status: "done", reason: "merged", actor: "host" });
  db.close();

  const iso = (minutes: number) => new Date(base + minutes * 60_000).toISOString();
  const lines: object[] = [];
  let n = 0;
  const line = (minutes: number, type: string, extra: object) =>
    lines.push({
      type,
      sessionId: SESSION,
      isSidechain: false,
      uuid: `u${n++}`,
      timestamp: iso(minutes),
      ...extra,
    });
  const assistant = (minutes: number, block: object) =>
    line(minutes, "assistant", { message: { id: `m${n}`, role: "assistant", content: [block] } });
  const call = (minutes: number, id: string, name: string, input: object) =>
    assistant(minutes, { type: "tool_use", id, name, input });
  const result = (minutes: number, id: string, content: unknown) =>
    line(minutes, "user", {
      message: { role: "user", content: [{ type: "tool_result", tool_use_id: id, content }] },
    });
  const picture = encodePng(64, 40, (x) => (x < 32 ? [60, 120, 230] : [230, 80, 60]));

  line(1, "user", { message: { role: "user", content: BRIEF } });
  assistant(1.2, { type: "text", text: SAID });
  call(1.5, "read", "Read", { file_path: `${WORKTREE}/${FILE}` });
  result(1.6, "read", READ_OUTPUT);
  call(2, "edit", "Edit", {
    file_path: `${WORKTREE}/${FILE}`,
    old_string: "    <LayoutRow />\n    <ThemeMenuHint />\n    <WashRow />",
    new_string:
      '    <LayoutRow />\n    <Row label="Theme">\n      <GroupedPills value={theme} onChange={setTheme} />\n    </Row>\n    <WashRow />',
  });
  result(2.1, "edit", `The file ${WORKTREE}/${FILE} has been updated.`);
  call(3, "bash", "Bash", { command: "pnpm test src/settings", description: TESTS_RAN });
  result(4, "bash", "Test Files  3 passed (3)\n     Tests  12 passed (12)");
  call(5, "plan", "mcp__heygm__note_progress", {
    text: "The toggle is in; the tests pass.",
    plan: [
      { label: "Read the Settings code", short: "Read", state: "done" },
      { label: "Add the toggle, tests green", short: "Toggle", state: "done" },
      { label: "Pictures and the pull request", short: "PR", state: "current" },
    ],
  });
  line(6.5, "attachment", {
    attachment: { type: "queued_command", prompt: renderWake(typedLine(TYPED)) },
  });
  assistant(7, { type: "text", text: "Adding the Tab stop as well, then photographing it." });
  call(8, "capture", "mcp__heygm__browser_capture", { name: "settings-dark" });
  result(8.1, "capture", [
    { type: "text", text: "Saved settings-dark.png" },
    {
      type: "image",
      source: { type: "base64", media_type: "image/png", data: picture.toString("base64") },
    },
  ]);
  call(9, "card", "mcp__heygm__emit_card", { id: CARD.id, title: CARD.title });
  call(9.2, "change", "mcp__heygm__open_change", { title: CHANGE_TITLE, body: "..." });
  call(10, "report", "mcp__heygm__report", REPORT);
  for (const id of [REPLAY, UNDERWAY]) {
    seedStudioTranscript(userDataDir, id, `${SESSION}.jsonl`, lines);
  }
  return userDataDir;
}

async function boardTask(page: Page, title: string): Promise<{ id: string; key: string }> {
  const key = await taskKey(page, title);
  const id = await page.evaluate(
    async (wanted) => (await window.heygm.tasks.board()).tasks.find((t) => t.key === wanted)?.id,
    key,
  );
  if (!id) throw new Error(`No task ${key} on the board.`);
  return { id, key };
}

const detailOf = (page: Page, id: string): Promise<TaskDetail> =>
  page.evaluate((taskId) => window.heygm.tasks.detail(taskId), id);

async function helperByKeys(page: Page, helper: string = RANDOM_HELPER): Promise<void> {
  const { strip, selected } = taskTabs(page);
  await expect(selected).toHaveText(INFO_TAB_LABEL);
  await expect(strip.locator('[data-task-tab="helper"]')).toHaveText(helper);
  await showTabByKeys(page, "helper");
}

test("a closed task's Helper tab replays its helper's session: calls, folds, a diff, a picture and its blocks", async () => {
  const launched = await launchApp({ userDataDir: seededReplay() });
  try {
    const { app, page } = launched;
    const detail = await detailOf(page, REPLAY);
    await expandDock(page, "now");
    await openGroup(page, "landed");
    await pressRow(page, detail.key);
    await expect(recordCard(page)).toHaveAttribute("data-task-record", REPLAY);
    await shoot(recordCard(page), "record-tabs-dark.png");

    await test.step("the record's tabs read Info and Helper, and the keys show the Helper tab in its place", async () => {
      // Returning to Info reuses its populated document, not just its chrome.
      const infoBody = await recordFrame(page).locator("body").elementHandle();
      const infoCard = await recordCard(page).elementHandle();
      if (!infoBody || !infoCard) throw new Error("Info has not drawn");
      await helperByKeys(page);
      const view = helperView(page, REPLAY);
      await expect(view).toHaveAttribute("data-studio-state", "closed");
      await expect(recordCard(page)).toHaveCount(0);
      expect(
        await infoCard.evaluate((node) => {
          const stage = node.closest("[data-stage-entry]");
          return {
            connected: node.isConnected,
            inert: stage?.hasAttribute("inert"),
            hidden: stage?.getAttribute("aria-hidden"),
          };
        }),
      ).toEqual({ connected: true, inert: true, hidden: "true" });
      const { selected } = taskTabs(page);
      await expect(selected).toHaveText(RANDOM_HELPER);
      await untilFocused(selected);
      // Let Info's outgoing motion fully retire before exercising the retained visit.
      await expect(page.locator('[data-stage-entry="parked"]')).toHaveCount(1);
      await runFromSearch(app, page, "cards.show-info");
      expect(
        await recordFrame(page)
          .locator("body")
          .evaluate((body, original) => body === original, infoBody),
      ).toBe(true);
      await expect(recordFrame(page).locator("[data-record-content]")).toBeVisible();
      await untilFocused(taskTabs(page).selected);
      await expect(
        recordCard(page).getByRole("button", { name: "Hide", exact: true }),
      ).toBeInViewport();
      await helperByKeys(page);
      await infoBody.dispose();
      await infoCard.dispose();
    });

    const view = helperView(page, REPLAY);
    await test.step("the transcript reads the session in order, with the app's own calls as blocks", async () => {
      await expect
        .poll(() => studioLineKinds(view))
        .toEqual([
          "brief",
          "said",
          "tool",
          "result",
          "tool",
          "result",
          "tool",
          "result",
          "plan",
          "sent",
          "said",
          "tool",
          "result",
          "card",
          "change",
          "report",
        ]);
      await expect(studioLines(view, "said").first()).toHaveText(SAID);
      await expect(callTo(view, "Read").call).toContainText(FILE);
      await expect(callTo(view, "Bash").call).toContainText(TESTS_RAN);
      // The person's own words, delivered: never the lead the helper was sent with them.
      await expect(sentWords(view, "person")).toHaveText(TYPED);
      await expect(sentBy(view, "person")).not.toHaveAttribute("data-studio-queued", "");
      await expect(studioBlock(view, "card")).toContainText(CARD.title);
      await expect(studioBlock(view, "change")).toContainText(CHANGE_TITLE);
      await expect(studioBlock(view, "change").locator("a")).toHaveText("#42");
      await expect(studioBlock(view, "report")).toContainText(REPORT.summary);
      await expect(view.locator("[data-studio-closed]")).toBeVisible();
      await expect(studioComposer(view)).toHaveCount(0);
      await shoot(view, "helper-closed-dark.png");
    });

    await test.step("a fold opens by keys to the whole result, an edit to its diff, and a picture shows inline", async () => {
      const read = callTo(view, "Read").result;
      await pressKey(read.locator("[data-studio-fold]"), "Enter");
      await expect(read.locator("[data-studio-output]")).toContainText(
        READ_OUTPUT.split("\n")[1] ?? "",
      );
      const edit = callTo(view, "Edit").result;
      await pressKey(edit.locator("[data-studio-fold]"), "Enter");
      const diff = edit.locator("[data-studio-diff]");
      await expect(diff.locator('[data-diff="removed"]')).toHaveCount(1);
      await expect(diff.locator('[data-diff="added"]')).toHaveCount(3);
      const shot = callTo(view, "browser_capture").result.locator("[data-studio-picture] img");
      await expect(shot).toBeVisible();
      expect(await shot.evaluate((img) => (img as HTMLImageElement).naturalWidth)).toBe(64);
      await shoot(view, "helper-folds-dark.png");
    });

    await test.step("the card block shows the card it put up, read-only", async () => {
      await pressKey(studioBlock(view, "card").getByRole("button"), "Enter");
      await expect(page.locator(`[data-past-card="card-${REPLAY}-${CARD.id}"]`)).toBeVisible();
      // Escape hides a past card only once it has come forward (docs/keyboard.md).
      await stageAtRest(page);
      await page.keyboard.press("Escape");
      await expect(view).toBeVisible();
    });

    await test.step("command search shows Info and the Helper tab again", async () => {
      // Each tab command waits for the card before it to come forward (docs/keyboard.md).
      await stageAtRest(page);
      await runFromSearch(app, page, "cards.show-info");
      await expect(recordCard(page)).toHaveAttribute("data-task-record", REPLAY);
      await stageAtRest(page);
      await runFromSearch(app, page, "cards.show-helper");
      await expect(view).toBeVisible();
      if (evidence) {
        await setThemeViaSettings(page, "light");
        await expandDock(page, "now");
        await openGroup(page, "landed");
        await pressRow(page, detail.key);
        await helperByKeys(page);
        await shoot(helperView(page, REPLAY), "helper-closed-light.png");
        await setThemeViaSettings(page, "dark");
      }
    });

    await test.step("a task still underway keeps the prompt under its transcript", async () => {
      const underway = await detailOf(page, UNDERWAY);
      await pressRow(page, underway.key);
      // Its work is on the game's UI, so the tab and the prompt say who does it.
      const helper = helperName("ui");
      await helperByKeys(page, helper);
      const open = helperView(page, UNDERWAY);
      await expect(open).toHaveAttribute("data-studio-state", "idle");
      await expect(open.locator("[data-studio-sends]")).toContainText(
        m.helperSendsToNamed({ helper }),
      );
      await expect(
        open.getByRole("textbox", { name: m.helperFieldNamed({ helper }) }),
      ).toHaveAttribute("placeholder", m.helperPlaceholderIdleNamed({ helper }));
      await expect(open.locator("[data-studio-closed]")).toHaveCount(0);
      const edit = callTo(open, "Edit");
      await pressKey(edit.result.locator("[data-studio-fold]"), "Enter");
      await expect(edit.result.locator("[data-studio-diff]")).toBeVisible();
      // The edit and its diff at the top of the transcript, the prompt under it, no ring.
      const lift = () =>
        edit.call.evaluate((node) => {
          (document.activeElement as HTMLElement | null)?.blur();
          node.scrollIntoView({ block: "start" });
        });
      await lift();
      await shoot(open, "helper-underway-dark.png");
      if (process.env.HEYGM_HELPER_HERO) {
        await heroShot(app, page, { region: open, name: "task-card-helper-tab", ready: lift });
      }
      // The job's history names the same helper.
      await showTabByKeys(page, "activity");
      await expect(
        recordFrame(page)
          .getByText(m.recordToldHelperNamed({ helper, words: TYPED }))
          .first(),
      ).toBeVisible();
      await shoot(recordCard(page), "record-activity-helper-dark.png");
    });
  } finally {
    await launched.close();
  }
});

const TYPING_TITLE = `count the rivets in the Helper tab ${CLAUDE_STUDIO_PROMPT_MARKER}`;

test("a line typed in the Helper tab steers a Claude helper mid-turn, queued until its session takes it", async () => {
  const launched = await launchClaudeStudio();
  try {
    const { page, mockProvider, homeDir } = launched;
    const input = page.getByRole("textbox", { name: "Task prompt" });
    await expect(input).toBeEnabled({ timeout: 30_000 });
    await input.click();
    await input.fill(`${SPAWN_PROMPT_MARKER} ${TYPING_TITLE}`);
    await input.press("Enter");
    await expect.poll(() => mockProvider?.heldRequests(), { timeout: 30_000 }).toBe(1);
    const task = await boardTask(page, TYPING_TITLE);

    await pressRow(page, task.key);
    await expect(recordCard(page)).toHaveAttribute("data-task-record", task.id);
    await helperByKeys(page);
    const view = helperView(page, task.id);
    await test.step("the tab shows the running turn: its card as a block, and the way to stop it", async () => {
      await expect(view).toHaveAttribute("data-studio-state", "working");
      await expect(studioBlock(view, "card")).toContainText(MOCK_CLAUDE_CARD_TITLE);
      // The transcript must not offer a dead Show card while the
      // host holds the emitted card off the stage until close-out.
      await expect
        .poll(() =>
          page.evaluate(
            async (id) =>
              (await window.heygm.cards.list()).find((card) => card.taskId === id)?.awaiting,
            task.id,
          ),
        )
        .toBe("close-out");
      await expect(
        studioBlock(view, "card").getByRole("button", { name: HELPER_WORDS.showCard }),
      ).toHaveCount(0);
      await expect(view.locator("[data-studio-stop]")).toBeVisible();
      await expect(view.locator("[data-studio-elapsed]")).toBeVisible();
      await shoot(view, "helper-working-dark.png");
    });

    await test.step("Enter sends the line as the person's steer, recorded with its origin, and it reads queued", async () => {
      const field = studioComposer(view);
      await focusOn(field);
      await typeInto(field, CLAUDE_STEER_MARKER);
      await page.keyboard.press("Enter");
      await expect(field).toHaveValue("");
      await expect
        .poll(async () =>
          (await detailOf(page, task.id)).events
            .filter((event) => event.kind === "steered" && event.data?.via === HELPER_TAB_VIA)
            .map((event) => {
              const span = event.data?.words as { from: number; to: number } | undefined;
              return span ? event.text.slice(span.from, span.to) : null;
            }),
        )
        .toEqual([CLAUDE_STEER_MARKER]);
      await expect(sentWords(view, "person")).toHaveText(CLAUDE_STEER_MARKER);
      await expect(sentBy(view, "person")).toHaveAttribute("data-studio-queued", "");
      await expect
        .poll(() => claudeQueued(homeDir, CLAUDE_STEER_MARKER), { timeout: 30_000 })
        .toBe(true);
      await shoot(view, "helper-queued-dark.png");
    });

    await test.step("its next step takes the line: delivered once, and its report answers it", async () => {
      mockProvider?.releaseHeldStudio();
      await expect(studioBlock(view, "report")).toContainText(
        reportSummary(MOCK_CLAUDE_STEERED_REPORT),
        { timeout: 30_000 },
      );
      await expect(sentBy(view, "person")).toHaveCount(1);
      await expect(sentBy(view, "person")).not.toHaveAttribute("data-studio-queued", "");
      // The request that carried it was the helper's own, mid-turn: GM was not in the loop.
      expect(
        (mockProvider?.requestBodies() ?? []).some(
          (body) => body.includes(CLAUDE_STEER_MARKER) && body.includes("_held"),
        ),
      ).toBe(true);
      const steered = (await detailOf(page, task.id)).activityLog.find(
        (row) => row.kind === "steered",
      );
      expect(steered?.text).toContain(CLAUDE_STEER_MARKER);
      await shoot(view, "helper-delivered-dark.png");
    });

    await test.step("after close-out, Show card opens the released card by keyboard", async () => {
      const show = studioBlock(view, "card").getByRole("button", {
        name: HELPER_WORDS.showCard,
      });
      await expect(show).toBeVisible();
      await pressKey(show, "Enter");
      await expect(shownCard(page, MOCK_CLAUDE_CARD_TITLE)).toBeVisible();
    });
  } finally {
    await launched.close();
  }
});

const STOP_TITLE = `count the hatches in the Helper tab ${CLAUDE_STUDIO_PROMPT_MARKER}`;

test("⌃C in the Helper tab stops the helper's turn and leaves it steerable, and Esc still hides the card", async () => {
  const launched = await launchClaudeStudio();
  try {
    const { page, mockProvider } = launched;
    const input = page.getByRole("textbox", { name: "Task prompt" });
    await expect(input).toBeEnabled({ timeout: 30_000 });
    await input.click();
    await input.fill(`${SPAWN_PROMPT_MARKER} ${STOP_TITLE}`);
    await input.press("Enter");
    await expect.poll(() => mockProvider?.heldRequests(), { timeout: 30_000 }).toBe(1);
    const task = await boardTask(page, STOP_TITLE);
    await pressRow(page, task.key);
    await helperByKeys(page);
    const view = helperView(page, task.id);
    await expect(view).toHaveAttribute("data-studio-state", "working");

    const field = studioComposer(view);
    await pressKey(field, "Control+c");
    await expect
      .poll(async () =>
        (await detailOf(page, task.id)).events
          .filter((event) => event.kind === "interrupted")
          .map((event) => [event.data?.via, event.data?.mode, event.data?.effect]),
      )
      .toContainEqual([HELPER_TAB_VIA, "interrupt", "aborted-turn"]);
    await expect.poll(() => mockProvider?.heldRequests()).toBe(0);
    await expect(view).not.toHaveAttribute("data-studio-state", "working");
    await expect(studioLines(view, "stopped")).toHaveCount(1);
    // Stopped, never closed: the task stays steerable.
    expect((await detailOf(page, task.id)).status).toBe("active");
    await expect(field).toBeVisible();
    await shoot(view, "helper-stopped-dark.png");

    await pressKey(field, "Escape");
    await expect(view).toHaveCount(0);
  } finally {
    await launched.close();
  }
});
