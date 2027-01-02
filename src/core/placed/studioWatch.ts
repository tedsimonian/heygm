import type { LoadSnapshot } from "@shared/load";
import { hostPlatform } from "../platform";
import { startStudioGroups, studioCeilingBytes } from "../studioGroups";
import { StudioMemory } from "./studioMemory";
import { startWindowsStudio } from "./windowsStudio";

/**
 * Starts the studio's memory ceiling and its watch for one computer's line: on
 * Linux the person's systemd groups (./studioMemory.ts), on Windows one studio
 * job (./windowsStudio.ts). A launch whose resources are stand-ins (a journey)
 * touches neither: its programs start as part 1 alone starts them. The run
 * that starts it calls `stop` as it ends, so the watch's timer never outlives
 * that run; the groups and the studio job stay, as systemd and Windows keep
 * them past the app.
 */
export function startStudioWatch(options: {
  isolated?: boolean;
  /** Where Windows' studio job saves its task jobs for the next run (./windowsStudio.ts). */
  studioFile: string;
}): {
  studio: () => LoadSnapshot["studio"];
  ceiling: () => number | undefined;
  stop: () => void;
} {
  const none = { studio: () => undefined, ceiling: () => undefined, stop: () => undefined };
  if (options.isolated) return none;
  if (hostPlatform() === "win32") return startWindowsStudio(options.studioFile) ?? none;
  void startStudioGroups();
  const watch = new StudioMemory();
  const stop = watch.start();
  return { studio: () => watch.reading(), ceiling: studioCeilingBytes, stop };
}
