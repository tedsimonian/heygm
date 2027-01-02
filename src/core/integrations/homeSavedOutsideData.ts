import type { GmAgent } from "../orchestrator/gmAgent";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import { TICK_PERIOD_MS, type Ticker } from "../orchestrator/ticker";
import type { PanelOutsideData } from "../personal/panelOutsideData";
import type { PlacedSessions } from "../placed/placedSessions";
import type { InboxStore } from "../storage/inboxStore";
import type { ScheduleStore } from "../storage/scheduleStore";
import type { SettingsStore } from "../storage/settingsStore";
import type { TaskService } from "../tasks/taskService";
import { GM_READER } from "./outsideReads";
import { SavedOutsideData, type SavedOutsideDataOptions } from "./savedOutsideData";
import type { IntegrationsService } from "./service";

export function startHomeSavedOutsideData({
  paths,
  outsideReads,
  panelOutside,
  tasks,
  integrations,
  claudeLoginFolders,
  settings,
  gm,
  supervisor,
  placed,
  setAside,
  scheduleStore,
  inbox,
  ticker,
}: {
  paths: SavedOutsideDataOptions["paths"];
  outsideReads: SavedOutsideDataOptions["reads"];
  panelOutside: PanelOutsideData;
  tasks: Pick<TaskService, "get" | "list" | "withLeftCopies">;
  integrations: Pick<IntegrationsService, "kept" | "legacyCalls">;
  claudeLoginFolders: SavedOutsideDataOptions["claudeConfigDirs"];
  settings: Pick<SettingsStore, "getGmClaudeSession" | "getGmSessionFile">;
  gm: Pick<GmAgent, "conversationBusy" | "releaseConversation" | "conversationHeld">;
  supervisor: Pick<StudioSupervisor, "sessions">;
  placed: Pick<PlacedSessions, "deleteOutside">;
  setAside: SavedOutsideDataOptions["setAside"];
  scheduleStore: Pick<ScheduleStore, "rewriteRuns">;
  inbox: Pick<InboxStore, "rewritePending">;
  ticker: Pick<Ticker, "now" | "register">;
}): SavedOutsideData {
  // Words from outside go once past their days, or now on the person's delete or Google's removal
  // (docs/task-retention.md, "Words from outside"); a conversation is rewritten only between turns.
  const savedOutsideData = new SavedOutsideData({
    paths,
    reads: outsideReads,
    panels: panelOutside,
    task: (id) => tasks.get(id),
    tasksWithLeftCopies: () => tasks.withLeftCopies(),
    tasks: () => tasks.list(),
    kept: () => integrations.kept(),
    legacy: () => integrations.legacyCalls(),
    claudeConfigDirs: claudeLoginFolders,
    gmClaudeSessions: () => {
      const current = settings.getGmClaudeSession();
      return current ? [current] : [];
    },
    gmSessionFile: () => settings.getGmSessionFile() ?? undefined,
    conversations: {
      busy: (reader) =>
        reader === GM_READER ? gm.conversationBusy() : supervisor.sessions.conversationBusy(reader),
      release: (reader) =>
        reader === GM_READER
          ? gm.releaseConversation()
          : supervisor.sessions.releaseConversation(reader),
      held: (reader) =>
        reader === GM_READER ? gm.conversationHeld() : supervisor.sessions.conversationHeld(reader),
    },
    // A helper on a computer that runs work: replaced there, by that computer.
    placed: (record, due, files, filesOnly) => placed.deleteOutside(record, due, files, filesOnly),
    runs: { rewrite: (scrub) => scheduleStore.rewriteRuns(scrub) },
    inbox: { rewrite: (scrub) => inbox.rewritePending(scrub) },
    setAside,
    now: ticker.now,
    log: (line) => console.warn(`[heygm] ${line}`),
  });
  ticker.register("outside-data", TICK_PERIOD_MS, () => savedOutsideData.sweep());
  return savedOutsideData;
}
