import { appToolWordsFor } from "../axi/appToolSwitch";
import { withAppToolWords } from "../axi/appToolWords";
import { contractChange } from "../connection/contractChanges";
import { LOCAL_MACHINE_ID } from "../session/session";
import type { TaskRuntime } from "./studioRuntime";
import type { HelperSpec } from "./studioSession";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";

/** A computer that runs work serves a helper its app tools as task commands (`app-tool-commands.md`). */
const APP_TOOL_COMMANDS_OPEN = contractChange("app-tool-commands");
/** A computer that runs work serves them through a command tool over the tools held (`app-command-tool.md`). */
const APP_COMMAND_TOOL_OPEN = contractChange("app-command-tool");

type Reach = Pick<StudioSupervisorOptions, "appToolCommands" | "taskCommands" | "machines">;

/** Where a helper served commands runs them: its shell, or its command tool. */
export type AppCommandsCarrier = "shell" | "tool";

/**
 * Where a helper is served its bridged app tools as task commands, when
 * its runtime's switch is on (docs/axi-commands.md, "The switch"): in its
 * shell where a task channel grants them, here by this Mac's channel or there
 * by a computer that lists the change and supports task commands independently
 * of its browser; otherwise through its command tool over the tools it holds,
 * here or on a computer that lists that change ("With no task channel"). An
 * unsafe data reader has no shell, so it is served only the tool. Undefined
 * keeps its tools.
 */
export function servesAppCommands(
  reach: Reach,
  backend: string,
  helper: HelperSpec,
): AppCommandsCarrier | undefined {
  if (reach.appToolCommands?.(backend) !== true) return undefined;
  if (helper.machineId === LOCAL_MACHINE_ID)
    return !helper.fenced && reach.taskCommands?.grantAppTools !== undefined ? "shell" : "tool";
  const machines = reach.machines;
  if (
    !helper.fenced &&
    machines?.keepsTaskCommands?.(helper.machineId) === true &&
    machines.listsChange?.(helper.machineId, APP_TOOL_COMMANDS_OPEN) === true
  )
    return "shell";
  return machines?.listsChange?.(helper.machineId, APP_COMMAND_TOOL_OPEN) === true
    ? "tool"
    : undefined;
}

/**
 * Opens a helper's conversation with everything served from its opening on
 * - the prompt, its runbooks and tools, and later its wakes - naming the
 * app's tools in the words its runtime's switch chose (docs/axi-commands.md,
 * "The switch"); the task's runtime keeps that choice for its later turns.
 */
export function openInWords<T>(
  reach: Reach,
  task: TaskRuntime,
  backend: string,
  helper: HelperSpec,
  open: (helper: HelperSpec) => Promise<T>,
): Promise<T> {
  const carrier = servesAppCommands(reach, backend, helper);
  task.appToolWords = appToolWordsFor(carrier !== undefined);
  return withAppToolWords(task.appToolWords, () =>
    open(
      carrier === "tool"
        ? { ...helper, appCommands: true, appCommandTool: true }
        : carrier === "shell"
          ? { ...helper, appCommands: true }
          : helper,
    ),
  );
}
