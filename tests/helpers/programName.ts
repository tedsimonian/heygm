import { existsSync, realpathSync } from "node:fs";
import { basename } from "node:path";

/**
 * A run names the real file behind its program: on Debian and Ubuntu /bin/sh
 * is dash. Windows has no /bin, and a test file that reads it while it loads
 * would stop every other file of its run, so there the name stays as written.
 */
export const programName = (path: string): string =>
  basename(existsSync(path) ? realpathSync(path) : path);
