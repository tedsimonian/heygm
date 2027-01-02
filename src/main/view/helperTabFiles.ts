import { contractChange, listsChange } from "@core/connection/contractChanges";
import { CONNECTION_MAX_FRAME_BYTES } from "@shared/connection";

/** Pictures and files from a task's Helper tab box (`helper-tab-files.md`). */
export const HELPER_TAB_FILES = contractChange("helper-tab-files");
const PICTURE_SETS = contractChange("message-picture-sets");
const ANY_FILES = contractChange("message-any-files");

/**
 * Whether a Helper tab line carries what a home without the change loses: it drops the files
 * and refuses a line of pictures alone. The line is refused here instead, so the box keeps it.
 */
export function helperFilesUnheard(
  channel: string,
  rawArgs: unknown[],
  homeChanges: readonly string[] | null,
): boolean {
  if (channel !== "gm:task:steer") return false;
  const words = typeof rawArgs[1] === "string" ? rawArgs[1].trim() : "";
  const more = (rawArgs[2] ?? {}) as {
    notes?: unknown[];
    images?: unknown[];
    files?: unknown[];
    attachedFiles?: unknown[];
  };
  if (more.attachedFiles?.length && !listsChange(homeChanges, ANY_FILES)) return true;
  if (listsChange(homeChanges, HELPER_TAB_FILES)) return false;
  if (more.files?.length) return true;
  return !words && !more.notes?.length && Boolean(more.images?.length);
}

/** Room the link's request envelope takes around a line's arguments in one frame. */
const ENVELOPE_BYTES = 64 * 1024;

/**
 * Whether a Helper tab line is longer than one frame of the link to the home: sent, it would
 * close the link and lose the line. A home that lists `message-picture-sets` receives long
 * `gm:task:steer` requests in staged frames (`stagedText.ts`), so only older homes need this guard.
 */
export function helperLineTooLong(
  channel: string,
  rawArgs: unknown[],
  homeChanges: readonly string[] | null,
): boolean {
  if (channel !== "gm:task:steer") return false;
  if (listsChange(homeChanges, PICTURE_SETS)) return false;
  return (
    Buffer.byteLength(JSON.stringify(rawArgs), "utf8") > CONNECTION_MAX_FRAME_BYTES - ENVELOPE_BYTES
  );
}
