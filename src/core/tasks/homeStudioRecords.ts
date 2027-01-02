import { ROUTED_SEARCH } from "@shared/webSearch";
import { createHelperTranscriptResolver } from "../observe/transcriptSource";
import { type AppPaths, helperPersonWordsFile, helperSessionsDir } from "../paths";
import type { AccountVault } from "../pi/accountVault";
import { GENERATE_IMAGE_TOOL_NAME } from "../pi/generateImageTool";
import { HELPER_TOOLS } from "../pi/helperTaskTools";
import { claudeStoreDirOf } from "../quota/homeQuota";
import { StudioActions } from "./studioActions";
import { StudioTranscripts } from "./studioTranscript";
import { TaskTimeline, type TaskTimelineOptions } from "./taskTimeline";

/**
 * What each helper did, read from its kept sessions: the transcript a task
 * names, the record's Activity, its timeline and the Helper tab's
 * transcripts all read the same files.
 */
export function startHomeStudioRecords({
  paths,
  vault,
  tasks,
  cards,
  modelLabel,
}: {
  paths: AppPaths;
  vault: AccountVault;
  tasks: TaskTimelineOptions["tasks"];
  cards: NonNullable<TaskTimelineOptions["cards"]>;
  modelLabel: NonNullable<TaskTimelineOptions["modelLabel"]>;
}) {
  const recordDirOf = (taskId: string) => helperSessionsDir(paths, taskId);
  // A helper's transcript is its task's record: Pi's is the session file
  // itself, Claude's the app's copy under the session id the row holds,
  // else the client's own file in the account's store.
  const helperTranscript = createHelperTranscriptResolver({
    recordDirOf,
    backendOf: (accountId) => vault.backendIdOf(accountId),
    configDirOf: (accountId) => {
      try {
        return claudeStoreDirOf(vault, accountId);
      } catch {
        return undefined;
      }
    },
  });
  const studioActions = new StudioActions({
    recordDirOf,
    currentSession: (record) => helperTranscript(record).path,
    appTools: helperAppTools(),
  });
  const timeline = new TaskTimeline({
    tasks,
    modelLabel,
    cards,
    actions: (record) => studioActions.sourced(record),
  });
  const studioTranscripts = new StudioTranscripts({
    recordDirOf,
    currentSession: (record) => helperTranscript(record).path,
    keptWordsOf: (taskId) => helperPersonWordsFile(paths, taskId),
  });
  return { helperTranscript, studioActions, timeline, studioTranscripts };
}

/**
 * The helper tools whose calls are already the task's events, so the
 * Activity reader skips them. The routed `web_search` and `generate_image`
 * keep no task event of their own, so each reads as the helper's action
 * once it is answered.
 */
export function helperAppTools(): ReadonlySet<string> {
  return new Set(
    HELPER_TOOLS.map((tool) => tool.name).filter(
      (name) => name !== ROUTED_SEARCH.tool && name !== GENERATE_IMAGE_TOOL_NAME,
    ),
  );
}
