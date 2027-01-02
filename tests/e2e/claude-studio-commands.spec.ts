import { expect, test } from "@playwright/test";
import { reportSummary } from "@shared/feed";
import { isBridgedAppTool } from "../../src/core/axi/appToolRegistry";
import { APP_COMMAND_TOOL_NAME } from "../../src/core/axi/names";
import { SEAT_COMMAND_TOOL_NAME } from "../../src/core/axi/seatCommands";
import { CLAUDE_SEAT_TOOL_PREFIX } from "../../src/core/storage/sessionReader";
import { claudeSeatRequests, launchClaudeSeat } from "./claudeSeat";
import { launchClaudeStudio } from "./claudeStudio";
import { askGm } from "./lastTurn";
import type { LaunchedApp } from "./launch";
import {
  ANSWER_PROMPT_MARKER,
  MOCK_ANSWER_TITLE,
  type MockProviderServer,
  SPAWN_PROMPT_MARKER,
  startMockProvider,
} from "./mockProvider";
import { providerToolCalls, requestToolNames, servedInstructions } from "./providerRequest";
import { reportLine } from "./rails";
import {
  CLAUDE_COMMAND_SUMMARY,
  CLAUDE_COMMAND_TOOL_MARKER,
  CLAUDE_COMMAND_TOOL_SUMMARY,
  CLAUDE_COMMANDS_MARKER,
  claudeStudioCommands,
  claudeStudioCommandTool,
} from "./scenarios/claudeStudioCommands";
import { shownCard } from "./stack";
import { CLAUDE_STUDIO_PROMPT_MARKER } from "./studioScripts";

/**
 * An answer `claude-release`: a release build serves Claude helpers the app's tools
 * as commands; an answer `switch-now` serves them to a Claude GM there too, and
 * to a Pi one since an earlier task's rerun passed. The app runs at the repository's own version, which
 * is no alpha, and reads the shipped switch (docs/axi-commands.md, "The switch"). The helper's
 * report crosses the real Claude client's shell and the task command channel to land on its task.
 */

const TITLE = `count the keel bolts ${CLAUDE_COMMANDS_MARKER} ${CLAUDE_STUDIO_PROMPT_MARKER}`;

/** The empty setting replaces the hermetic start's `none`, so the app reads the shipped switch. */
const SHIPPED_SWITCH = { HEYGM_APP_TOOL_COMMANDS: "" };

let launched: LaunchedApp | undefined;
let mockProvider: MockProviderServer | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
  await mockProvider?.close();
  mockProvider = undefined;
});

/**
 * Commissions work whose title carries `marker`, waits for the helper's report of `summary` to
 * land on its task, and returns every request the helper's Claude client sent, with the
 * others.
 */
async function commissionUntilReport(
  app: LaunchedApp,
  title: string,
  marker: string,
  summary: string,
): Promise<{ helper: string[]; others: string[] }> {
  const { page, mockProvider: provider } = app;
  const input = page.getByRole("textbox", { name: "Task prompt" });
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await input.click();
  await input.fill(`${SPAWN_PROMPT_MARKER} ${title}`);
  await input.press("Enter");

  // The stand-in GM files the task under the commission's words, which the board may
  // shorten, so the task is found by the marker its title keeps.
  const key = () =>
    page.evaluate(
      async (wanted) =>
        (await window.heygm.tasks.board()).tasks.find((task) => task.title.includes(wanted))?.key ??
        null,
      marker,
    );
  await expect.poll(key, { timeout: 30_000 }).not.toBeNull();
  await expect(
    reportLine(page, (await key()) as string).filter({ hasText: reportSummary(summary) }),
  ).toBeVisible({ timeout: 60_000 });

  const bodies = provider?.requestBodies() ?? [];
  const headers = provider?.requestHeaders() ?? [];
  const fromClaude = (index: number) =>
    headers[index]?.["user-agent"]?.startsWith("claude-cli/") === true;
  return {
    helper: bodies.filter((body, index) => fromClaude(index) && body.includes(marker)),
    others: bodies.filter((body, index) => !fromClaude(index) && body.includes(title)),
  };
}

/** The bridged app tools a Claude request serves as tools of their own. */
function bridgedTools(body: string): string[] {
  return requestToolNames(body).filter(
    (name) =>
      name.startsWith(CLAUDE_SEAT_TOOL_PREFIX) &&
      isBridgedAppTool(name.slice(CLAUDE_SEAT_TOOL_PREFIX.length)),
  );
}

test("a Claude helper in a release build reports through its shell commands", async () => {
  launched = await launchClaudeStudio({ env: SHIPPED_SWITCH, scenarios: [claudeStudioCommands] });
  const { helper, others: gm } = await commissionUntilReport(
    launched,
    TITLE,
    CLAUDE_COMMANDS_MARKER,
    CLAUDE_COMMAND_SUMMARY,
  );
  expect(helper.length).toBeGreaterThan(0);
  for (const body of helper) {
    expect(requestToolNames(body)).toContain("Bash");
    expect(bridgedTools(body)).toEqual([]);
    expect(servedInstructions(body)).toContain("heygm-task-axi report");
  }

  // The GM, here on Pi, is served its command tool in place of its tools.
  expect(gm.length).toBeGreaterThan(0);
  for (const body of gm)
    expect(requestToolNames(body).sort()).toEqual([SEAT_COMMAND_TOOL_NAME, "read_more"]);
});

/**
 * An approved plan, part 6: a helper whose computer has no task channel is served the
 * app's commands through its command tool instead of its typed tools (docs/axi-commands.md,
 * "With no task channel"). The stand-in refuses the channel as a failed open does.
 */
test("a Claude helper with no task channel reports through its command tool", async () => {
  launched = await launchClaudeStudio({
    env: { ...SHIPPED_SWITCH, HEYGM_TASK_CHANNEL_REFUSED: "1" },
    scenarios: [claudeStudioCommandTool],
  });
  const { helper } = await commissionUntilReport(
    launched,
    `count the rudder pins ${CLAUDE_COMMAND_TOOL_MARKER} ${CLAUDE_STUDIO_PROMPT_MARKER}`,
    CLAUDE_COMMAND_TOOL_MARKER,
    CLAUDE_COMMAND_TOOL_SUMMARY,
  );
  expect(helper.length).toBeGreaterThan(0);
  for (const body of helper) {
    expect(requestToolNames(body)).toContain(`${CLAUDE_SEAT_TOOL_PREFIX}${APP_COMMAND_TOOL_NAME}`);
    expect(bridgedTools(body)).toEqual([]);
    expect(servedInstructions(body)).toContain(
      `run with your \`${CLAUDE_SEAT_TOOL_PREFIX}${APP_COMMAND_TOOL_NAME}\` tool`,
    );
  }
});

/**
 * An answer `switch-now`, "Switch Claude now; Pi after its title fix passes a rerun": a
 * release build serves a Claude GM the app's tools as commands through its command tool,
 * and its answer, sent as a command line, still reaches the person as a card.
 */
test("a Claude GM in a release build answers through its commands", async () => {
  mockProvider = await startMockProvider();
  launched = await launchClaudeSeat({ mockProvider, env: SHIPPED_SWITCH });
  await askGm(launched.page, `How is the helpers doing? ${ANSWER_PROMPT_MARKER}`);
  await expect(shownCard(launched.page, MOCK_ANSWER_TITLE)).toBeVisible({ timeout: 30_000 });
  // The request after the card's line carries that line as the conversation's call.
  const seat = mockProvider;
  const answered = () =>
    providerToolCalls(claudeSeatRequests(seat).at(-1) ?? "")
      .filter((call) => call.name === "emit_card")
      .map((call) => call.args.title);
  await expect.poll(answered, { timeout: 30_000 }).toEqual([MOCK_ANSWER_TITLE]);
  const requests = claudeSeatRequests(seat);
  for (const body of requests) {
    const names = requestToolNames(body).filter((name) => name.startsWith(CLAUDE_SEAT_TOOL_PREFIX));
    expect(names.sort()).toEqual([
      `${CLAUDE_SEAT_TOOL_PREFIX}${SEAT_COMMAND_TOOL_NAME}`,
      `${CLAUDE_SEAT_TOOL_PREFIX}read_more`,
    ]);
    expect(servedInstructions(body)).toContain("heygm-card-axi emit");
  }
});
