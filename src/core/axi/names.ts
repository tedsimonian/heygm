/**
 * A task command's name (docs/axi-commands.md, "The launcher"): every
 * `heygm-<tool>-axi` in `resources/axi-bin` is a copy of the one
 * launcher, and so is the `gm-<tool>-axi` name GM 3000 gave it,
 * kept for a helper whose instructions predate the HeyGM rename. The
 * name it ran as says which command it is.
 */
export const TASK_COMMAND_NAME = /^(heygm|gm)-[a-z][a-z0-9-]*-axi$/;

/**
 * The program Claude's client and the Windows `.cmd` task command launchers
 * run through (`resources/axi-bin/heygm-studio-shell`, docs/axi-commands.md,
 * "Never the studio's"), and the name its message on the task channel carries.
 * It is no command of a helper's: it only names its shell's process group.
 */
export const STUDIO_SHELL_PROGRAM = "heygm-studio-shell";

/**
 * The search path a Claude helper's session hands its client, which the
 * studio shell program puts back ahead of each command on a Mac or Linux
 * (docs/claude-client.md, "A helper's shell"): the person's start-up files,
 * which may set another `PATH`, leave this name alone.
 */
export const STUDIO_SHELL_PATH_ENV = "HEYGM_STUDIO_SHELL_PATH";

/**
 * The one tool that carries a line of the app's commands where no shell can
 * reach the app: the GM's (`seatCommands.ts`), and a helper's
 * (`studioCommandTool.ts`) when it is a Claude helper under a Claude Code
 * policy that requires its sandbox for every command, an unsafe data reader,
 * or one whose computer has no task channel.
 */
export const APP_COMMAND_TOOL_NAME = "app_command";

/**
 * The variables a task's shell carries (`resources/axi-bin/heygm-axi`
 * and its Windows `.cmd` launchers read them). They live here, not in
 * `channel.ts`, because a Claude helper's command tool reads them and the
 * Claude session imports that tool: `channel.ts` loads the Pi SDK, which a
 * Claude-only process such as the kind scorer must never load.
 */
export const AXI_ADDRESS_ENV = "HEYGM_AXI_ADDRESS";
export const AXI_KEY_ENV = "HEYGM_AXI_KEY";
export const AXI_VERSION_ENV = "HEYGM_AXI_VERSION";
export const AXI_BASH_ENV = "HEYGM_AXI_BASH";

export function ownTaskCommand(name: string): string {
  return name.startsWith("gm-") ? `heygm-${name.slice("gm-".length)}` : name;
}

/**
 * Whether a shell command line runs one of the app's own task commands:
 * its first word is one. A helper's record leaves such a call out, as it
 * leaves out the app's own tools (docs/task-record.md, "A helper's
 * actions"), so what a helper types into a page never reaches its lines.
 */
export function runsTaskCommand(commandLine: string): boolean {
  const first = commandLine.trim().split(/\s+/, 1)[0] ?? "";
  return TASK_COMMAND_NAME.test(first.slice(first.lastIndexOf("/") + 1));
}

/**
 * A task command line as a transcript names it: the command and what it was
 * asked to do (`heygm-browser-axi fill`), never its other words, which may
 * hold what a helper types into a page.
 */
export function taskCommandShown(commandLine: string): string {
  const [first = "", second] = commandLine.trim().split(/\s+/, 2);
  const name = first.slice(first.lastIndexOf("/") + 1);
  return second && /^[a-z][a-z-]*$/.test(second) ? `${name} ${second}` : name;
}
