import { execFileSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import * as m from "@shared/i18n/messages.generated";
import { plainProblem } from "@shared/plainProblem";
import { CLAUDE_PROVIDER_ID } from "@shared/providers";
import { STAGE_GREETING_TITLE } from "@shared/stageGreeting";
import { WELCOME_TITLE } from "@shared/welcome";
import { GATE_HOME_TITLE } from "../../src/renderer/src/app/firstRunGateWords";
import { scratchDir } from "../helpers/scratchDirs";
import { expectClaudeConnected } from "./claudeAccount";
import { claudeSeatRequests, NO_CLAUDE_LOGIN_USER, otherSeatRequests } from "./claudeSeat";
import { DICTATION_KEY, hintOnThisComputer, holdPastTheHold } from "./dictation";
import {
  chooseWhereGmLives,
  committedStageGreeting,
  EARLY_WORDS,
  firstGame,
  firstGameBox,
  justTalkFromStart,
  reloadTypingEarly,
} from "./firstLaunch";
import { type LaunchedApp, launchApp } from "./launch";
import { atRest, expectClearOf, minimumWindowSize, resizeWindow, within } from "./layout";
import { claudeAccountFolder, signedInClaudeHome, writeMockClaudeClient } from "./mockClaudeClient";
import { MOCK_KEY_PROVIDER_ID, mockProviderOverrideModelsJson } from "./mockModels";
import { ANSWER_PROMPT_MARKER, MOCK_ANSWER_TITLE, startMockProvider } from "./mockProvider";
import { movePanelTo } from "./panelLayout";
import { promptInput } from "./prompt";
import { seedQuotaFixture } from "./quotaFixtures";
import { cardReply, expectNoCard, showCard, shownCard } from "./stack";
import { pressKey } from "./windowKeys";

/**
 * The first launch (person decisions 2026-09-19; docs/first-launch.md).
 *
 * A fresh install has no model that can answer, so the stage carries the
 * gate - a caption under the character and the provider chip row, with the
 * input disabled and hold-to-talk ignored - and the Intelligence tab shows
 * nothing it has not measured. Connecting through the stage's own chip (a
 * key pasted into the provider's own prompt: the one sign-in that needs no
 * browser) closes the gate, the caption dissolves, the input reads the
 * first-run hint, and the host commits one approved Gm-owned note without inference. The person's first turn returns the standard hint, and a
 * relaunch keeps all of it.
 *
 * The models.json here defines no custom provider: the base runtime serves
 * nothing, and the key-signed account's runtime - reading the same
 * app-scoped file - sends every turn to the mock server.
 */
let launched: LaunchedApp;
// Made per launch, never at module load: Playwright's runner loads this file
// too, and a directory made there outlives every worker's cleanup.
const clients = () => ({
  HEYGM_CLAUDE_CLI: writeMockClaudeClient(scratchDir("heygm-claude-stub-")),
});

async function connectThroughGate(page: Page): Promise<void> {
  const gate = page.locator("[data-first-run-gate]");
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  await chooseWhereGmLives(page, "here");
  await gate.locator(`[data-connect-provider="${MOCK_KEY_PROVIDER_ID}"]`).click();
  await gate.locator("[data-connect-method]").getByRole("button", { name: "API key" }).click();
  const aside = gate.locator("[data-connect-aside]");
  await aside.locator("input[type='password']").fill("sk-first-launch");
  await aside.getByRole("button", { name: "Submit" }).click();
}

/** Every project but the app's own personal one. */
const gameProjects = async (page: Page) =>
  (await page.evaluate(() => window.heygm.repos.list())).filter(({ kind }) => kind !== "personal");

/** The Tasks panel on its rail, collapsed: the header the welcome's words point at. */
const collapsedTasks = (page: Page) =>
  page.locator('[data-rail="right"] > [data-side-panel="now"][data-side-panel-collapsed]');

test.beforeEach(async () => {
  const provider = await startMockProvider();
  launched = await launchApp({
    reuseMockProvider: provider,
    modelsJson: mockProviderOverrideModelsJson,
    env: clients(),
  });
});

test.afterEach(async () => {
  if (launched) {
    await launched.close();
    await launched.mockProvider?.close();
  }
});

test("first-launch cards stay reachable with collapsed, expanded or one-sided panels", async () => {
  const { app, page } = launched;
  const gate = page.locator("[data-first-run-gate]");
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  // The first screen's heading, and the one step Claude still needs here: this computer has its client.
  await expect(gate.locator("[data-gate-title]")).toHaveText(GATE_HOME_TITLE);
  await expect(gate.locator("[data-mac-choice]")).toHaveText(
    m.shellGateFoundClient({ client: "Claude Code" }),
  );
  await expect(gate.locator("[data-gate-main]")).toHaveText(
    m.accountsSignInTo({ provider: "Claude" }),
  );
  await connectThroughGate(page);
  await committedStageGreeting(page);
  await justTalkFromStart(page, `Where should I begin? ${ANSWER_PROMPT_MARKER}`);
  await expect(shownCard(page, MOCK_ANSWER_TITLE)).toBeVisible({ timeout: 30_000 });
  const layer = page.locator("[data-card-layer]");
  const readings: unknown[] = [];
  const reachable = async (state: string) => {
    await atRest(layer);
    await expectClearOf(
      page,
      layer.locator("[data-card-presentation]"),
      page.locator("[data-prompt-dock]"),
    );
    readings.push(
      await layer.evaluate((element) => ({
        window: window.innerWidth,
        card: element.getBoundingClientRect().toJSON(),
      })),
    );
    await page.screenshot({ path: test.info().outputPath(`${state}.png`) });
  };
  await expect(page.locator('[data-rail="left"] > [data-side-panel="activity"]')).toHaveAttribute(
    "data-side-panel-collapsed",
  );
  await expect(collapsedTasks(page)).toBeVisible();
  await reachable("fresh-collapsed-both");
  for (const size of [await minimumWindowSize(app), { width: 1280, height: 800 }]) {
    await resizeWindow(app, page, size);
    await reachable(`collapsed-${size.width}`);
  }
  await resizeWindow(app, page, { width: 1200, height: 800 });
  for (const x of ["left", "right"] as const) {
    await movePanelTo(
      page,
      "activity",
      { x, y: "bottom" },
      { collapsedPanels: { activity: false }, hiddenPanels: { activity: false } },
    );
    await expect(page.locator(`[data-rail="${x}"] > [data-side-panel="activity"]`)).toBeVisible();
    await reachable(`expanded-${x}`);
    await page.getByRole("button", { name: "Collapse Activity" }).click();
    await reachable(`collapsed-${x}`);
  }
  await page.evaluate(() =>
    window.heygm.settings.setLayout({
      newsAsCards: true,
      keepStudioOpen: true,
      collapsedPanels: {},
      hiddenPanels: { activity: true },
      placements: {},
    }),
  );
  await reachable("tasks-only-right");
  await page.evaluate(() =>
    window.heygm.settings.setLayout({
      newsAsCards: true,
      keepStudioOpen: true,
      collapsedPanels: {},
      hiddenPanels: { activity: true, now: true },
      placements: {},
    }),
  );
  await reachable("no-panels");
  await showCard(page, MOCK_ANSWER_TITLE);
  await cardReply(page).field.fill("Where should I begin?");
  await cardReply(page).field.press("Enter");
  await expect(layer.locator("[data-card-thread]")).toBeVisible({ timeout: 30_000 });
  for (const x of ["left", "right"] as const) {
    await movePanelTo(
      page,
      "activity",
      { x, y: "bottom" },
      { collapsedPanels: { activity: false }, hiddenPanels: { activity: false } },
    );
    for (const width of [1200, 1728]) {
      await resizeWindow(app, page, { width, height: width === 1728 ? 1000 : 800 });
      await reachable(`thread-${x}-${width}`);
    }
  }
  writeFileSync(
    test.info().outputPath("card-reachability.json"),
    JSON.stringify(readings, null, 2),
  );
});

// Source: user feedback that the first answer hid behind the welcome (part stage-greeting).
test("fresh key setup shows the stage greeting without inference, restores it, and clears it on the first turn", async () => {
  const { page, mockProvider } = launched;
  if (!mockProvider) throw new Error("no mock provider");
  mockProvider.failGm(true);
  const gate = page.locator("[data-first-run-gate]");
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  await expect(promptInput(page)).toBeDisabled();
  await page.keyboard.down(DICTATION_KEY);
  await holdPastTheHold(page);
  await expect(page.locator("[data-screen-label]")).toHaveAttribute(
    "data-screen-label",
    "Null state",
  );
  await page.keyboard.up(DICTATION_KEY);
  await chooseWhereGmLives(page, "here");
  await gate.locator(`[data-connect-provider="${MOCK_KEY_PROVIDER_ID}"]`).click();
  const choice = gate.locator("[data-connect-method]");
  await choice.getByRole("button", { name: "API key" }).click();
  const aside = gate.locator("[data-connect-aside]");
  await aside.locator("input[type='password']").fill("sk-first-launch");
  await page.screenshot({ path: test.info().outputPath("first-launch-api-key.png") });
  await aside.getByRole("button", { name: "Submit" }).click();
  const initial = await committedStageGreeting(page);
  await expectNoCard(page, WELCOME_TITLE);
  expect(mockProvider.requestBodies()).toEqual([]);

  const min = await minimumWindowSize(launched.app);
  await resizeWindow(launched.app, page, min);
  const start = firstGame(page);
  // The first game's box takes the message box's place: one box at a time.
  await expect(promptInput(page)).toHaveCount(0);
  await expect(firstGameBox(page)).toBeFocused();
  for (const theme of ["dark", "light"] as const) {
    await page.evaluate((theme) => window.heygm.settings.setAppearance({ theme }), theme);
    await expect(page.locator("[data-theme]").first()).toHaveAttribute("data-theme", theme);
    await expect(start.getByRole("heading", { level: 1 })).toHaveText(STAGE_GREETING_TITLE);
    const parts = [
      firstGameBox(page),
      start.locator('[data-game-way="idea"]'),
      start.locator('[data-game-way="existing"]'),
      start.locator("[data-game-ideas]"),
    ];
    const boxes = await Promise.all(parts.map((part) => part.boundingBox()));
    const viewport = await page.evaluate(() => ({
      width: window.innerWidth,
      height: window.innerHeight,
    }));
    for (const box of boxes) {
      if (!box) throw new Error("a part of the start is not drawn");
      expect(within(box, { x: 0, y: 0, ...viewport })).toEqual([]);
    }
    await page.screenshot({ path: test.info().outputPath(`stage-greeting-ready-${theme}.png`) });
  }
  await firstGameBox(page).fill("a draft stays here");
  await page.evaluate(() => window.heygm.app.firstRun());
  await expect(firstGameBox(page)).toHaveValue("a draft stays here");
  await expect(firstGameBox(page)).toBeFocused();

  const { userDataDir, homeDir } = launched;
  await launched.close();
  launched = await launchApp({
    userDataDir,
    homeDir,
    reuseMockProvider: mockProvider,
    modelsJson: mockProviderOverrideModelsJson,
    env: clients(),
  });
  const restored = await committedStageGreeting(launched.page);
  expect(restored.record).toEqual(initial.record);
  expect(mockProvider.requests()).toBe(0);

  // Enter asks before anything starts; "just talk" sends the words, which clears the greeting
  // and brings the first answer card up alone in front, with the greeting words in gm context.
  mockProvider.failGm(false);
  await justTalkFromStart(launched.page, `What can we make? ${ANSWER_PROMPT_MARKER}`);
  await expect(firstGame(launched.page)).toHaveCount(0);
  expect(await gameProjects(launched.page)).toEqual([]);
  await expect(
    launched.page.getByPlaceholder(hintOnThisComputer(m.shellPromptVoice)),
  ).toBeVisible();
  await expect.poll(() => mockProvider.requestBodies().length).toBeGreaterThan(0);
  // The sheet asks for a name for the words first; the GM's own turn holds the greeting.
  expect(mockProvider.requestBodies()[1]).toContain(STAGE_GREETING_TITLE);
  await expect(shownCard(launched.page, MOCK_ANSWER_TITLE)).toBeVisible({ timeout: 30_000 });
  const cards = await launched.page.evaluate(() => window.heygm.cards.list());
  expect(cards.map((c) => c.title)).toEqual([MOCK_ANSWER_TITLE]);
  const afterTurn = await launched.page.evaluate(() => window.heygm.app.firstRun());
  expect(afterTurn.firstTurnAt).not.toBeNull();
  await launched.close();
  launched = await launchApp({
    userDataDir,
    homeDir,
    reuseMockProvider: mockProvider,
    modelsJson: mockProviderOverrideModelsJson,
    env: clients(),
  });
  await expect(promptInput(launched.page)).toBeEnabled();
  await expect(firstGame(launched.page)).toHaveCount(0);
  expect(await launched.page.evaluate(() => window.heygm.app.firstRun())).toEqual(afterTurn);
});

test("the start works by keys: an idea to begin from, a game that exists already, and one on the web", async () => {
  const { app, page, mockProvider } = launched;
  if (!mockProvider) throw new Error("no mock provider");
  mockProvider.failGm(true);
  await connectThroughGate(page);
  await committedStageGreeting(page);
  await resizeWindow(app, page, await minimumWindowSize(app));

  const box = firstGameBox(page);
  const sheet = (kind: string) => page.locator(`[data-game-start-screen="${kind}"]`);
  // A sent idea asks an AI for one thing, a name to suggest, and nothing after that.
  const requests = mockProvider.requests() + 1;
  const projects = () => gameProjects(page);

  await test.step("an idea to begin from goes into the box, after the person's own words", async () => {
    await box.fill("my own words");
    await pressKey(firstGame(page).locator("[data-game-ideas]"), "Enter");
    const idea = sheet("ideas").locator("[data-game-idea]").first();
    await expect(idea).toBeFocused();
    const words = (await idea.textContent())?.trim() ?? "";
    await pressKey(idea, "Enter");
    await expect(box).toBeFocused();
    await expect(box).toHaveValue(`my own words\n${words}`);
  });

  await test.step("Escape closes the question a sent idea asks, and starts nothing", async () => {
    await box.press("Enter");
    await expect(page.locator('[data-game-sure="yes"]')).toBeFocused();
    await page.keyboard.press("Escape");
    await expect(box).toBeFocused();
    expect(await projects()).toEqual([]);
    await expect.poll(() => mockProvider.requests()).toBe(requests);
  });

  const standInPicker = (path: string | null) =>
    app.evaluate(({ dialog }, chosen) => {
      dialog.showOpenDialog = (async () =>
        chosen
          ? { canceled: false, filePaths: [chosen] }
          : { canceled: true, filePaths: [] }) as typeof dialog.showOpenDialog;
    }, path);

  await test.step("a game that exists: no folder chosen changes nothing, a chosen one is found first", async () => {
    await pressKey(firstGame(page).locator('[data-game-way="existing"]'), "Enter");
    const pick = sheet("existing").locator("[data-game-pick-folder]");
    await expect(pick).toBeFocused();
    await standInPicker(null);
    await pressKey(pick, "Enter");
    await expect(pick).toBeVisible();
    expect(await projects()).toEqual([]);

    const folder = scratchDir("heygm-greeting-folder-");
    await standInPicker(folder);
    await pressKey(pick, "Enter");
    await expect(sheet("found")).toContainText(basename(folder));
    await expect(sheet("found").locator("[data-game-open-existing]")).toBeVisible();
    expect(await projects()).toEqual([]);
    await page.screenshot({ path: test.info().outputPath("start-found.png") });
    await page.keyboard.press("Escape");
    await expect(box).toBeFocused();
  });

  await test.step("a game on the web: a wrong address says so, a right one is found and opens", async () => {
    await pressKey(firstGame(page).locator('[data-game-way="existing"]'), "Enter");
    await pressKey(sheet("existing").locator("[data-game-clone]"), "Enter");
    const address = sheet("web").locator('[data-game-text="web"]');
    const get = sheet("web").locator("[data-game-web-get]");
    await expect(address).toBeFocused();
    await expect(get).toBeDisabled();
    await page.screenshot({ path: test.info().outputPath("start-web.png") });

    const kept = join(scratchDir("heygm-greeting-web-"), "moth-post");
    await address.fill(`${kept}-not-there`);
    await address.press("Enter");
    await expect(sheet("web").getByText(m.gameWebFailed())).toBeVisible();
    await expect(address).toBeFocused();
    await expect(address).toHaveValue(`${kept}-not-there`);
    expect(await projects()).toEqual([]);
    await page.screenshot({ path: test.info().outputPath("start-web-failed.png") });

    // A repository on this disk stands in for one on the web.
    execFileSync("git", ["init", "-q", "-b", "main", kept]);
    const who = ["-c", "user.name=T", "-c", "user.email=t@example.com"];
    execFileSync("git", ["-C", kept, ...who, "commit", "-q", "--allow-empty", "-m", "start"]);
    await address.fill(kept);
    await pressKey(get, "Enter");
    await expect(sheet("found")).toContainText("moth-post");
    await expect(sheet("found").getByRole("radio", { checked: true })).toBeFocused();
    await page.screenshot({ path: test.info().outputPath("start-web-found.png") });
    expect(mockProvider.requests()).toBe(requests);
    await pressKey(sheet("found").locator("[data-game-open-existing]"), "Enter");
    await expect(page.locator('[data-game-path$="/build"]')).toBeVisible();
    expect(await projects()).toHaveLength(1);
  });
});

test("words sent on the Path before an AI is connected lead to the first sign-in, wait there, and are answered after it", async () => {
  const { page } = launched;
  const gate = page.locator("[data-first-run-gate]");
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  await page.locator("[data-topbar]").getByRole("button", { name: m.shellNavPath() }).click();
  await page.locator('[data-game-text="pitch"]').fill(`${ANSWER_PROMPT_MARKER} a cat?`);
  await page.locator('[data-game-text="pitch"]').press("Enter");
  await page.locator('[data-game-sure="talk"]').click();

  // Section: the page that connects an AI takes the stage, with no card over it and no untrue word.
  await expect(gate.locator("[data-idea-kept]")).toHaveText(m.gameIdeaKept());
  await expect(page.locator("[data-last-turn-words]")).toHaveCount(0);
  await expect(gate.locator("[data-gate-main]")).toBeVisible();
  expect(await page.evaluate(() => window.heygm.cards.list())).toEqual([]);
  await page.screenshot({ path: test.info().outputPath("path-before-sign-in.png") });

  // Section: the sign-in brings back what was typed before it, and the same words are answered.
  await connectThroughGate(page);
  await expect(firstGameBox(page)).toHaveValue(`${ANSWER_PROMPT_MARKER} a cat?`, {
    timeout: 20_000,
  });
  await firstGameBox(page).press("Enter");
  await page.locator('[data-game-sure="talk"]').click();
  await expect(shownCard(page, MOCK_ANSWER_TITLE)).toBeVisible({ timeout: 30_000 });
});

// The approved ready-to-type plan: the box takes keys from the first frame,
// and only a send waits for the gate's read (docs/composer.md, "At launch").
test("a fresh profile keeps words typed before it has read the gate, sends none, and still gets its stage greeting", async () => {
  const { page, mockProvider } = launched;
  if (!mockProvider) throw new Error("no mock provider");
  mockProvider.failGm(true);
  const gate = page.locator("[data-first-run-gate]");
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  await reloadTypingEarly(page);
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  const early = await page.evaluate(() => window.earlyInput);
  expect(early.seen).toBeGreaterThan(0);
  expect(early.took).toEqual([EARLY_WORDS]);
  expect(await page.evaluate(() => window.heygm.app.firstRun())).toMatchObject({
    gateOpen: true,
    welcomeState: "pending",
    firstTurnAt: null,
  });
  await expect(promptInput(page)).toHaveValue(EARLY_WORDS);
  await page.screenshot({ path: test.info().outputPath("early-typing-gate.png") });

  await connectThroughGate(page);
  // The words are still the person's to send, so the message box keeps its place.
  await expect(page.locator("[data-first-run-gate]")).toHaveCount(0, { timeout: 30_000 });
  await expect(promptInput(page)).toHaveValue(EARLY_WORDS);
  await expect(firstGame(page)).toHaveCount(0);
  await promptInput(page).fill("");
  await committedStageGreeting(page);
  expect(mockProvider.requestBodies()).toEqual([]);
  await page.screenshot({ path: test.info().outputPath("early-typing-greeting.png") });
});

test("an idea typed before an AI is connected waits, and just talking says no game is wanted", async () => {
  const { page, mockProvider } = launched;
  if (!mockProvider) throw new Error("no mock provider");
  const gate = page.locator("[data-first-run-gate]");
  await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
  const idea = "A cat that delivers letters";
  const pitch = page.locator('[data-game-text="pitch"]');
  for (const way of ["talk", "yes"]) {
    await page.locator("[data-open-game-path]").click();
    await pitch.fill(idea);
    await pitch.press("Enter");
    await page.locator(`[data-game-sure="${way}"]`).click();
    await expect(gate).toHaveAttribute("data-first-run-gate", "open");
    await expect(gate.locator("[data-idea-kept]")).toHaveText(m.gameIdeaKept());
    await expect(page.getByRole("alert")).toHaveCount(0);
  }
  await page.screenshot({ path: test.info().outputPath("idea-kept-gate.png") });
  expect(await gameProjects(page)).toEqual([]);

  await connectThroughGate(page);
  await expect(firstGameBox(page)).toHaveValue(idea, { timeout: 20_000 });
  await firstGameBox(page).press("Enter");
  await page.locator('[data-game-sure="talk"]').click();
  await expect
    .poll(() => JSON.stringify(mockProvider.requestBodies()))
    .toContain(m.gameDraftTalk({ words: idea }));
  expect(await gameProjects(page)).toEqual([]);
});

test("a Mac with only Claude: connecting it on the stage closes the gate, and the GM answers on Claude", async () => {
  // A person who already uses Claude Code on this Mac, and nothing else.
  // Connect never takes the Terminal's login: it signs in afresh into the
  // new account's own folder, and the GM runs there (W1 S12;
  // docs/claude-client.md, "Each Claude account's own folder"), through the
  // SDK's own client against the mock provider. The app runs as a user the
  // Keychain holds no Claude login for, so no read reaches the person's own
  // (tests/e2e/claudeSeat.ts).
  const mockProvider = await startMockProvider();
  mockProvider.failGm(true);
  const quotaDir = seedQuotaFixture(scratchDir("heygm-quota-fixture-"), {
    generatedAt: new Date().toISOString(),
    fetchedAt: Date.now(),
    providers: [],
  });
  const app = await launchApp({
    reuseMockProvider: mockProvider,
    modelsJson: mockProviderOverrideModelsJson,
    claudeTurns: { credential: "subscription", maxRetries: 0 },
    prepareHome: signedInClaudeHome,
    env: { USER: NO_CLAUDE_LOGIN_USER, HEYGM_QUOTA_FIXTURE_DIR: quotaDir },
  });
  try {
    const { page } = app;
    const gate = page.locator("[data-first-run-gate]");
    await expect(gate).toHaveAttribute("data-first-run-gate", "open", { timeout: 20_000 });
    await page.screenshot({ path: test.info().outputPath("first-launch-claude-caption.png") });

    // Claude signs in one way: the chip runs Claude Code's own sign-in into
    // a folder of the account's own.
    await chooseWhereGmLives(page, "here");
    await gate.locator(`[data-connect-provider="${CLAUDE_PROVIDER_ID}"]`).click();
    // An immediately arriving card can replace the null-state layer before
    // a test samples the caption's transient fade; assert the ready outcome.
    await expect(gate).toHaveCount(0, { timeout: 30_000 });
    const connected = await page.evaluate(async () =>
      (await window.heygm.accounts.list()).find(
        (account) => account.providerId === "anthropic-claude",
      ),
    );
    if (!connected) throw new Error("The stage did not register the Claude account");
    await expectClaudeConnected(page, connected.id);
    expect(
      existsSync(join(claudeAccountFolder(app.homeDir, connected.id), "stub-credential")),
    ).toBe(true);
    await committedStageGreeting(page);
    expect(mockProvider.requestBodies()).toEqual([]);
    await page.screenshot({ path: test.info().outputPath("stage-greeting-claude-ready.png") });
    mockProvider.failGm(false);
    expect(otherSeatRequests(mockProvider)).toEqual([]);
    const model = await page.evaluate(() => window.heygm.settings.getGmModel());
    expect(model?.provider).toBe(CLAUDE_PROVIDER_ID);

    await justTalkFromStart(page, `what can you do? ${ANSWER_PROMPT_MARKER}`);
    await expect(firstGame(page)).toHaveCount(0);
    await expect
      .poll(
        () =>
          claudeSeatRequests(mockProvider).filter((body) => body.includes(ANSWER_PROMPT_MARKER))
            .length,
        { timeout: 45_000 },
      )
      .toBeGreaterThan(0);
    await expect(page.getByPlaceholder(hintOnThisComputer(m.shellPromptVoice))).toBeVisible({
      timeout: 10_000,
    });
    // Request delivery and an idle input can precede the card broadcast.
    // Wait for the persisted answer itself, not an intermediate turn signal.
    await expect
      .poll(() =>
        page.evaluate(async () => (await window.heygm.cards.list()).map((card) => card.title)),
      )
      .toContain(MOCK_ANSWER_TITLE);
  } finally {
    await app.close();
    await mockProvider.close();
  }
});
