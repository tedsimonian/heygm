import type { EventSeam } from "../eventSeam";
import type { HostCapabilities } from "../host";
import type { GmAgent } from "../orchestrator/gmAgent";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import type { AppDatabase } from "../storage/db";
import type { SettingsStore } from "../storage/settingsStore";
import type { TaskService } from "../tasks/taskService";
import type { RepoRegistry } from "../workspace/repoRegistry";
import { isObserveEnabled } from "./gate";
import { ObserveService } from "./observeService";

/**
 * Transcripts and decision observation in development builds, attached to the
 * core event seam.
 */
export function startHomeObserve({
  host,
  db,
  tasks,
  settings,
  repos,
  gm,
  helperTranscript,
  supervisor,
  eventSeam,
}: {
  host: Pick<HostCapabilities, "app">;
  db: AppDatabase;
  tasks: TaskService;
  settings: SettingsStore;
  repos: RepoRegistry;
  gm: Pick<GmAgent, "isBusy" | "modelRef" | "sessionFile">;
  helperTranscript: NonNullable<
    ConstructorParameters<typeof ObserveService>[0]["helperTranscript"]
  >;
  supervisor: Pick<StudioSupervisor, "cards">;
  eventSeam: Pick<EventSeam, "attachObserve">;
}): ObserveService {
  const observe = new ObserveService({
    enabled: isObserveEnabled({
      packaged: host.app.packaged,
      version: host.app.version,
      env: process.env,
    }),
    db,
    tasks,
    settings,
    repos,
    liveStatus: () => ({
      gmBusy: gm.isBusy(),
      gmModel: gm.modelRef(),
      gmSessionFile: gm.sessionFile(),
    }),
    helperTranscript,
    cardThreads: (sessionId) => supervisor.cards.observeThreads(sessionId),
  });
  eventSeam.attachObserve((event) => observe.onEvent(event));
  return observe;
}
