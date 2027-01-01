import { existsSync, readFileSync, statSync } from "node:fs";
import { type FreezeIncident, freezeIncidentSchema } from "../../src/core/freeze/freezeRecorder";
import { type PassLine, passLineSchema } from "../../src/core/freeze/passSteps";

/**
 * INF-2205: all record readers retain unfinished incidents as unknown, not zero work.
 * A record a case holds as a pipe is refused: reading one nobody writes to waits for ever,
 * and a test's time limit cannot end a wait on the disk.
 */
export function readFreezes(path: string): FreezeIncident[] {
  if (!existsSync(path)) return [];
  if (!statSync(path).isFile()) throw new Error(`the record is still a pipe: ${path}`);
  return readFileSync(path, "utf8")
    .split("\n")
    .filter(Boolean)
    .map((text) => freezeIncidentSchema.parse(JSON.parse(text)));
}

/**
 * The minute pass record: one line per pass, each step's timing
 * (docs/freeze-recorder.md). The recorder appends to it, so a read beside a
 * write can end in part of a line, which no newline follows yet.
 */
export function readPasses(path: string): PassLine[] {
  if (!existsSync(path)) return [];
  return readFileSync(path, "utf8")
    .split("\n")
    .slice(0, -1)
    .filter(Boolean)
    .map((text) => passLineSchema.parse(JSON.parse(text)));
}
