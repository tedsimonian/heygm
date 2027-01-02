import { z } from "zod";

/**
 * The first launch (person decisions 2026-09-19; docs/first-launch.md).
 *
 * Nothing here is a first-run FLAG. The gate - the stage saying "connect a
 * subscription to begin" with the input disabled - is derived from the same
 * model pool the GM's own pre-flight reads: it is open exactly while
 * no model could answer the GM, on a fresh install and again if the last
 * such account is ever removed. The record remembers only moments that
 * happen once: committed welcome creation, the person's first turn, which
 * ends the first-run placeholder, each helper state word taught, the
 * first task of the person's that finished, the third of their
 * helpers that finished, and their first helper's start. Delivery eligibility is durable; it never
 * substitutes for the derived gate.
 */
export const firstRunRecordSchema = z.object({
  /** New profiles: committed welcome creation. Legacy values recorded wake scheduling, not viewing. */
  welcomedAt: z.number().nullable(),
  /** Durable delivery eligibility; absent on legacy profiles, which are skipped. */
  welcomeState: z.enum(["uninitialized", "pending", "skipped", "consumed"]).optional(),
  /** Typed stage-greeting state for new profiles greeted on the empty stage instead of a welcome card. */
  greetingState: z.enum(["stage"]).optional(),
  /** Identity of the once-only introduction, retained after dismissal or cleanup. */
  welcomeCardId: z.string().optional(),
  /** When the person's first turn was accepted; null = not yet. */
  firstTurnAt: z.number().nullable(),
  /**
   * When each helper state word ("Working", "Idle") was shown in full to a
   * new person (docs/first-launch.md "The helper's state words"); null =
   * not yet taught. Absent until the core first reads the record, which marks
   * a profile that already has studio history as taught.
   */
  workingWordAt: z.number().nullable().optional(),
  idleWordAt: z.number().nullable().optional(),
  /**
   * When a task of the person's first closed done; absent = not yet.
   * Recorded once, at the first read that finds one, never cleared. Nothing
   * in this version reads it: it stays for a view on an older version,
   * which still shows the create-your-own-panel slot from it.
   */
  firstTaskDoneAt: z.number().optional(),
  /**
   * When the third of the person's helpers finished its task, which
   * shows the create-your-own-panel slot (docs/first-launch.md); absent =
   * not yet. Recorded once, at the first read that finds three, never cleared.
   */
  thirdHelperDoneAt: z.number().optional(),
  /**
   * When a new person's first helper started (docs/first-launch.md "The
   * first helper's note"); null = not yet. Absent until the core first
   * reads the record, which marks a profile that already has studio history
   * as past it. Recorded once, at that first start, never cleared.
   */
  firstHelperAt: z.number().nullable().optional(),
  /** The note that start presented, when the profile had the welcome; kept after it is put away. */
  firstHelperNoteId: z.string().optional(),
  /** The first helper's task whose first on-stage card lets the note step aside; cleared once decided. */
  firstHelperTaskId: z.string().optional(),
});
export type FirstRunRecord = z.infer<typeof firstRunRecordSchema>;

export const EMPTY_FIRST_RUN: FirstRunRecord = { welcomedAt: null, firstTurnAt: null };

/**
 * The custom connection the GM was chosen on, while the gate is open
 * only because its saved checks no longer count - checks an earlier version
 * made (docs/saved-data-compatibility.md). The gate names it and asks for its
 * one fresh check in place, instead of a subscription.
 */
export const freshCheckSchema = z.object({
  accountId: z.string(),
  label: z.string(),
  /** The models the fresh check covers, in the connection's order. */
  models: z.array(z.string()),
});
export type FreshCheck = z.infer<typeof freshCheckSchema>;

export const firstRunViewSchema = firstRunRecordSchema.extend({
  /** True while no model can answer the GM: the stage carries the gate. */
  gateOpen: z.boolean(),
  /** Only while the gate is open: the connection whose fresh check would close it. */
  freshCheck: freshCheckSchema.optional(),
  /**
   * Only while the gate is open and nothing was done here: no turn, no saved
   * sign-in or connection, no ask, task, card or project. A home that added
   * this computer by its address may then take it over in place.
   */
  untouched: z.literal(true).optional(),
});
export type FirstRunView = z.infer<typeof firstRunViewSchema>;

/** The two helper colors that carry a taught word. */
export const studioWordSchema = z.enum(["working", "idle"]);
export type StudioWord = z.infer<typeof studioWordSchema>;

export function isFirstRunHint(view: Pick<FirstRunView, "welcomedAt" | "firstTurnAt">): boolean {
  return view.welcomedAt !== null && view.firstTurnAt === null;
}

/**
 * Whether the empty stage shows the first-run greeting (an earlier task;
 * docs/first-launch.md): only for a profile greeted by the stage, while the
 * gate is closed, no person turn has been accepted, and no card is up.
 */
export function showsStageGreeting(
  view: Pick<FirstRunView, "gateOpen" | "greetingState" | "firstTurnAt"> | null | undefined,
  cardUp: boolean,
): boolean {
  return (
    view != null &&
    !view.gateOpen &&
    view.greetingState === "stage" &&
    view.firstTurnAt === null &&
    !cardUp
  );
}
