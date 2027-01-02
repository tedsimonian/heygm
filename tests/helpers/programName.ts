import { existsSync, realpathSync } from "node:fs";
import { basename, join } from "node:path";
import { windowsBash } from "../../src/core/pi/windowsBash";

/**
 * A run names the real file behind its program: on Debian and Ubuntu /bin/sh
 * is dash. A program this computer lacks keeps its name as written, since a
 * test file that reads it while it loads would stop every other file of its run.
 */
export const programName = (path: string): string =>
  basename(existsSync(path) ? realpathSync(path) : path);

/** A small Unix program a run names by its full path: on Windows the one Git for Windows brings beside its bash. */
function unixProgram(path: string): string {
  if (process.platform !== "win32") return path;
  const bash = windowsBash();
  const git = bash?.slice(0, bash.toLowerCase().lastIndexOf("\\git\\") + "\\git".length);
  return git ? join(git, "usr", "bin", `${basename(path)}.exe`) : path;
}
export const SH_PATH = unixProgram("/bin/sh");
export const TRUE_PATH = unixProgram("/usr/bin/true");
