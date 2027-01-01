import { windowsBash } from "../../src/core/pi/windowsBash";

/**
 * A task command (`resources/axi-bin`) as a journey starts it: the script
 * itself, and on Windows, which starts no script, Git Bash running it, as
 * in a helper's own shell there.
 * @journey-area src/core/axi/
 */
export function taskCommand(path: string, args: readonly string[]): [string, string[]] {
  if (process.platform !== "win32") return [path, [...args]];
  const bash = windowsBash();
  if (!bash) throw new Error("This computer has no Git Bash to run a task command in.");
  return [bash, [path.replaceAll("\\", "/"), ...args]];
}
