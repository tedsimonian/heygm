import { expect, test } from "@playwright/test";
import { reportSummary } from "@shared/feed";
import { isBridgedAppTool } from "../../src/core/axi/appToolRegistry";
import { SEAT_COMMAND_TOOL_NAME } from "../../src/core/axi/seatCommands";
import { GM_PERSONA } from "../../src/core/pi/piResources";
import { type LaunchedApp, launchApp } from "./launch";
import { SPAWN_PROMPT_MARKER } from "./mockProvider";
import {
  isTaskRequest,
  providerToolCalls,
  requestToolNames,
  servedInstructions,
} from "./providerRequest";
import { reportLine } from "./rails";
import {
  PI_COMMAND_SUMMARY,
  PI_COMMANDS_MARKER,
  piStudioCommands,
} from "./scenarios/piStudioCommands";

/**
 * An answer `release`: a release build serves Pi helpers the app's tools as commands;
 * an answer `switch-now`, "Switch Claude now; Pi after its title fix passes a rerun",
 * serves them to the Pi GM there too since an earlier task's rerun passed. The app runs at the
 * repository's own version, which is no alpha, and reads the shipped switch
 * (docs/axi-commands.md, "The switch"). The GM commissions the helper through its
 * command tool, and the helper's report crosses Pi's own shell and the task command channel to
 * land on its task.
 */

const TITLE = `count the hatch hinges ${PI_COMMANDS_MARKER}`;

let launched: LaunchedApp | undefined;

test.afterEach(async () => {
  await launched?.close();
  launched = undefined;
});

test("a Pi GM and helper in a release build work through their commands", async () => {
  // The empty setting replaces the hermetic start's `none`, so the app reads the shipped switch.
  launched = await launchApp({
    withMockProvider: true,
    env: { HEYGM_APP_TOOL_COMMANDS: "" },
    scenarios: [piStudioCommands],
  });
  const { page, mockProvider } = launched;
  const input = page.getByRole("textbox", { name: "Task prompt" });
  await expect(input).toBeEnabled({ timeout: 30_000 });
  await input.click();
  await input.fill(`${SPAWN_PROMPT_MARKER} ${TITLE}`);
  await input.press("Enter");

  const key = () =>
    page.evaluate(
      async (wanted) =>
        (await window.heygm.tasks.board()).tasks.find((task) => task.title.includes(wanted))?.key ??
        null,
      PI_COMMANDS_MARKER,
    );
  await expect.poll(key, { timeout: 30_000 }).not.toBeNull();
  await expect(
    reportLine(page, (await key()) as string).filter({
      hasText: reportSummary(PI_COMMAND_SUMMARY),
    }),
  ).toBeVisible({ timeout: 60_000 });

  const bodies = mockProvider?.requestBodies() ?? [];
  const helper = bodies.filter((body) => isTaskRequest(body, TITLE));
  expect(helper.length).toBeGreaterThan(0);
  for (const body of helper) {
    expect(requestToolNames(body)).toContain("bash");
    expect(requestToolNames(body).filter(isBridgedAppTool)).toEqual([]);
    expect(servedInstructions(body)).toContain("heygm-task-axi report");
  }

  const gm = bodies.filter((body) => body.includes(GM_PERSONA));
  expect(gm.length).toBeGreaterThan(0);
  for (const body of gm) {
    expect(requestToolNames(body).sort()).toEqual([SEAT_COMMAND_TOOL_NAME, "read_more"]);
    expect(servedInstructions(body)).toContain("heygm-studio-axi spawn");
  }
  const commissions = gm
    .flatMap(providerToolCalls)
    .filter((call) => call.name === "spawn_helper" && String(call.args.title).includes(TITLE));
  expect(commissions.length).toBeGreaterThan(0);
});
