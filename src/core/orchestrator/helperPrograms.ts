import { said } from "@shared/i18n/said";
import { appTool } from "../axi/appToolWords";
import type { StartProgramInput } from "../session/tools";
import type { TaskRecord } from "../storage/taskRecords";
import { TaskGraphRefusal } from "../tasks/taskGraph";
import { RUN_NOTE_KEY } from "../tasks/taskOrigin";
import { TaskService } from "../tasks/taskService";
import type { StudioCore } from "./studioCore";
import type { TaskRuntime } from "./studioRuntime";
import type { StudioSupervisorOptions } from "./studioSupervisorOptions";

/** The built-in runbook whose switch serves programs, to the helper as to the GM. */
export const PROGRAMS_RUNBOOK_ID = "programs";

/**
 * A helper starts the programs its task needs (a plan, the
 * person's Approve and build; docs/programs.md, "Starting a program"): the
 * only way a program starts. The program is filed through the same intake
 * the host has always checked programs with, found on the helper's task
 * as a follow-up is, never its child, and the helper's task always waits
 * on it until it closes, start and merge alike (the person's answer
 * "always-wait"): its close steers the helper once. The
 * helper may also stop a program it started, or raise its bound on the
 * person's words delivered into its turn (`StudioSteer.carriesPersonWords`).
 */
export class HelperPrograms {
  constructor(private readonly core: StudioCore) {}

  /**
   * Whether this task's helper may start a program: it is not a program's
   * part, the app has a program process, and `programsWithheld` names no
   * reason. A task with no project starts one too, its parts in working
   * copies of the default workspace. Elsewhere the tool
   * is not served at all.
   */
  servedTo(taskId: string): boolean {
    const record = this.core.options.tasks.get(taskId);
    if (!record || !this.core.options.programProcess || record.shape?.program_part) return false;
    return programsWithheld(this.core.options, record) === undefined;
  }

  /** start_program: a new program, or with `program` a change to one this task started. */
  start(task: TaskRuntime, input: StartProgramInput): string {
    try {
      return input.program !== undefined ? this.change(task, input) : this.file(task, input);
    } catch (caught) {
      if (caught instanceof TaskGraphRefusal) return caught.message;
      throw caught;
    }
  }

  private file(task: TaskRuntime, input: StartProgramInput): string {
    const tasks = this.core.options.tasks;
    const origin = tasks.get(task.id);
    if (!origin) throw new Error(`Task ${task.id} no longer exists.`);
    // A title past its room is refused by intake.plan, never cut here.
    const title = input.title?.trim() ?? "";
    const goal = input.goal?.trim() ?? "";
    if (!title || !goal)
      return "Nothing was filed. Give the program a title and a goal, one sentence saying what it finds or does.";
    if (input.stop)
      return "Nothing was filed. stop needs program, the key of a program you started.";
    const program = this.core.intake.plan(
      {
        title,
        ...(input.shortTitle !== undefined ? { shortTitle: input.shortTitle } : {}),
        intent: { goal, userWords: origin.intent?.userWords ?? "" },
        ...(origin.repoId ? { repoId: origin.repoId } : {}),
        startPolicy: "when-ready",
        blockedBy: [],
        shape: {
          program: {
            script: input.script as string,
            bound: input.bound as number,
            ...(input.args !== undefined ? { args: input.args } : {}),
          },
          // The person's premium consent on this task is the program's (answer "inherit").
          ...(origin.shape?.premium_ask ? { premium_ask: true } : {}),
        },
      },
      // Found on the task, which waits on it, in the program's own commit.
      (filed) => {
        tasks.graph.link(filed.id, origin.id, "discovered-from", "helper");
        tasks.graph.linkWaits(origin.id, [filed.id], "helper");
        // The automation run the task's work came from reaches its program too.
        const run = tasks.capture.automationRun(origin.id);
        const started = said("recordNoteStudioProgramStartedWhileWorking", {
          title: origin.title,
          key: keyOf(origin),
        });
        tasks.note(filed.id, started, {
          news: true,
          ...(run ? { data: { [RUN_NOTE_KEY]: run } } : {}),
          actor: "helper",
          feed: false,
          about: [origin.id],
        });
      },
    );
    task.filedThisTurn.push({ key: keyOf(program), title, blocks: false, program: true });
    // The sweep starts it now, as it starts any when-ready task whose gates are clear.
    this.core.intake.graphChanged();
    return programStartedAnswer(keyOf(program), title);
  }

  private change(task: TaskRuntime, input: StartProgramInput): string {
    const tasks = this.core.options.tasks;
    const program = tasks.resolve(input.program?.trim() ?? "");
    const origin = program ? tasks.studioFilingOrigin(program.id) : undefined;
    if (!program?.shape?.program || origin?.id !== task.id)
      return notYourProgramRefusal(input.program);
    if (TaskService.isClosed(program)) return `${keyOf(program)} has already ended.`;
    if (input.stop)
      return this.core.intake.dropTask(program.id, {
        reason: "stopped by the helper that started it",
        confirm: true,
        actor: "helper",
      });
    if (input.bound === undefined)
      return "Nothing was changed. Give program with a larger bound, or with stop true.";
    if (!Number.isInteger(input.bound) || input.bound <= program.shape.program.bound)
      return `Nothing was changed. The bound is ${program.shape.program.bound}; give a larger whole number.`;
    // A bound is raised only on the person's words, as update_task
    // program_bound is on the GM's turn: a steer of his, or the
    // GM's on his turn, delivered into this turn.
    if (!this.core.steer.carriesPersonWords(task))
      return "Nothing was changed. A bound is raised only on the user's words: ask the user on a card first, and raise it in the turn his answer starts.";
    tasks.updateFields(program.id, { programBound: input.bound }, "helper");
    return `${keyOf(program)}'s bound is now ${input.bound}; its held call is filed.`;
  }
}

/**
 * Why a task's helper is served no start_program where a person could
 * expect one, said in its brief: the personal
 * workspace's tasks build in one shared folder, so parts would edit the same
 * files at once; or the person switched the Programs runbook off.
 */
export function programsWithheld(
  options: Pick<StudioSupervisorOptions, "repos" | "runbooks">,
  record: Pick<TaskRecord, "repoId">,
): "personal" | "off" | undefined {
  if (record.repoId && options.repos.get(record.repoId)?.kind === "personal") return "personal";
  // Asked for every studio brief and session, so from the last walk.
  const books = options.runbooks?.list({ kept: true });
  if (books?.find((book) => book.id === PROGRAMS_RUNBOOK_ID)?.enabled === false) return "off";
  return undefined;
}

/** start_program's answer once the program is filed. */
export function programStartedAnswer(key: string, title: string): string {
  return `Started program ${key} "${title}", found on your task, which now waits on it until it ends. End your turn: its end steers you once, and then read its result with ${appTool("tasks")} key ${key}. If it reaches its bound you hear that instead.`;
}

/** start_program's refusal of a change to a program this task did not start. */
export function notYourProgramRefusal(program: string | undefined): string {
  return `Nothing was changed. "${program}" is no program your task started; search with ${appTool("tasks")}.`;
}

function keyOf(record: Pick<TaskRecord, "key" | "id">): string {
  return record.key || record.id;
}
