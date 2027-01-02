import type { Locator, Page } from "@playwright/test";
import { helperName } from "../../src/shared/helperNames";
import * as m from "../../src/shared/i18n/messages.generated";
import { SHOWN_ENTRY } from "./stack";

/**
 * The task card's Helper tab as the journeys read it
 * (docs/task-card-tabs.md, "The Helper tab"): the view on the stage and
 * its parts by their typed hooks, never by their words.
 */

/** Who works on a task that names no kind of work, as a tab or a line starts with it. */
export const RANDOM_HELPER = helperName("random").replace(/^./, (first) => first.toUpperCase());

export const helperView = (page: Page, taskId: string): Locator =>
  page.locator(`${SHOWN_ENTRY} [data-task-helper="${taskId}"]`);

/** Its transcript's lines of one kind, in order (`StudioLine["kind"]`, or `result` for a call's answer). */
export const studioLines = (view: Locator, kind: string): Locator =>
  view.locator(`[data-studio-log] [data-studio-line="${kind}"]`);

export const studioLineKinds = (view: Locator): Promise<string[]> =>
  view
    .locator("[data-studio-log] [data-studio-line]")
    .evaluateAll((lines) => lines.map((line) => line.getAttribute("data-studio-line") ?? ""));

/** A line someone sent the helper: the person's, GM's or the app's. */
export const sentBy = (view: Locator, from: "person" | "gm" | "app"): Locator =>
  view.locator(`[data-studio-line="sent"][data-studio-from="${from}"]`);

/** The words of a line someone sent, without its mark or its queued word. */
export const sentWords = (view: Locator, from: "person" | "gm" | "app"): Locator =>
  sentBy(view, from).locator("[data-studio-words]");

/** The call to a tool by its name, and the line under it with what it answered. */
export function callTo(view: Locator, tool: string): { call: Locator; result: Locator } {
  const call = view.locator(`[data-studio-line="tool"][data-studio-tool="${tool}"]`);
  return { call, result: call.locator("xpath=following-sibling::*[1]") };
}

/** A block the app's own tools draw: the plan, a report, a card, the pull request. */
export const studioBlock = (view: Locator, kind: "plan" | "report" | "card" | "change"): Locator =>
  view.locator(`[data-studio-block="${kind}"]`);

export const studioComposer = (view: Locator): Locator =>
  view.getByRole("textbox", { name: m.helperFieldNamed({ helper: helperName("random") }) });
