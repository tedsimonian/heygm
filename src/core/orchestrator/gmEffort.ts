import { readFileSync } from "node:fs";
import { join } from "node:path";
import type { ThinkingLevel } from "../session/session";
import { GM_PERSON_THINKING_LEVEL } from "./seat";

/**
 * The home's settings file: one JSON object in its data folder that the
 * person writes and the app only reads, for a setting with no control in
 * the app (docs/orchestrator-contract.md, "The GM's effort").
 */
export const HOME_SETTINGS_FILE = "settings.json";

/** The key that sets the effort the GM answers the person at. */
export const GM_EFFORT_KEY = "gmEffort";

const EFFORTS: readonly ThinkingLevel[] = ["low", "medium", "high", "xhigh", "max"];

/**
 * The effort the GM answers the person's own turns at, read once
 * from the home's settings file: its `gmEffort`, or medium when the
 * file is absent or holds none. A file it cannot use keeps medium and says
 * why in `note`, so a typing mistake never stops the GM.
 */
export function readGmEffort(
  userData: string,
  note: (line: string) => void = (line) => console.warn(line),
): ThinkingLevel {
  const file = join(userData, HOME_SETTINGS_FILE);
  let text: string;
  try {
    text = readFileSync(file, "utf8");
  } catch (caught) {
    if ((caught as NodeJS.ErrnoException).code !== "ENOENT") {
      note(`[gm] could not read ${file}: ${String(caught)}; effort stays medium`);
    }
    return GM_PERSON_THINKING_LEVEL;
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    note(`[gm] ${file} is not JSON; effort stays medium`);
    return GM_PERSON_THINKING_LEVEL;
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    note(`[gm] ${file} is not one JSON object; effort stays medium`);
    return GM_PERSON_THINKING_LEVEL;
  }
  const value = (parsed as Record<string, unknown>)[GM_EFFORT_KEY];
  if (value === undefined) return GM_PERSON_THINKING_LEVEL;
  if (typeof value === "string" && (EFFORTS as readonly string[]).includes(value)) {
    return value as ThinkingLevel;
  }
  note(`[gm] ${GM_EFFORT_KEY} in ${file} is not one of ${EFFORTS.join(", ")}; effort stays medium`);
  return GM_PERSON_THINKING_LEVEL;
}
