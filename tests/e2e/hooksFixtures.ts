import { createHash } from "node:crypto";
import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { windowsBash } from "../../src/core/pi/windowsBash";

/**
 * A person's Claude Code user hooks, as they keep them: a script under
 * `~/.claude/hooks` and the `hooks` key of `~/.claude/settings.json`, which
 * the Hooks row reads through the client library's settings reader
 * (docs/hooks.md, "Where hooks come from").
 * @journey-area src/core/hooks/
 */

/** What a hook's command line names to run the shell script at `script`. */
const startedBy = (script: string): string =>
  process.platform === "win32" ? script.replace(/\.sh$/, ".cmd") : script;

const guardScript = (home: string): string => join(home, ".claude", "hooks", "guard.sh");

/** What a hook's command line names to run the guard script under `home`. */
export function userHookScript(home: string): string {
  return startedBy(guardScript(home));
}

/**
 * Writes a shell script and answers the path a hook's command line names. On
 * Windows that line runs in cmd.exe, which starts no shell script, so there
 * it is a `.cmd` file beside the script that runs it in Git Bash. It names
 * the script's own words by their fingerprint, so a changed script changes
 * the file HeyGM reads too.
 */
export function writeHookProgram(script: string, body: string): string {
  writeFileSync(script, `#!/bin/sh\n${body}\n`);
  chmodSync(script, 0o755);
  if (process.platform !== "win32") return script;
  const bash = windowsBash();
  if (!bash) throw new Error("This computer has no Git Bash to run a hook's script in.");
  const started = startedBy(script);
  const sha = createHash("sha256").update(body).digest("hex");
  writeFileSync(started, `@rem ${sha}\r\n@"${bash}" "%~dpn0.sh"\r\n`);
  return started;
}

/** Writes the guard script with `body`, executable as a person's hook is, and answers the path that runs it. */
export function writeUserHookScript(home: string, body: string): string {
  mkdirSync(join(home, ".claude", "hooks"), { recursive: true });
  return writeHookProgram(guardScript(home), body);
}

/** A home whose user settings hold `hooks` around a guard script running `body`, by default letting every call through. */
export function userHooksHome(
  hooks: (script: string) => unknown,
  body = "cat >/dev/null; exit 0",
): (home: string) => void {
  return (home) => {
    const script = writeUserHookScript(home, body);
    writeFileSync(join(home, ".claude", "settings.json"), JSON.stringify({ hooks: hooks(script) }));
  };
}
