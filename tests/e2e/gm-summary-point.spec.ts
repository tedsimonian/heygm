import { writeFileSync } from "node:fs";
import { expect, type Page, test } from "@playwright/test";
import { GM_PERSONA } from "../../src/core/pi/piResources";
import { SettingsStore } from "../../src/core/storage/settingsStore";
import type { SummaryPoint } from "../../src/shared/summaryPoint";
import { claudeOrganizationClient } from "../helpers/claudeSeatHarness";
import { launchClaudeSeat } from "./claudeSeat";
import { askGm } from "./lastTurn";
import { type LaunchedApp, launchApp } from "./launch";
import { MOCK_MODEL_ID, MOCK_PROVIDER_ID, mockModelsJson } from "./mockModels";
import { type MockProviderServer, startMockProvider } from "./mockProvider";
import { readSavedData } from "./savedData";
import { starterFor } from "./starters";

/**
 * An approved plan, part gm-point: "Show on both Claude and
 * Pi that a large reload moves the point and a small studio's stays at 300,000,
 * and that no reload can cause summary after summary."
 *
 * The stand-in service counts each GM request as the size the step
 * names, so the real Claude client and the real Pi session decide on a long
 * conversation without one being sent. A summary is a request either client
 * makes for itself.
 */

/** The person's studio on Dec 24: its measured whole context after a summary. */
const LARGE_RELOAD = 160_000;
/** The same studio grown: its point is 450,000. */
const GROWN_RELOAD = 200_000;
const SMALL_RELOAD = 35_000;

/** Each client's own words when it asks for a summary: Claude's prompt, then Pi's. */
const SUMMARY_WORDS = ["create a detailed summary", "context summarization assistant"];

/**
 * A pasted studio log, about 4,200 tokens by Pi's own estimate and under the
 * 20,000 characters one message may hold. Pi keeps the newest 20,000
 * estimated tokens whole and summarizes only what is older, so a step on Pi
 * sends three of these: short messages leave it nothing to fold at any
 * counted size.
 */
const STUDIO_LOG = Array.from(
  { length: 216 },
  (_, line) =>
    `${line + 1}. Helper ${(line % 24) + 1} finished a step and started its next check, waiting on none.`,
).join("\n");

type Seat = {
  app: LaunchedApp;
  provider: MockProviderServer;
  /** Sends one step's messages, whose requests the service counts as `size`; after a summary it counts `reload`. */
  turn: (size: number, reload?: number) => Promise<void>;
  summaries: () => number;
  reload: () => number | undefined;
  pick: (point: SummaryPoint) => Promise<void>;
  relaunch: () => Promise<void>;
  close: () => Promise<void>;
};

/** Pi's stand-in model with the window its real large models have. */
function longModelsJson(port: number): string {
  const config = JSON.parse(mockModelsJson(port));
  config.providers[MOCK_PROVIDER_ID].models[0].contextWindow = 1_000_000;
  return JSON.stringify(config);
}

async function seat(backend: "claude" | "pi"): Promise<Seat> {
  let size = 0;
  let afterSummary = 0;
  let summaries = 0;
  let summariesBefore = 0;
  const steps: { turn: number; size: number; summaries: number; reload?: number }[] = [];
  const provider = await startMockProvider({
    inputTokens: (body) => {
      if (SUMMARY_WORDS.some((words) => body.includes(words))) {
        summaries += 1;
        return size;
      }
      if (!body.includes(GM_PERSONA)) return undefined;
      return summaries > summariesBefore ? afterSummary : size;
    },
  });
  // The client gives a model its million-token window only on Anthropic's own
  // address, which this one takes the stand-in for; on another it stops at 200,000.
  const longWindowClient = claudeOrganizationClient();
  const open = (userDataDir?: string, homeDir?: string) =>
    backend === "claude"
      ? launchClaudeSeat({
          mockProvider: provider,
          client: longWindowClient,
          ...(userDataDir ? { userDataDir, homeDir } : {}),
        })
      : launchApp({
          reuseMockProvider: provider,
          modelsJson: longModelsJson,
          ...(userDataDir ? { userDataDir, homeDir } : {}),
        });
  let app = await open();
  await app.page.evaluate(
    (model) => window.heygm.settings.setGmModel(model),
    backend === "claude"
      ? { provider: "anthropic-claude", id: starterFor("anthropic-claude", "high") }
      : { provider: MOCK_PROVIDER_ID, id: MOCK_MODEL_ID },
  );
  const reload = () =>
    readSavedData(app.userDataDir, (db) => new SettingsStore(db).getGmReload()?.tokens);
  return {
    get app() {
      return app;
    },
    provider,
    turn: async (next, reloaded = next) => {
      size = next;
      afterSummary = reloaded;
      summariesBefore = summaries;
      const question = `How is the helpers at step ${steps.length + 1}?`;
      const messages =
        backend === "pi"
          ? ["morning", "noon", "evening"].map(
              (log) => `${question} The ${log} log:\n${STUDIO_LOG}`,
            )
          : [question];
      for (const message of messages) await askGm(app.page, message, 60_000);
      steps.push({ turn: steps.length + 1, size, summaries, reload: reload() });
      writeFileSync(
        test.info().outputPath(`${backend}-steps.json`),
        JSON.stringify(steps, null, 2),
      );
    },
    summaries: () => summaries,
    reload,
    pick: async (point) => {
      await setPoint(app.page, point);
    },
    relaunch: async () => {
      const { userDataDir, homeDir } = app;
      await app.close();
      app = await open(userDataDir, homeDir);
    },
    close: async () => {
      await app.close();
      await provider.close();
    },
  };
}

function setPoint(page: Page, point: SummaryPoint) {
  return page.evaluate((value) => window.heygm.settings.setSummaryPoint(value), point);
}

// Pi takes up to 27 whole turns. Claude's client takes about 20 s at each
// start here, retrying the outside addresses it is kept from, and starts
// again each time the point moves.
test.describe.configure({ timeout: 240_000 });

for (const backend of ["claude", "pi"] as const) {
  test(`on ${backend}, the GM's summary follows a large reload past 300,000 and a grown one after it, and a picked number still wins`, async () => {
    const gm = await seat(backend);
    try {
      await gm.turn(LARGE_RELOAD);
      expect(gm.reload()).toBe(LARGE_RELOAD);
      // Past 300,000 and under 410,000: the turns after it summarize nothing.
      await gm.turn(350_000);
      await gm.turn(380_000);
      expect(gm.summaries()).toBe(0);
      // Past 410,000: one summary, by the next turn at the latest.
      await gm.turn(420_000, GROWN_RELOAD);
      await gm.turn(GROWN_RELOAD);
      expect(gm.summaries()).toBe(1);
      expect(gm.reload()).toBe(GROWN_RELOAD);
      // Past the first point and under the grown one: still that one summary.
      await gm.turn(430_000);
      await gm.turn(435_000);
      expect(gm.summaries()).toBe(1);
      await gm.pick(200_000);
      await gm.turn(210_000, LARGE_RELOAD);
      await gm.turn(LARGE_RELOAD);
      expect(gm.summaries()).toBe(2);
    } finally {
      await gm.close();
    }
  });

  test(`on ${backend}, a small studio's GM still summarizes at 300,000`, async () => {
    const gm = await seat(backend);
    try {
      await gm.turn(SMALL_RELOAD);
      await gm.turn(280_000);
      expect(gm.summaries()).toBe(0);
      await gm.turn(310_000, SMALL_RELOAD);
      await gm.turn(SMALL_RELOAD);
      expect(gm.summaries()).toBe(1);
    } finally {
      await gm.close();
    }
  });
}

// "Keep it with the conversation's saved read state, so a restart does not lose it."
test("a restart keeps the measured reload, and its whole context is not taken for a new one", async () => {
  const gm = await seat("pi");
  try {
    await gm.turn(LARGE_RELOAD);
    await gm.relaunch();
    await gm.turn(350_000);
    await gm.turn(360_000);
    expect(gm.reload()).toBe(LARGE_RELOAD);
    expect(gm.summaries()).toBe(0);
  } finally {
    await gm.close();
  }
});
