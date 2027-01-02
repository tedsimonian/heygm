import { join, sep } from "node:path";
import { LOCAL_DOOR_FOLDER } from "../shared/connection";
import { PHONE_DOOR_FOLDER } from "../shared/phoneLink";

/** The personal workspace's fleet-root name; the repo registry refuses it for anything else. */
export const PERSONAL_WORKSPACE_NAME = "personal";

/**
 * Where a task browser's download that holds a key stays whole for the
 * person, in the task's evidence folder (docs/task-browser.md, "A key in a
 * download"). Inside that folder it crosses with the task when the task
 * moves to another computer: a site shows many keys once, so a lost
 * original could not be had again.
 */
export const HELD_DOWNLOADS_DIR = ".held-downloads";

/**
 * Every app-scoped location under Electron's userData dir. Pi is pointed
 * exclusively at these paths - it never reads ~/.pi (docs/architecture.md
 * section 5).
 */
export type AppPaths = {
  userData: string;
  /** Provider credentials (0600) and custom model definitions. */
  authDir: string;
  authPath: string;
  modelsPath: string;
  /** The account-keyed store matrix: accounts/<providerId>/<accountId>/. */
  accountsDir: string;
  /**
   * The app's own sign-ins where projects live (git integration PR 1.2):
   * one 0700 directory per host, never the account vault's tree.
   */
  forgesDir: string;
  /**
   * Integrations' own settings (docs/integrations.md): one 0700 folder
   * written only by `IntegrationsService`; no sign-in is kept there.
   */
  integrationsDir: string;
  /**
   * Pairing (docs/devices.md): the home's key and the list of paired
   * devices, 0700 with every file 0600, written only by `DevicePairing`.
   */
  devicesDir: string;
  /**
   * The website sign-ins the person saved on this Mac for task browsers
   * (docs/task-browser.md, "Signed-in sites"): 0700, one 0600 file per site,
   * written only by `WebSignIns`.
   */
  webSignInsDir: string;
  /**
   * The person's private sites list for task browsers on every computer
   * (docs/task-browser.md, "Private sites"): one 0600 file, written only by
   * `PrivateSites`.
   */
  privateSitesFile: string;
  /** What the person allowed the playtester here (docs/playtest.md); it stays with this computer. */
  playtestFile: string;
  /** The silent trial of a stricter review rule: one JSON line per merge card (docs/review-trial.md). */
  reviewTrialFile: string;
  /** What the person asked to remember for their next games (docs/game-path.md). */
  gameMemoryFile: string;
  /** The games whose plan parts follow each other, on the person's own press (docs/game-path.md). */
  keepBuildingFile: string;
  /** How each round of a game's building went, counted when it ended (docs/game-path.md). */
  gameRoundsFile: string;
  /** Where each game's player messages come from, and how far each place was read (docs/game-path.md). */
  playerMailFile: string;
  /**
   * The freeze recorder's bounded record (docs/freeze-recorder.md): one
   * JSON line per main thread stall, written only by its watchdog thread.
   */
  freezeRecordPath: string;
  /**
   * The freeze recorder's per-version tally (docs/freeze-recorder.md, "The
   * per-version tally"): every stall of each installed version, written
   * only by the main thread.
   */
  freezeTallyPath: string;
  /**
   * The freeze recorder's minute pass record (docs/freeze-recorder.md, "The
   * minute pass's steps"): one JSON line per pass with each step's timing,
   * written only by its watchdog thread.
   */
  passRecordPath: string;
  /**
   * The freeze recorder's memory reading (docs/freeze-recorder.md, "The
   * memory reading"): one JSON line per reading of the main process's memory.
   */
  memoryRecordPath: string;
  /**
   * The panels' log (docs/personal-panels.md, "The panel log"): every line a
   * panel's code logs or prints and the host's own lines about panels,
   * appended only by `PanelLog`, moved aside to `panels.old.log` past its
   * bound.
   */
  panelLogPath: string;
  /**
   * The voice log (docs/architecture.md section 8, "Where speech runs"):
   * where this computer transcribes and what it read to decide, and each
   * failure of the speech library, the voice helper or a request. Never
   * audio or words; appended only by the main process's `PanelLog` for it,
   * moved aside to `voice.old.log` past its bound; never sent.
   */
  voiceLogPath: string;
  /** Each Claude sign-in renewal on this computer, newest last (`claudeRenewalRecord.ts`); never sent. */
  claudeRenewalRecordPath: string;
  /** Each failed try at a direct Mac copy's update on this computer, newest last (`macUpdateFailures.ts`); never sent. */
  updateFailureRecordPath: string;
  /** The call traces on the GM's computer (`callTrace.ts`), kept a week; never sent. */
  callTracesDir: string;
  /**
   * The task channel's keys (docs/axi-commands.md, "The channel"): 0700,
   * one 0600 file per task granted a command, emptied each time the app
   * opens and closes the channel, written only by `AxiChannel`.
   */
  taskChannelDir: string;
  /**
   * The app's git endpoint (docs/forge.md, "Studio git through the app"):
   * 0700, its keys in `keys/` (one 0600 file per task, emptied at each
   * open) and `created.json`, the branches each open task created through
   * it, written only by `GitEndpoint`.
   */
  gitEndpointDir: string;
  /**
   * The phone's door (docs/devices.md, "A phone that joins by its address"):
   * 0700, its loopback address and key in two 0600 files, emptied each time
   * the app opens and closes the door, written only by `PhoneDoor`. Its name
   * is `PHONE_DOOR_FOLDER`, where the phone's fixed command looks.
   */
  phoneDoorDir: string;
  /**
   * The local door (docs/connection.md, "The local door"): 0700, the
   * connection's loopback address, the pin of the door's own TLS key and a
   * key in three 0600 files, written each time the connection starts and removed when it
   * closes, only by the connection. The window on this computer reads them.
   */
  localDoorDir: string;
  /** Pi's agentDir: app-scoped config root, never ~/.pi/agent. */
  piAgentDir: string;
  /** Per-helper session dirs: helpers/<taskId>/sessions/. */
  helpersDir: string;
  /** Worktree-per-task area (decision D-8). */
  worktreesDir: string;
  /**
   * Retired worktrees awaiting deletion: moved here in one rename so a
   * settle never waits on deleting the tree; emptied in the background.
   */
  worktreeTrashDir: string;
  /**
   * Kept working files: a closed task's evidence, temporary folder and other
   * helper leftovers, moved here instead of deleted while the person keeps
   * them longer than a week (docs/task-retention.md, "Keeping working files
   * longer"). One folder per task key; never the task's record, and not the
   * kept running jobs' `kept/`.
   */
  keptFilesDir: string;
  /**
   * Warm working copies between tasks (the worktree pool): a closed task's
   * tree, saved and reset clean with its dependencies kept, parked here
   * until the next task on the same repository takes it. Same volume as
   * the worktrees area, so parking and taking one are renames.
   */
  worktreePoolDir: string;
  /** Same volume as the worktrees area, since a clone cannot cross disks (`workspace/worktreeSeeds.ts`). */
  worktreeSeedsDir: string;
  /**
   * The app-owned fleet root: the canonical home/index for every managed
   * repo. Clone/init create real directories here; adopt links an in-place
   * external repo from here.
   */
  fleetDir: string;
  /**
   * The personal workspace (talk-to-personalize Step 2): a git repo the app
   * seeds and keeps healthy, holding the person's personal extensions. It
   * sits in the fleet root so it is a project like any other, under a name
   * the repo registry reserves for it.
   */
  personalWorkspaceDir: string;
  /** Compiled personal-extension modules, content-addressed, served to panel frames. */
  personalCacheDir: string;
  /**
   * The files the person's own panels keep for their pages to show
   * (docs/personal-panels.md, "Files a panel shows"): a folder per panel.
   */
  panelFilesDir: string;
  /**
   * The installed plugins (one plugin vehicle, Phase A): one directory per
   * plugin the person consented to, pinned at install. The app writes it
   * only through the installer; nothing an installed plugin ships runs in
   * the core or the main process.
   */
  pluginsDir: string;
  /** Installs waiting on the person's consent card, one directory per plugin id. */
  pluginsStagingDir: string;
  /**
   * An installed panel's compiled graph, content-addressed like the personal
   * cache. The frame realm (Phase A item 4) serves it, as it does every panel.
   */
  installedCacheDir: string;
  /** The public list of shared panels and runbooks as last read, written only by `ListingIndex`. */
  listingsFile: string;
  /** The app-managed default local-only repo for repo-less tasks. */
  defaultWorkspaceDir: string;
  /** The GM agent's neutral cwd - never a project or worktree. */
  gmHomeDir: string;
  /** The GM agent's rolling session dir (person decision Q4). */
  gmSessionsDir: string;
  /** The Claude-served seat's own transcript copies and sidecars (W1 S6). */
  gmClaudeDir: string;
  /**
   * The Antigravity-served seat's own folder for the program (its
   * `--gemini-dir`): its custom agent, its tool server's config with the
   * key, and the program's own copy of the conversation.
   */
  gmAntigravityDir: string;
  /** The supervision session's neutral cwd (design B) - never a project. */
  supervisionHomeDir: string;
  supervisionSessionsDir: string;
  /** Full text spilled here when a message-length cap truncates it (capWithOverflow). */
  overflowDir: string;
  /** Message-owned copies of an accepted message's pictures (`src/core/attachments.ts`). */
  attachmentsDir: string;
  /**
   * The experimental knowledge collection (docs/knowledge.md): its own
   * database, opened only by an alpha or development build. A stable build
   * never opens, reads or deletes it.
   */
  knowledgeDir: string;
};

export function appPathsFor(userData: string): AppPaths {
  return {
    userData,
    authDir: join(userData, "auth"),
    authPath: join(userData, "auth", "auth.json"),
    modelsPath: join(userData, "auth", "models.json"),
    accountsDir: join(userData, "accounts"),
    forgesDir: join(userData, "forges"),
    integrationsDir: join(userData, "integrations"),
    devicesDir: join(userData, "devices"),
    webSignInsDir: join(userData, "web-sign-ins"),
    privateSitesFile: join(userData, "private-sites.json"),
    playtestFile: join(userData, "playtest.json"),
    reviewTrialFile: join(userData, "logs", "review-trial.jsonl"),
    gameMemoryFile: join(userData, "game-memory.json"),
    keepBuildingFile: join(userData, "keep-building.json"),
    gameRoundsFile: join(userData, "game-rounds.json"),
    playerMailFile: join(userData, "player-messages.json"),
    freezeRecordPath: join(userData, "freezes.jsonl"),
    freezeTallyPath: join(userData, "freeze-tally.json"),
    passRecordPath: join(userData, "minute-passes.jsonl"),
    memoryRecordPath: join(userData, "memory.jsonl"),
    panelLogPath: join(userData, "logs", "panels.log"),
    voiceLogPath: join(userData, "logs", "voice.log"),
    claudeRenewalRecordPath: join(userData, "logs", "claude-renewals.jsonl"),
    updateFailureRecordPath: join(userData, "logs", "update-failures.jsonl"),
    callTracesDir: join(userData, "logs", "call-traces"),
    taskChannelDir: join(userData, "task-channel"),
    gitEndpointDir: join(userData, "git-endpoint"),
    phoneDoorDir: join(userData, PHONE_DOOR_FOLDER),
    localDoorDir: join(userData, LOCAL_DOOR_FOLDER),
    piAgentDir: join(userData, "pi-agent"),
    helpersDir: join(userData, "helpers"),
    worktreesDir: join(userData, "worktrees"),
    worktreeTrashDir: join(userData, "worktree-trash"),
    keptFilesDir: join(userData, "kept-files"),
    worktreePoolDir: join(userData, "worktree-pool"),
    worktreeSeedsDir: join(userData, "worktree-seeds"),
    fleetDir: join(userData, "fleet"),
    personalWorkspaceDir: join(userData, "fleet", PERSONAL_WORKSPACE_NAME),
    personalCacheDir: join(userData, "cache", "personal"),
    panelFilesDir: join(userData, "panel-files"),
    pluginsDir: join(userData, "plugins"),
    pluginsStagingDir: join(userData, "plugins-staging"),
    installedCacheDir: join(userData, "cache", "installed"),
    listingsFile: join(userData, "cache", "listings.json"),
    defaultWorkspaceDir: join(userData, "default-workspace"),
    gmHomeDir: join(userData, "gm", "home"),
    gmSessionsDir: join(userData, "gm", "sessions"),
    gmClaudeDir: join(userData, "gm", "claude"),
    gmAntigravityDir: join(userData, "gm", "antigravity"),
    supervisionHomeDir: join(userData, "supervision", "home"),
    supervisionSessionsDir: join(userData, "supervision", "sessions"),
    overflowDir: join(userData, "overflow"),
    attachmentsDir: join(userData, "attachments"),
    knowledgeDir: join(userData, "knowledge"),
  };
}

// These declarations use relative paths so another record nested in the app
// folder (a move or a standby copy) cannot inherit the live record's reach.
const local = appPathsFor(".");

export function readableAppPath(path: string): boolean {
  const [top, ...rest] = path.split(sep);
  if (top === "work") return readableWorkPath(rest.join(sep));
  return (
    path === local.updateFailureRecordPath ||
    path === "gm.db" ||
    path === "gm.db-wal" ||
    path === "gm.db-shm" ||
    top === local.fleetDir ||
    readableWorkingData(top, rest, local.helpersDir)
  );
}

export function readableWorkPath(path: string): boolean {
  const [top, ...rest] = path.split(sep);
  return readableWorkingData(top, rest, "tasks");
}

function readableWorkingData(top: string | undefined, rest: string[], tasks: string): boolean {
  if (top === local.worktreesDir || top === local.defaultWorkspaceDir) return true;
  const kept = top === local.keptFilesDir;
  if (!kept && top !== tasks) return false;
  // A download kept whole for the person, whose key no helper is given. A
  // closed task's kept evidence may be named evidence-2, so no parent is asked.
  if (rest.some((part) => part.toLowerCase() === HELD_DOWNLOADS_DIR)) return false;
  if (kept) return true;
  // An Antigravity session has a link to the account token, a hard link on Windows.
  return !(rest[1]?.toLowerCase() === "sessions" && rest[2]?.toLowerCase() === "antigravity");
}

/** Every folder the GM's conversations are saved in, on every model it ran on, but the ones Antigravity keeps. */
export function gmConversationDirs(
  paths: Pick<AppPaths, "gmSessionsDir" | "gmClaudeDir" | "supervisionSessionsDir">,
): string[] {
  return [paths.gmSessionsDir, paths.gmClaudeDir, paths.supervisionSessionsDir];
}

export function helperSessionsDir(paths: Pick<AppPaths, "helpersDir">, taskId: string): string {
  return join(paths.helpersDir, taskId, "sessions");
}

/** The name of a task's kept person's words in its folder (`helperPersonWordsFile`). */
export const PERSON_WORDS_FILE = "person-words.json";
/** The file the reader writes a task's next words to before they replace them whole (`keepWords`, `studioTranscript.ts`). */
export const PERSON_WORDS_NEXT_FILE = `${PERSON_WORDS_FILE}.next`;

/**
 * The person's words the merge question last read from a task's sessions, with the revision of
 * the files and record they were read at (`StudioTranscripts.personSent`):
 * `helpers/<taskId>/person-words.json`, 0600. The app derives it and reads it again whenever a
 * session moves, so it goes with the task's leftover files and is never kept longer
 * (`NEVER_KEPT_PARTS`).
 */
export function helperPersonWordsFile(paths: Pick<AppPaths, "helpersDir">, taskId: string): string {
  return join(paths.helpersDir, taskId, PERSON_WORDS_FILE);
}

/**
 * The host's copies of the pictures a helper's cards show (card pictures,
 * phase 2): `helpers/<taskId>/cards/`, served by the frame scheme's
 * `images` host. It lives and dies with the task's folder: the removal of a
 * closed task's leftover files keeps it (`tasks/closedTaskFiles.ts`), and
 * only the Settings purge takes it.
 */
export function helperCardPicturesDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "cards");
}

/**
 * A helper's evidence folder: `helpers/<taskId>/evidence/`, on this
 * machine and outside every project. Pictures, transcripts and logs the
 * helper gathers live here, never in its working copy, so none of it can
 * be committed; a card may show a picture from it by absolute path, and
 * keeps its own copy. It goes a week after the task closes, unless live
 * work still builds on the task (`tasks/closedTaskFiles.ts`).
 */
export function helperEvidenceDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "evidence");
}

/**
 * A task's temporary folder: `helpers/<taskId>/temp/`, beside evidence.
 * Bulk working material goes here. The app removes a folder it provisioned
 * when the task closes; evidence keeps its own week (`tasks/taskTemp.ts`).
 */
export function helperTempDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "temp");
}

/**
 * The working folder of an unsafe data reader with no project:
 * `helpers/<taskId>/reader/`, made empty when it starts. It holds none
 * of the default workspace's files, which other tasks' work leaves there,
 * and goes with the task's other leftover files (`tasks/closedTaskFiles.ts`).
 */
export function helperReaderDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "reader");
}

/**
 * The verified copies of the files a task's reports hand on:
 * `helpers/<taskId>/handover-out/`, each 0600, kept past the task's close
 * for every steer that hands them, and removed with its other leftover files
 * a week on, or later while live work builds on it (`tasks/closedTaskFiles.ts`).
 */
export function helperHandoverDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "handover-out");
}

/**
 * What the home keeps about a helper's conversation held on a computer that
 * runs work (src/core/placed/): `helpers/<taskId>/placed/`, with the answer
 * to every callback it asked (`calls.jsonl`), change ids synced before their
 * effects (`begun.jsonl`), and the newest event the home keeps (`state.json`).
 */
export function helperPlacedDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "placed");
}

/** Author-editable card bodies, separate from host picture copies and evidence. */
export function helperCardBodiesDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "card-bodies");
}

/**
 * The cards a helper's brief hands it from the tasks its work is grounded
 * in or was discovered from: `helpers/<taskId>/source-cards/`,
 * one whole card body per source task, written when the brief is minted and
 * named in it, so the brief carries a path instead of the card's HTML.
 */
export function helperSourceCardsDir(paths: AppPaths, taskId: string): string {
  return join(paths.helpersDir, taskId, "source-cards");
}
