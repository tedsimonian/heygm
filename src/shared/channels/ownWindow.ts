import { z } from "zod";
import { savedKeymapSchema } from "../keymap";
import {
  localYesAnswerSchema,
  localYesAskSchema,
  localYesStateSchema,
  localYesWorkStateSchema,
} from "../localYes";
import {
  dockPresenceSchema,
  ownWindowAnswerSchema,
  ownWindowAskedSchema,
  updateAskedSchema,
} from "../ownWindow";
import { updateInstallOptionsSchema, updateLetGoSchema, updateWorkSchema } from "../update";
import { type ChannelDeclaration, okSchema } from "./common";

/** A built-in runbook's read-only copy, or the folder of the person's own. */
export const runbookFolderRequestSchema = z.discriminatedUnion("kind", [
  z.strictObject({ kind: z.literal("personal") }),
  z.strictObject({ kind: z.literal("builtin"), id: z.string().min(1) }),
]);

/** One step of the hold a window keeps on the studio's saved work while it installs an update. */
export const updateHoldStepSchema = z.enum(["save", "later", "release", "replaced", "status"]);
export type UpdateHoldStep = z.infer<typeof updateHoldStepSchema>;

export const updateHoldSchema = z.strictObject({
  /** The studio's running work is saved and held for this window's update. */
  saved: z.boolean(),
  /** What the studio's work is doing around the update, as the update notice shows it. */
  work: updateWorkSchema.optional(),
  /** Sent only by an older GM (`updateLetGoSchema`), read as Update later. */
  letGo: updateLetGoSchema.optional(),
});
export type UpdateHold = z.infer<typeof updateHoldSchema>;

/**
 * What this computer's own window asks its GM, and nothing else
 * may (docs/run.md, "The window opened beside it"): the GM keeps
 * the settings, the records and the studio, and only this computer's window
 * touches the desktop. Each is the same rule applied once more, for a
 * GM a command started in another program.
 */
export const ownWindowChannels = {
  /**
   * This computer's window is open and takes what its GM asks of it
   * (`gm:own-window:ask`), until its connection drops.
   */
  "gm:own-window:here": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([]),
    response: okSchema,
  },
  "gm:own-window:answer": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([ownWindowAskedSchema.shape.id, ownWindowAnswerSchema]),
    response: okSchema,
  },
  /**
   * The value of one Copy value the GM asked its window to write
   * (`window-secret-copy.md`), taken once by its token. Answered only to the
   * connection that said it is this computer's own window, and only to that
   * window's program, never its page (`PROGRAM_ONLY_CHANNELS`).
   */
  "gm:own-window:secret-copy": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([z.string().min(1).max(64)]),
    response: z.strictObject({ value: z.base64() }),
  },
  /** The window came to the front: a stale reading of the plan's allowance is read again. */
  "gm:own-window:focused": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([]),
    response: okSchema,
  },
  /** The window asked the system about the microphone with dictation on: the first hold to talk is recorded. */
  "gm:voice:primed": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([]),
    response: okSchema,
  },
  /** The keys the person changed, which this computer's window installs (docs/keyboard.md). */
  "gm:settings:keys:get": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([]),
    response: z.strictObject({ saved: savedKeymapSchema, unreadable: z.boolean() }),
  },
  "gm:settings:keys:set": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([savedKeymapSchema]),
    response: okSchema,
  },
  /**
   * A runbook's folder on the GM's computer, made ready for the
   * window there to open: its path means nothing on another computer.
   */
  "gm:runbooks:folder": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([runbookFolderRequestSchema]),
    response: z.string().min(1),
  },
  /**
   * The hold a window keeps on the studio's saved work while it installs an
   * update for a GM a command started (docs/alpha.md, "Saving work
   * before an update"): `save` stops running work where nothing is lost
   * and answers once it is saved or let go, `later` lets it go, `release`
   * carries the work on when nothing replaced the copy, and `replaced`
   * ends that GM with its work still saved, for the new copy to
   * resume. The hold ends when the window's connection drops. `now`, sent
   * only by an older window, saves as without it.
   */
  "gm:update:hold": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([updateHoldStepSchema, updateInstallOptionsSchema.optional()]),
    response: updateHoldSchema,
  },
  /**
   * The yes at this computer (docs/managed-policy.md, "A yes on this
   * computer"): its asks and the yeses standing, which only the person at
   * this computer answers in its window. A command never reaches them
   * (`PERSON_HERE_CHANNELS`); a computer with no screen answers with
   * `work allow`.
   */
  "gm:local-yes:get": {
    effect: "read",
    surface: "core",
    reach: "home",
    request: z.tuple([]),
    response: localYesStateSchema,
  },
  "gm:local-yes:answer": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([localYesAskSchema.shape.id, localYesAnswerSchema]),
    response: localYesStateSchema,
  },
  /** Ends the yeses standing early: one device's by its name, or every one. */
  "gm:local-yes:end": {
    effect: "change",
    surface: "core",
    reach: "home",
    request: z.tuple([localYesAskSchema.shape.device.optional()]),
    response: localYesStateSchema,
  },
  /**
   * The same, for the work this computer runs for another GM: its
   * window reads and answers that run's yes through the run's own door.
   */
  "gm:local-yes:work-get": {
    effect: "read",
    surface: "host",
    request: z.tuple([]),
    response: localYesWorkStateSchema,
  },
  "gm:local-yes:work-answer": {
    effect: "change",
    surface: "host",
    request: z.tuple([localYesAskSchema.shape.id, localYesAnswerSchema]),
    response: localYesWorkStateSchema,
  },
  "gm:local-yes:work-end": {
    effect: "change",
    surface: "host",
    request: z.tuple([localYesAskSchema.shape.device.optional()]),
    response: localYesWorkStateSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;

export const ownWindowPushes = {
  // The yes at this computer, whole, after every change; a view never shows another computer's.
  "gm:local-yes": { payload: localYesStateSchema, surface: "core" },
  // The yes of the work this computer runs, whole, after every change its window reads.
  "gm:local-yes:work": { payload: localYesWorkStateSchema, surface: "host" },
  // One thing a GM a command started asks of the window opened
  // beside it; the window answers with `gm:own-window:answer`.
  "gm:own-window:ask": { payload: ownWindowAskedSchema, surface: "core" },
  // Show in Dock, after every change: the GM keeps it and this
  // computer's window applies it to its own program.
  "gm:presence:dock": { payload: dockPresenceSchema, surface: "core" },
  // A paired view started this computer's own update (`home-update.md`):
  // the window opens its update notice, says who asked, and follows it, so
  // someone at this computer can still choose Update later. A Mac that
  // controls this one never hands it on to its own windows.
  "gm:update:asked": { payload: updateAskedSchema, surface: "core" },
} as const;
