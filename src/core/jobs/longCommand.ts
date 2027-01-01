import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

/**
 * Windows starts no program whose whole command line passes 32,767
 * characters, and a quote or a backslash in an argument can take two. Node
 * then answers ENAMETOOLONG and the command never runs, so a helper that
 * writes a long file through its shell wrote nothing.
 */
const LINE_ROOM = 24_000;

/**
 * For a command too long for one line on Windows: the words Git Bash's `-c`
 * takes in its place, which read the command from a file of this user's own,
 * and what removes that file. Undefined for a command that fits.
 *
 * The command runs by `eval` in the same bash, so what it exports, changes
 * and exits with is as if it stood on the line.
 */
export function keepLongCommand(
  command: string,
): { args: [string, string, string]; remove: () => void } | undefined {
  const doubled = command.match(/["\\]/g)?.length ?? 0;
  if (command.length + doubled <= LINE_ROOM) return undefined;
  const dir = mkdtempSync(join(tmpdir(), "heygm-command-"));
  const file = join(dir, "command.sh");
  // The file's own name is not one of the command's words.
  // i18n-exempt: shell words, run and never shown
  writeFileSync(file, `shift\n${command}`, { mode: 0o600 });
  return {
    // i18n-exempt: shell words, run and never shown
    args: ['eval "$(cat -- "$1")"', "bash", file],
    remove: () => rmSync(dir, { recursive: true, force: true }),
  };
}
