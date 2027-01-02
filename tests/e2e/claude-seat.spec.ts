import { test as base, expect, type Page } from "@playwright/test";
import {
  CLAUDE_SEAT_ACCOUNT,
  CLAUDE_SEAT_MODEL,
  claudeQueued,
  claudeSeatRequests,
  launchClaudeSeat,
  otherSeatRequests,
  say,
} from "./claudeSeat";
import type { LaunchedApp } from "./launch";
import { MOCK_CLAUDE_OAUTH_TOKEN } from "./mockClaudeClient";
import {
  ANSWER_PROMPT_MARKER,
  GM_SEAT_HOLD_MARKER,
  GM_SEAT_STEER_WORD,
  GM_SEAT_STEERED_TITLE,
  MOCK_ANSWER_TITLE,
  type MockProviderServer,
  SPAWN_PROMPT_MARKER,
  startMockProvider,
} from "./mockProvider";
import { openSettingsPlace } from "./settingsPlaces";
import { shownCard } from "./stack";
import { CLAUDE_STUDIO_PROMPT_MARKER, MOCK_CLAUDE_CARD_TITLE } from "./studioScripts";

/**
 * The GM on Claude (W1 S12): a person whose GM the person
 * put on a Claude account, signed in inside its own folder, talks to it
 * like any other. The seat
 * runs the SDK's own client against the mock provider
 * (tests/e2e/claudeSeat.ts), so each turn crosses the real stream-json
 * protocol and the real in-process tool server: a card comes back through
 * `emit_card`, a helper through `spawn_helper`, and a steer typed while
 * the GM works lands in its running turn. The Intelligence tab's
 * picker offers Claude beside every other subscription.
 */

/** Every card on the stack, shown or waiting behind the one that is. */
function cardTitles(page: Page): Promise<string[]> {
  return page.evaluate(async () => (await window.heygm.cards.list()).map((card) => card.title));
}

type ClaudeSeatApp = LaunchedApp & { mockProvider: MockProviderServer };

async function seatState(page: Page) {
  return page.evaluate(async () => ({
    cards: await window.heygm.cards.list(),
    board: await window.heygm.tasks.board(),
    account: await window.heygm.settings.getGmAccount(),
    model: await window.heygm.settings.getGmModel(),
  }));
}

// Every named case owns its app, HOME and provider history. Selecting one
// alone or starting a new worker never borrows a previous case's turns.
const test = base.extend<{ seat: ClaudeSeatApp }>({
  // biome-ignore lint/correctness/noEmptyPattern: Playwright requires a destructured fixture signature.
  seat: async ({}, use, testInfo) => {
    const mockProvider = await startMockProvider();
    let launched: LaunchedApp | undefined;
    try {
      launched = await launchClaudeSeat({ mockProvider });
      const fresh = await seatState(launched.page);
      expect(fresh.cards).toEqual([]);
      // Putting the GM on Claude is the person's own Intelligence
      // change, which leaves its closed operation record; a fresh seat has
      // no other task and nothing open.
      expect(
        fresh.board.tasks.filter((task) => task.kind !== "operation" || task.status !== "done"),
      ).toEqual([]);
      await testInfo.attach("fresh-claude-seat", {
        body: JSON.stringify(
          { homeDir: launched.homeDir, userDataDir: launched.userDataDir, ...fresh },
          null,
          2,
        ),
        contentType: "application/json",
      });
      await use({ ...launched, mockProvider });
      await testInfo.attach("claude-seat-result", {
        body: JSON.stringify(await seatState(launched.page), null, 2),
        contentType: "application/json",
      });
    } finally {
      try {
        await launched?.close();
      } finally {
        await mockProvider.close();
      }
    }
  },
});

test("a person turn is answered with a card, on Claude", async ({ seat }) => {
  const { page, mockProvider } = seat;
  await say(page, `why does the meter idle? ${ANSWER_PROMPT_MARKER}`);
  await expect(shownCard(page, MOCK_ANSWER_TITLE)).toBeVisible({
    timeout: 45_000,
  });
  await page.screenshot({ path: test.info().outputPath("claude-seat-card.png") });

  // Every GM turn went through the Claude client, on the dummy
  // subscription token - never a Pi seat, never the machine's login.
  const served = claudeSeatRequests(mockProvider);
  expect(served.length).toBeGreaterThanOrEqual(1);
  expect(served.some((body) => body.includes(ANSWER_PROMPT_MARKER))).toBe(true);
  expect(otherSeatRequests(mockProvider)).toEqual([]);
  const headers = mockProvider
    .requestHeaders()
    .filter((entry) => entry["user-agent"]?.startsWith("claude-cli/"));
  for (const entry of headers) {
    expect(entry.authorization).toBe(`Bearer ${MOCK_CLAUDE_OAUTH_TOKEN}`);
  }
  const bound = await page.evaluate(() => window.heygm.settings.getGmAccount());
  expect(bound).toBe(CLAUDE_SEAT_ACCOUNT);
  const model = await page.evaluate(() => window.heygm.settings.getGmModel());
  expect(model).toEqual(CLAUDE_SEAT_MODEL);
});

test("a helper is spawned through spawn_helper from the Claude seat", async ({ seat }) => {
  const { page, mockProvider } = seat;
  const title = `count the rivets ${CLAUDE_STUDIO_PROMPT_MARKER}`;
  await say(page, `${SPAWN_PROMPT_MARKER} ${title}`);
  // The helper's own card lands on the stack: the GM's spawn
  // reached the studio.
  await expect.poll(() => cardTitles(page), { timeout: 45_000 }).toContain(MOCK_CLAUDE_CARD_TITLE);
  expect(
    claudeSeatRequests(mockProvider).some(
      (body) => body.includes("mcp__heygm__spawn_helper") && body.includes('"tool_use_id"'),
    ),
  ).toBe(true);
});

test("a steer typed while the GM works lands in its running turn", async ({ seat }) => {
  const { page, mockProvider, homeDir } = seat;
  await say(page, `how is everyone doing? ${GM_SEAT_HOLD_MARKER}`);
  // The turn looked at the studio, and its next step waits on the model.
  await expect.poll(() => mockProvider.heldGm(), { timeout: 45_000 }).toBe(1);

  await say(page, GM_SEAT_STEER_WORD);
  await expect
    .poll(() => claudeQueued(homeDir, GM_SEAT_STEER_WORD), { timeout: 30_000 })
    .toBe(true);
  mockProvider.releaseHeldGm();

  await expect.poll(() => cardTitles(page), { timeout: 45_000 }).toContain(GM_SEAT_STEERED_TITLE);
  // It rode the running turn: the request that carried it also carried the
  // held step's tool result, and it was never sent again as a turn of its own.
  const carrying = claudeSeatRequests(mockProvider).filter((body) =>
    body.includes(GM_SEAT_STEER_WORD),
  );
  expect(carrying[0]).toContain('"tool_use_id"');
  expect(carrying[0]).toContain(GM_SEAT_HOLD_MARKER);
  await expect(shownCard(page, GM_SEAT_STEERED_TITLE)).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("claude-seat-steer.png") });
  await test.info().attach("mid-turn-steer", {
    body: JSON.stringify({
      queuedInClient: claudeQueued(homeDir, GM_SEAT_STEER_WORD),
      sharesHeldToolResult: carrying[0]?.includes('"tool_use_id"'),
      sharesHeldTurn: carrying[0]?.includes(GM_SEAT_HOLD_MARKER),
    }),
    contentType: "application/json",
  });
});

test("the Intelligence tab's picker offers Claude for GM, and picking it takes", async ({
  seat,
}) => {
  const { page } = seat;
  const gmModel = async () => {
    const model = await page.evaluate(() => window.heygm.settings.getGmModel());
    return model ? `${model.provider}/${model.id}` : null;
  };
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await openSettingsPlace(page, "ai");
  const picker = page.locator('[data-setting="gm-model"]').getByRole("combobox");
  const claude = `${CLAUDE_SEAT_MODEL.provider}/${CLAUDE_SEAT_MODEL.id}`;
  await expect(picker).toHaveValue(claude, { timeout: 15_000 });
  // Let go of the pin, then pick Claude again from the list.
  await picker.selectOption("");
  await expect.poll(gmModel).not.toBe(claude);
  await picker.selectOption(claude);
  await expect.poll(gmModel).toBe(claude);
  await expect(picker).toHaveValue(claude);
});
