import type { StudioGrouping } from "@shared/preferences";

/**
 * Grouping the studio animation (docs/studio-stage.md, "Grouping the studio"; the
 * person's answers on earlier tasks): which group each helper
 * sits in while Appearance groups the studio by project or not at all. Pure,
 * so the desktop's stage and the phone's scene, which replays this rule's
 * own readings (scripts/generate-phone-scene.ts), read one rule.
 *
 * - A helper whose computer is away (out of reach, updating, connecting
 *   or removed) stays in that computer's frozen group, whatever the grouping.
 * - With no grouping, every other helper sits on the GM's ring.
 * - By project, the built-in projects, Scratch and the app's own workspace,
 *   always sit with the GM.
 * - So does the middle project: the only project of the person's own with
 *   studio, else the focused one, else none.
 * - Every other helper sits in its project's group.
 * - A helper whose project nothing names yet keeps its computer's group.
 *   The stage names a starting helper's project from its start's change,
 *   ahead of its board row; an older core's change names none.
 */

/** The GM's own ring, as the stage names it. */
export const HOME_GROUP = "home";
/** A project group's id is this, then the project's id: never a computer's id. */
export const PROJECT_GROUP = "project:";

export type GroupProject = {
  id: string;
  name: string;
  /** Scratch (no repository) or the app's own workspace (a `personal` repository). */
  builtIn: boolean;
};

export type StudioGroupingInput = {
  grouping: StudioGrouping;
  /** The board's projects, in its order. */
  projects: readonly GroupProject[];
  projectOf: (taskId: string) => string | undefined;
  /** The project the window or phone is focused on; null is All projects. */
  focus: string | null;
};

/** A helper on the stage: the computer it runs on, and whether that computer is away. */
export type GroupStudio = { id: string; computer: string; away: boolean };

/** What grouping by project, or not at all, settled for one roster. */
export type GroupPlan = {
  /** Every helper in reach on the GM's ring (`none`), or each by its project. */
  none: boolean;
  /** The project that sits at the GM's own table, or none. */
  middle: string | null;
  /** The project groups that hold studio, in the board's order. */
  groups: Array<{ id: string; name: string }>;
};

/** Whether a project from the board is one of the built-in ones. */
export function builtInProject(project: { repo: { kind?: string } | null }): boolean {
  return project.repo === null || project.repo.kind === "personal";
}

/**
 * The plan for this roster, or null for grouping by computer: the choice is
 * by computer, or by project while the board names no projects yet (an older
 * home, or before the first board arrives). No grouping needs no board.
 */
export function groupPlanOf(
  input: StudioGroupingInput | null,
  studio: readonly GroupStudio[],
): GroupPlan | null {
  if (input?.grouping === "none") return { none: true, middle: null, groups: [] };
  if (input?.grouping !== "project" || input.projects.length === 0) return null;
  const byId = new Map(input.projects.map((project) => [project.id, project]));
  const placed = studio.filter((cm) => !cm.away);
  const own = new Set<string>();
  for (const cm of placed) {
    const project = byId.get(input.projectOf(cm.id) ?? "");
    if (project && !project.builtIn) own.add(project.id);
  }
  const focused = input.focus === null ? undefined : byId.get(input.focus);
  const middle =
    own.size === 1 ? ([...own][0] ?? null) : focused && !focused.builtIn ? focused.id : null;
  return {
    none: false,
    middle,
    groups: input.projects
      .filter((project) => own.has(project.id) && project.id !== middle)
      .map((project) => ({ id: PROJECT_GROUP + project.id, name: project.name })),
  };
}

/** The group a helper sits in under `plan`; by project, a project the board does not name keeps its computer. */
export function groupOf(plan: GroupPlan, input: StudioGroupingInput, cm: GroupStudio): string {
  if (cm.away) return cm.computer;
  if (plan.none) return HOME_GROUP;
  const projectId = input.projectOf(cm.id);
  const project = input.projects.find((p) => p.id === projectId);
  if (!project) return cm.computer;
  return project.builtIn || project.id === plan.middle ? HOME_GROUP : PROJECT_GROUP + project.id;
}
