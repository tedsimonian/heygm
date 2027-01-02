import { join } from "node:path";
import { deviceLabel } from "@shared/devices";
import { settingFrom } from "@shared/envSettings";
import { installSshHostName, type KnownForgeHost } from "@shared/forge";
import { speakChoice } from "@shared/i18n/start";
import { parseOfferingKey } from "@shared/modelSlots";
import { runAntigravityMultiAccount, runComingSoonProviders } from "@shared/providers";
import type { ComputerSignIns } from "@shared/signIns";
import { BOARD_RECENT_MS } from "@shared/tasks";
import { closeInterruptedSetups } from "./accounts/clientSetup";
import { startHomeAccountCards } from "./accounts/homeAccountCards";
import { startHomeAccountUpkeep } from "./accounts/homeAccountUpkeep";
import { initAttachmentsDir } from "./attachments";
import { afterDueTimers, recoverAtBoot, sweepAtBoot } from "./bootRecovery";
import { startHomeBrowsers } from "./browser/homeBrowsers";
import { openTaskChannel } from "./browser/homeTaskBrowsers";
import { openHomeCalls } from "./call/homeCalls";
import { homeCallCardDoors } from "./call/homeCardActs";
import { startHomeCardLinks } from "./cardLinks/homeCardLinks";
import { readClaudeWorkSettings, resolvePlacedClaudePolicyFixture } from "./claude/claudeAccess";
import { claudeStudioMode } from "./claude/claudePermissionMode";
import type { Computer, SignInsNow } from "./computers/computers";
import { FOLDER_BUNDLE_CHANGE, folderComputersOf } from "./computers/folders";
import { startHomeComputerPort } from "./computers/homeComputerPort";
import type { CoreServiceOptions, CoreServices } from "./coreServices";
import { startHomeQuestions } from "./decisions/homeQuestions";
import { startCorrections } from "./decisions/startCorrections";
import { startTaskTagger } from "./decisions/taskTagger";
import { ownComputerName } from "./devices/computerName";
import { homeDeviceServices, startHomeDevices } from "./devices/homeDevices";
import { PersonPlaces } from "./devices/personPlaces";
import { homeSourceOf, starterBuild } from "./devices/sourceArchive";
import { createEventSeam } from "./eventSeam";
import type { CoreEventSink } from "./events";
import { startHomeFeedback } from "./feedback/feedbackHost";
import { homeCardFileReads } from "./files/cardFileReads";
import { startHomeFiles } from "./files/homeFiles";
import { startFirstLaunch } from "./firstLaunch";
import { bringOlderNames } from "./folderMove/olderNames";
import { startHomeForges } from "./forge/homeForges";
import { startHomeSignIns } from "./forge/signInValues";
import { startHomeFreezeRecorder } from "./freeze/homeRecorder";
import { GameEditors } from "./game/gameEditors";
import { startHomeGames } from "./game/homeGames";
import { startHomePlayerMail } from "./game/homePlayerMail";
import { startHomeAccounts } from "./homeAccountStartup";
import { startHomeNotifier } from "./homeNotifier";
import { attachHomeProjectGit, homeProjectWorkspace, openHomeProjectGit } from "./homeProjectGit";
import { startHomeProjects } from "./homeProjects";
import { openHomeHooks } from "./hooks/openHomeHooks";
import type { HostCapabilities } from "./host";
import { captureLoginPath } from "./hostEnv";
import { HomeImages } from "./image/homeImages";
import { OPENROUTER_PICTURE } from "./image/imageService";
import { directionYeses } from "./integrations/directionYeses";
import { startHomeIntegrations } from "./integrations/homeIntegrations";
import { startHomeSavedOutsideData } from "./integrations/homeSavedOutsideData";
import { type KeysReady, keysReadyGate } from "./integrations/keysReady";
import { startHomeKnowledge } from "./knowledge/homeKnowledge";
import { SETTINGS_READ_GAP_TICKS } from "./models/accountStore";
import { startHomeObserve } from "./observe/homeObserve";
import { CardDrafts } from "./orchestrator/cardDrafts";
import type { GmAgent } from "./orchestrator/gmAgent";
import { startHomeAsks } from "./orchestrator/homeAsks";
import { startHomeAutomation } from "./orchestrator/homeAutomation";
import { startHomeChangeDelivery } from "./orchestrator/homeChangeDelivery";
import { startHomeGm } from "./orchestrator/homeGm";
import { openHomeInbox, recoverHomeInbox } from "./orchestrator/homeInbox";
import { startHomeJobs } from "./orchestrator/homeJobs";
import { startHomeSeat } from "./orchestrator/homeSeat";
import { startHomeStudio } from "./orchestrator/homeStudio";
import { openHomeTicker } from "./orchestrator/homeTicker";
import { OfferAnswers } from "./orchestrator/offerAnswers";
import type { StudioSupervisor } from "./orchestrator/studioSupervisor";
import { printSlowPass } from "./orchestrator/ticker";
import { waitingMovesOf } from "./orchestrator/waitingMovesHost";
import type { TypedWake } from "./orchestrator/wakes";
import { initOverflowDir } from "./overflow";
import { appPathsFor } from "./paths";
import { watchHomeLaunch } from "./personal/homeLaunchWatch";
import { startHomePersonal } from "./personal/homePersonal";
import { PanelOutsideData } from "./personal/panelOutsideData";
import { PersonalStore } from "./personal/personalStore";
import { standInCatalog } from "./pi/modelRuntime";
import { PiAuthService } from "./pi/piAuth";
import { attachComputerNotices } from "./placed/computerNotices";
import { startHomeAutomaticPlacement } from "./placed/homeAutomaticPlacement";
import { startHomeAwake } from "./placed/homeAwake";
import { startHomeFseventsd } from "./placed/homeFseventsd";
import { startHomePlacedSessions } from "./placed/homePlacedSessions";
import { servePlacedToStudio } from "./placed/homePlacedStudio";
import type { PlacedBrowsers } from "./placed/placedBrowsers";
import { Playtests } from "./playtest/playtests";
import { startHomePlugins } from "./plugins/homePlugins";
import { createMediatedFetch } from "./plugins/mediatedFetch";
import { actionGateAtHome } from "./policy/actionGateAtHome";
import type { ActionGate } from "./policy/actionGateService";
import { startHomePolicy } from "./policy/homePolicy";
import { startLocalYes } from "./policy/localYesWiring";
import { studioApprovals } from "./policy/studioApprovals";
import { ShellPreferencesService } from "./preferences/shellPreferences";
import { type BudgetCopy, budgetCopiesOf, withBudgetRows } from "./quota/budgetRows";
import { lateHomeCredits, startHomeCredits } from "./quota/homeCredits";
import { claudeLoginFoldersOf, startHomeQuota } from "./quota/homeQuota";
import { RecordReader } from "./recordReads/recordReader";
import { restClock } from "./restClock";
import { startHomeRouting } from "./routing/homeRouting";
import { PlacedWorkScores } from "./routing/placedWork";
import { startHomeRunbooks } from "./runbooks/homeRunbooks";
import { beginRunNote } from "./runNote";
import { openHomeWebSearch } from "./search/openHomeWebSearch";
import { startHomeSecrets } from "./secrets/homeSecrets";
import { lateSecretKeys } from "./secrets/lateSecretKeys";
import { readSelfSource, readSelfSourceIdentity, resolveSelfSourceDir } from "./selfSource/resolve";
import { SessionBinder } from "./session/binding";
import { startHomeSessionFactories } from "./session/homeSessionFactories";
import { LOCAL_MACHINE_ID, type SessionFactories } from "./session/session";
import { startHomeSharing } from "./sharing/homeSharing";
import { newestProvider, OutputReports } from "./sharing/outputReport";
import { startHomeSql } from "./sql/homeSql";
import { SettledBeforeAct } from "./standby/settled";
import { readStandIns } from "./standIns";
import { StartTimings } from "./startTimings";
import { ActivityStore } from "./storage/activityStore";
import { type CardResolution, CardStore } from "./storage/cardStore";
import { assertSavedDataCompatible, openDatabaseForStart } from "./storage/db";
import { DecisionStore } from "./storage/decisionStore";
import { usageReads } from "./storage/homeUsage";
import { readLiveTasksAhead } from "./storage/liveTasksAhead";
import { startReadsAhead } from "./storage/startReads";
import { startHomeStory } from "./story/homeStory";
import { startHomeTailscale } from "./tailscale/homeTailscale";
import { startHomeLeftovers } from "./tasks/homeLeftovers";
import { startHomeStudioRecords } from "./tasks/homeStudioRecords";
import { startHomeTaskFiles } from "./tasks/homeTaskFiles";
import { attachStudioFacts, startHomeTaskProtocol } from "./tasks/homeTaskProtocol";
import { startHomeWorkPresentation } from "./tasks/homeWorkPresentation";
import { StudioLiveText } from "./tasks/studioTranscript";
import { TaskService } from "./tasks/taskService";
import { HomeAdminSteps } from "./terminalStep/homeAdminSteps";
import { startTerminalSteps } from "./terminalStep/startTerminalSteps";
import { DEV_STARTER_SETTING, readStarterSession } from "./update/devStarter";
import { startHomeUpdateChecker } from "./update/homeUpdateChecker";
import { homeOrgTelemetry } from "./usageReport/homeUsageReport";
import { adoptBundledGit } from "./workspace/bundledGit";
import { sshHostName } from "./workspace/sshHostName";

/**
 * Boot order belongs here; only `host` and `emit` cross the boundary to the
 * desktop shell, keeping the core independent of Electron (docs/architecture.md §17).
 */
export async function createServices(
  host: HostCapabilities,
  emit: CoreEventSink,
  options: CoreServiceOptions = {},
): Promise<CoreServices> {
  const keysReady = keysReadyGate();
  // A start that fails answers the connection calls waiting on it, so none waits forever.
  return buildServices(host, emit, options, keysReady).catch((caught: unknown) => {
    keysReady.end();
    throw caught;
  });
}

async function buildServices(
  host: HostCapabilities,
  emit: CoreEventSink,
  options: CoreServiceOptions,
  keysReady: KeysReady,
): Promise<CoreServices> {
  const startTimings = new StartTimings(undefined, undefined, options.progress);
  const paths = appPathsFor(host.app.userDataDir);
  bringOlderNames(paths.userData);
  // Refuse before account warming, shell probes, counters or any service writes.
  assertSavedDataCompatible(paths.userData);
  startTimings.mark("saved-data-check");
  options.accepted?.();
  // A message-length cap that truncates spills its full text here (2026-09-04
  // person decision) rather than just dropping it - wire the app-scoped dir
  // before anything can call capWithOverflow.
  initOverflowDir(paths.overflowDir);
  initAttachmentsDir(paths.attachmentsDir);
  // Every development and end-to-end stand-in this run names, read once; a
  // packaged app reads none of them (standIns.ts).
  const standIns = readStandIns(host.app.packaged, process.env);
  if (standIns.comingSoonRuns) runComingSoonProviders(true);
  if (standIns.antigravityMultiAccount) runAntigravityMultiAccount(true);
  // The administrator's policy, read whole before any browser or listener
  // below starts, and followed from here on (docs/managed-policy.md).
  const { policy, stopPolicyPush, saidPolicies, devicePolicy } = await startHomePolicy({
    host,
    paths,
    emit,
    standIns,
    given: options.policy,
  });
  // A journey's Claude Code policy, read where the organization's
  // server-managed settings would be (docs/harness-policies.md, "In a journey").
  const claudeWorkSettings = standIns.claudePolicy
    ? resolvePlacedClaudePolicyFixture(standIns.claudePolicy)
    : undefined;
  // Before the first Pi runtime below, so none of them asks the real pi.dev
  // or, on a made-up sign-in, the provider's real address.
  if (standIns.piCatalogUrl) standInCatalog(standIns.piCatalogUrl);
  // The person's shell's search path, asked once (a run asked as its code
  // loaded, main/runCommand.ts): every child the core starts runs on it
  // (hostEnv.ts). Awaited below, before anything that can dispatch work.
  const loginPath = captureLoginPath();
  // The app's own git (git integration phase 2): every host git runs it and
  // a helper's shell finds it first, before anything below runs git.
  adoptBundledGit(host.app);
  const auth = await PiAuthService.create(paths);
  // Settled reads move the lists and the news; wired once the feed exists.
  let onCatalogSettled: () => void = () => {};
  // Late-bound like the settled reads: the news is wired once the feed exists.
  let modelNews: () => Promise<void> = async () => {};
  // A sign-in or sign-out first holds the GM's seat off the account
  // it rewrites (W1 S9); late-bound because the agent is built below.
  let holdSeat: ((accountId: string) => Promise<() => void>) | undefined;
  let atHome = () => false;
  // A check answers only once the news has taken its read in, so it names
  // the models the board marks new by then: this computer's own accounts'
  // and, from their rows, a computer that runs work's.
  const boardNewModels = async (providerId: string) => {
    await modelNews();
    return slots.newModels(providerId);
  };
  const { own, claudeBackend } = startHomeAccounts({
    atHome: () => atHome(),
    host,
    paths,
    standIns,
    loginPath,
    settings: () => settings,
    protectedIds: (providerId) => slots.protectedIds(providerId),
    holdSeat: (accountId) => holdSeat?.(accountId),
    onCatalogSettled: () => onCatalogSettled(),
    newModels: boardNewModels,
  });
  const { vault, served, checkAccount, readStale, antigravity } = own;
  startTimings.mark("pi-accounts");
  await vault.warm();
  startTimings.mark("account-warm");
  await loginPath;
  startTimings.mark("shell-path");
  const claudeLoginFolders = () => claudeLoginFoldersOf(vault);
  // Checked at the top of this start, before anything could write to it.
  // Optional query index builds run after startCore returns.
  const db = await openDatabaseForStart(paths.userData);
  startTimings.mark("database-open");
  // The one decision ledger (P6): routing, account and whose-turn sort rows, one writer.
  const ledger = new DecisionStore(db);
  const recordReader = new RecordReader(host.recordProcess, join(paths.userData, "gm.db"));
  // The person's own-server hosts the app knows (GitHub Enterprise), read from the sign-ins below.
  let knownForgeHosts: () => KnownForgeHost[] = () => [];
  const knownHosts = () => knownForgeHosts();
  // Before any project's address is read: an ssh address through a host alias
  // of this computer's SSH config lives on the forge the alias names, a known
  // host included (docs/forge.md, "An SSH host alias").
  installSshHostName(sshHostName, knownHosts);
  const runbookSource = resolveSelfSourceDir({
    isPackaged: host.app.packaged,
    resourcesPath: host.app.resourcesDir,
    appPath: host.app.appDir,
  });
  const workspace = homeProjectWorkspace(
    paths,
    knownHosts,
    () => tasks,
    () => repos,
  );
  const {
    settingsAndRunbooks,
    pluginRecords,
    projectRunbooks,
    projectPanels,
    repos,
    fseventsdWatched,
  } = await startHomeRunbooks({
    db,
    host,
    paths,
    runbookSource,
    policy,
    knownHosts,
    startTimings,
  });
  const { settings, runbooks } = settingsAndRunbooks;
  // The app's own sign-ins and forges where projects live (docs/forge.md).
  // The wait before an act that cannot be taken back, which the copies on
  // other computers follow while they run (docs/devices.md, "Before an act
  // that cannot be undone").
  const settledBeforeAct = new SettledBeforeAct();
  const beforeAct = () => settledBeforeAct.settled();
  const forges = startHomeForges({
    host,
    paths,
    repos,
    push: (view) => emit("gm:forges", view),
    beforeAct,
  });
  startTimings.mark("forges");
  const forgeSignIns = forges.signIns;
  // Before the project git endpoint opens: until TaskService is built and attached to it, it answers
  // as if no task had a branch, so nothing slow may wait between the two. A failed read costs only its
  // head start: the lists read the same rows themselves.
  await readLiveTasksAhead(db).catch((error: unknown) =>
    console.warn(`[start] could not read the open tasks ahead: ${String(error)}`),
  );
  // Read beside the rest of the start: boot recovery's idle sweep and the first board wait for theirs.
  const startReads = startReadsAhead(db, Date.now() - BOARD_RECENT_MS);
  const gitRoute = await openHomeProjectGit(host.app, paths, forgeSignIns);
  const forgeFor = forges.forgeFor;
  knownForgeHosts = () => forgeSignIns.knownHosts();
  let holdUpdates = (): (() => void) => () => {};
  const { ticker, passSteps, step } = openHomeTicker({
    packaged: host.app.packaged,
    holdUpdates: () => holdUpdates(),
  });
  // The one task writer (task-system P0): records, keys, timeline. The
  // dev boot assertion is strict off a packaged build.
  let readTaskFacts = <T>(read: () => T): T =>
    settings.readProjection(() => repos.readProjection(read));
  const tasks = new TaskService({
    db,
    repos,
    strict: !host.app.packaged,
    now: ticker.now,
    readFacts: (read) => readTaskFacts(read),
  });
  attachHomeProjectGit(gitRoute, tasks, repos);
  const { sql, agentSql, agentSqlService } = startHomeSql({
    sqlProcess: host.sqlProcess,
    databasePath: join(paths.userData, "gm.db"),
    db,
    tasks,
  });
  const cardStore = new CardStore(db);
  const preferences = new ShellPreferencesService(settings, emit);
  // Boot recovery and the inbox below word their turns in the person's choice.
  await speakChoice(settings.getAppearance().language, options.computerLanguage);
  if (!options.paused) closeInterruptedSetups(tasks);
  const sharing = startHomeSharing({ host, settings, emit, tasks, policy });
  const { launchWatch, enteredSafeMode, personalPanelsEnabled } = watchHomeLaunch({
    settings,
    standIns,
    preferences,
  });
  const activity = new ActivityStore(db);
  let closingResolutionOf: (taskId: string) => CardResolution | undefined = () => undefined;
  const knowledge = startHomeKnowledge({
    db,
    paths,
    repos,
    tasks,
    closingResolutionOf: (taskId) => closingResolutionOf(taskId),
    broadcastEvent: (event) => broadcastEvent(event),
    now: ticker.now,
  });
  const inbox = openHomeInbox({ db, now: ticker.now, standIns });
  // A lane whose turn was running when this app last stopped without its
  // quit counts that end, and two in a row hold it (docs/inbox.md, "A turn
  // the app stops under twice").
  const runNote = beginRunNote(paths.userData, {
    log: (line) => console.warn(`[inbox] ${line}`),
  });
  const org = homeOrgTelemetry({
    paths,
    host,
    policy,
    runNote,
    tasks,
    standIns,
    backendOf: (accountId) => vault.backendIdOf(accountId),
  });
  recoverHomeInbox(inbox, tasks, runNote);
  // The Helper tab's transcripts: what each helper is writing now, fed from the seam below.
  const studioLive = new StudioLiveText();
  let scheduleWorkPresentation: (trigger?: string) => void = () => {};
  let studioCountsPass: () => void = () => {};
  let awakeBackgroundMoved: () => void = () => {};
  // Every event broadcast passes one seam (eventSeam.ts).
  const eventSeam = createEventSeam({ tasks, activity, sharing, studioLive, emit });
  const broadcastEvent = eventSeam.broadcastEvent;
  const modelLabel = (model: string) => slots.nameOf(parseOfferingKey(model));
  // The record's Activity, timeline and transcripts read what each helper did from its kept sessions.
  const recordSources = { paths, vault, tasks, cards: cardStore, modelLabel };
  const studioRecords = startHomeStudioRecords(recordSources);
  const { helperTranscript, timeline } = studioRecords;
  const {
    taskProtocol,
    late: taskFacts,
    taskReads,
  } = startHomeTaskProtocol({
    tasks,
    paths,
    repos,
    cardStore,
    studioRecords,
    ledger,
    settings,
    recordReader: host.recordProcess ? recordReader : undefined,
    modelLabel,
    step,
    currentStep: () => passSteps.current(),
    readAhead: startReads.board,
    broadcastEvent,
    emit,
  });
  // Background jobs (R2), whose ends reach their owners once those are built below.
  const homeJobs = startHomeJobs({
    db,
    tasks,
    now: ticker.now,
    onChange: () => {
      scheduleWorkPresentation("jobs");
      awakeBackgroundMoved();
    },
  });
  const { jobs, jobEnds, shellGroups } = homeJobs;
  const yesAtHome = startLocalYes({
    paths,
    host,
    policy,
    emit,
    shellGroups,
    devices: () => devices,
  });
  // A refresh can un-bench a quota-benched GM; wired after creation.
  let onQuotaRefreshed: () => void = () => {};
  let reconcileFirstRun: () => void = () => {};
  let onCardsChanged: () => void = () => {};
  let onCardPlaced: (card: import("@shared/cards").Card) => void = () => {};
  let onPersonTurnAccepted: () => void = () => {};
  let sayOnCall: (askId: string, words: string) => boolean = () => false;
  const placedWork = new PlacedWorkScores(
    db,
    settings,
    host.recordProcess ? (input) => recordReader.placed(input) : undefined,
  );
  // A home connection's copies on computers that run work count against its
  // one budget and are routed there by it (docs/quota.md, "A spending budget").
  let budgetCopies: () => BudgetCopy[] = () => [];
  // Each computer that runs work, whose accounts follow the home's on the
  // GM's allowance line (docs/quota.md, "Offering a reader").
  let workComputers: () => Computer[] = () => [];
  // The quota sensor, its catalog and the readings sessions push (docs/quota.md).
  const homeQuota = startHomeQuota({
    standIns,
    db,
    own,
    auth,
    broadcast: (snapshot) =>
      step("quota-snapshot", () => {
        placedWork.observe("home", snapshot);
        onQuotaRefreshed();
        reconcileFirstRun();
        emit("gm:quota", snapshot);
      }),
    allowanceReaderOffers: () => settings.allowanceReaderOffers(),
    step,
    copies: () => budgetCopies(),
    computers: () => workComputers(),
  });
  const quota = homeQuota.quota;
  const laidBudgets = (signIns: ComputerSignIns | null) =>
    withBudgetRows(signIns, homeQuota.budgetRowOf, (id) => vault.cutOff(id), ticker.now());
  antigravity.connect(vault, homeQuota.pushed, quota, homeQuota.noteCutOff, {
    served,
    accountsDir: paths.accountsDir,
  });
  const quotaCatalogModels = homeQuota.catalogModels;
  const { recordClaudeRateLimit, noteCutOff } = homeQuota;
  const savedQuota = quota.latest();
  if (savedQuota) placedWork.observe("home", savedQuota);
  // The run-out cards and saved-reset use (docs/quota.md); attached once the
  // card stack and the computers' sign-ins exist.
  const credits = lateHomeCredits();
  // The studio's approval mode on each computer (docs/managed-policy.md, "Approval modes").
  const studioApproval = studioApprovals({
    homePolicy: () => policy.current(),
    saidPolicy: (deviceId) => saidPolicies.of(deviceId),
    pick: () => settings.getStudioApprovalMode(),
  });
  const homeRouting = startHomeRouting({
    onSpentAt: credits.onSpentAt,
    onCreditsAt: credits.onCreditsAt,
    servedStarters: own.servedStarters,
    settings,
    vault,
    served,
    auth,
    quota,
    placedWork,
    ledger,
    tasks,
    // A resume or pick on a computer that runs work narrows its last report once per run of reads.
    readFacts: (read) => tasks.readProjection(read),
    ticker,
  });
  const { availableModels, slots, routableModels, router } = homeRouting;
  const homeFactories = startHomeSessionFactories({
    paths,
    version: host.app.version,
    clock: ticker,
    jobs,
    vault,
    served,
    antigravity,
    loginFolders: claudeLoginFolders,
    recordClaudeRateLimit: (accountId, reading) => recordClaudeRateLimit(accountId, reading),
    onLimitRefused: (accountId) => homeQuota.limitRefused(accountId),
    noteCutOff,
    addBypassCard: () => supervisor.cards.hostCards.addClaudeBypassCard(),
    ...(claudeWorkSettings ? { resolveWorkSettings: claudeWorkSettings } : {}),
  });
  const sessionFactories: SessionFactories = org.telemetry.factories(homeFactories);
  // A clean copy `pnpm dev`'s starter started names its commit (docs/alpha.md, "Updates from source").
  const starterDir = host.app.packaged ? undefined : settingFrom(process.env, DEV_STARTER_SETTING);
  const starter = starterDir ? readStarterSession(starterDir.trim()) : null;
  startTimings.mark("stores-quota");
  const sourceComputer = await ownComputerName({ packaged: host.app.packaged, env: process.env });
  // The home's devices, each named where they are taken apart below (docs/devices.md).
  const homeDevices = await startHomeDevices({
    ownName: sourceComputer,
    host,
    paths,
    standIns,
    policy,
    fseventsdWatched,
    keepsStable: (deviceId) => saidPolicies.of(deviceId)?.effective.updateChannel === "stable",
    tasks,
    shellGroups,
    emit,
    broadcastEvent,
    // A computer's Codex and Grok lists are judged by this Mac's rail.
    protectedIds: (providerId) => slots.protectedIds(providerId),
    laid: laidBudgets,
    // Late-bound: the board's presentation refresh is set up with the studio below.
    scheduleWorkPresentation: () => scheduleWorkPresentation("devices"),
    step,
    // The build this Mac runs, which each computer is matched to (docs/devices.md, "Matching the home's build").
    ...(starter ? { homeBuild: starterBuild(starter) } : {}),
  });
  startTimings.mark("devices");
  const {
    work: workDevices,
    loadLine,
    scheduler: loadScheduler,
    computerLoads,
    pairing: devices,
    reachOf,
    signIns: deviceSignIns,
  } = homeDevices;
  budgetCopies = () => deviceSignIns.view().flatMap((computer) => budgetCopiesOf(computer.signIns));
  const deviceById = (id: string) => devices.list().find((device) => device.id === id);
  // A phone that left the list drops its Diagnostics install ID
  // (docs/sharing.md, "A phone's events"); an unreadable list drops none.
  const keepPhones = () => {
    if (devices.readable()) sharing.keepPhones((deviceId) => devices.holds(deviceId));
  };
  keepPhones();
  devices.subscribe(keepPhones);
  const { tailscale, stopTailscalePolicy } = startHomeTailscale({
    policy,
    paths,
    host,
    devices,
    computerName: () => devices.names.own() ?? sourceComputer,
    emit,
  });
  readTaskFacts = (read) =>
    settings.readProjection(() =>
      repos.readProjection(() =>
        devices.readProjection(() =>
          deviceSignIns.readProjection(() =>
            computerLoads.readProjection(() => knowledge.directions.readProjection(read)),
          ),
        ),
      ),
    );
  // The browsers of tasks there, composed below with this Mac's own.
  let browsersThere: PlacedBrowsers | undefined;
  const homeOwn = openHomeHooks(settings, paths.userData, repos, ticker.now, policy);
  const placed = startHomePlacedSessions({
    tasks,
    paths,
    beforeAct,
    homeDevices,
    browsers: () => browsersThere,
    leftRecordHome: (...left) => savedOutsideData.leftRecordHome(...left),
    sessionFactories,
    repos,
    workspace,
    // The studio is not built yet; its repair path is needed only when a branch is refused.
    folderMissing: (repoId, taskId): string =>
      supervisor.inPlaceWork.folderMissing(repoId, "branch-home", tasks.get(taskId)),
    quotaCatalogModels,
    scheduleWorkPresentation: () => scheduleWorkPresentation("device-reach"),
    broadcastEvent,
    now: ticker.now,
    homePersonalSet: homeOwn.homePersonalSet,
    // A task there binds the account the one account rule picks there.
    selectors: () => homeRouting.selectors,
    policyOf: devicePolicy,
  });
  homeRouting.attachComputerSignIns(deviceSignIns);
  /**
   * A helper's account to its binding: the account's own Pi runtime, or
   * the machine's Claude login, by the account's provider. Direct injection
   * (broker phase 4): exactly one store in reach.
   */
  const studioBinder = new SessionBinder({
    runtimeFor: (accountId) => vault.runtimeFor(accountId),
    baseRuntime: auth.modelRuntime,
  });
  const { usageRoutes, usageStore, costLimitStore, appCostLimitView, recordUsage, ...usage } =
    org.usage(db, helperTranscript, eventSeam, {
      appLimit: () => settings.getTaskCostLimit(),
      projectLimit: (repoId) => repos.get(repoId)?.costLimit,
      records: recordReader,
    });
  taskFacts.cost = usage.taskCostOf;
  const homeName = (): string => devices.names.own() ?? sourceComputer;
  const {
    notifier,
    someoneHere,
    notice: setupNotice,
  } = startHomeNotifier({
    host,
    settings,
    devices,
    relayUrl: standIns.pushRelayUrl,
    remoteAccessSignal: () => policy.remoteAccessSignal(["phones"]),
    tasks,
    repos,
    cardStore,
    board: () => taskProtocol.builtBoard(),
    homeName,
  });
  atHome = () => someoneHere.atHome();
  const sourceLocation = {
    isPackaged: host.app.packaged,
    resourcesPath: host.app.resourcesDir,
    appPath: host.app.appDir,
    version: host.app.version,
    computer: sourceComputer,
    ...(starter && !starter.edited ? { sourceCommit: starter.commit } : {}),
  };
  const source = () => readSelfSource(sourceLocation);
  const selfSourceDir = runbookSource;
  const playtests = new Playtests({
    file: paths.playtestFile,
    pages: host.playtestPages,
    desktop: host.gameDesktop,
    changed: (view) => emit("gm:playtest:changed", view),
  });
  const { workflowEvidence, batches, changeDelivery, githubGateway } = startHomeChangeDelivery({
    step,
    playtests,
    isGame: (repoId) => gameNotebook.lookAt(repoId),
    judge: () => games.judgeAsker,
    holdUpdates: () => holdUpdates(),
    tasks,
    repos,
    forgeFor,
    accountForge: forges.accountForge,
    accountOfSignIn: (key) => forges.signIns.userOf(key),
    directions: knowledge.directions,
    placed,
    paths,
    workspace,
    runbooks,
    ticker,
    inbox,
    broadcastEvent,
    beforeAct,
    boardRows: () => taskProtocol.builtBoard()?.tasks ?? null,
    later: {
      supervisor: () => supervisor,
      gm: () => gmForSeat,
      projectContributions: () => projectContributions,
    },
  });
  // The panels' own saved data (one plugin vehicle, Phase A) and how long each holds outside words.
  const personalStore = new PersonalStore(db);
  const panelOutside = new PanelOutsideData(paths.integrationsDir, personalStore);
  // The app's own task commands, the inbox's among them (docs/axi-commands.md).
  const axiBinDir = host.app.packaged
    ? join(host.app.resourcesDir, "axi-bin")
    : join(host.app.appDir, "resources", "axi-bin");
  // Secrets is built after the studio it raises cards through, so these keys reach it late.
  const secretKeys = lateSecretKeys(() => host.secrets !== undefined);
  const integrationKeys = usageRoutes.keys(secretKeys.keys);
  // The home's action gate, built once the decision models exist below.
  let actionGate: ActionGate;
  // Integrations (docs/integrations.md): every binding, the inbox and the asks.
  const {
    integrations,
    inbox: integrationInbox,
    discord: integrationDiscord,
    panelAsks,
    outsideReads,
    moveKeys: moveIntegrationKeys,
  } = startHomeIntegrations({
    host,
    paths,
    standIns,
    axiBinDir,
    forgeSignIns,
    keys: integrationKeys,
    keysReady,
    gateway: githubGateway,
    tasks,
    paidJobLimit: () => settings.getPaidJobLimit(),
    panelOutside,
    studio: () => supervisor,
    decisions: () => decisions,
    deleteOutside: (label) => savedOutsideData.deleteNow(label),
    policy: { home: policy, on: devicePolicy },
    now: ticker.now,
    emit,
    port: () => computerPort,
    directionYeses: () => directionYeses(knowledge.directions, (repoId) => repos.get(repoId)?.name),
    audit: (owner, call) => org.telemetry.audit(owner, call),
    // The one consent check reads the studio's mode where the task runs, and
    // under Automatic review the action gate's reviewer, built below.
    studioMode: {
      mode: (taskId) => studioApproval(tasks.get(taskId)?.deviceId ?? LOCAL_MACHINE_ID).mode,
      review: (taskId, call) =>
        actionGate.reviewWrite(taskId, tasks.get(taskId)?.deviceId ?? LOCAL_MACHINE_ID, call),
    },
  });
  forges.attachIntegrations(() => integrations.changed());
  // Personal extensions: seed the workspace, compile what is there, watch it
  // (personal/homePersonal.ts); started before the supervisor because the
  // live build loop (Step 4) is the supervisor's delegate.
  const homePersonal = await startHomePersonal({
    host,
    paths,
    db,
    settings,
    store: personalStore,
    repos,
    knowledge,
    skillsSourceDir: selfSourceDir,
    enabled: personalPanelsEnabled,
    tasks,
    preferences,
    sql,
    integrations,
    panelAsks,
    studio: () => supervisor,
    pluginRecords,
    runbooks,
    projectPanels,
    projectRunbooks,
    clock: ticker,
    emit,
  });
  const { personal, panelMounts } = homePersonal;
  startTimings.mark("personal-workspace");
  const { decisions, moveDecisionKeys, programQuestions, classifier, questionModels } =
    startHomeQuestions({
      mergeUseOff: () => ledger.endMergeDecisions(ticker.now()),
      paths,
      standIns,
      settings,
      secrets: integrationKeys,
      vault,
      auth,
      routing: homeRouting,
      quota,
      sessionFactories,
      noteCutOff,
      recordUsage,
      broadcastEvent,
    });
  const story = startHomeStory({
    db,
    paths,
    settings,
    repos,
    tasks,
    vault,
    baseRuntime: auth.modelRuntime,
    models: questionModels,
    nameOf: (model) => slots.labelOf(model) ?? model.id,
    selectAccount: (taskId, provider) => homeRouting.accounts.selectForSpawn(taskId, provider),
    recordUsage,
    emit,
    now: ticker.now,
  });
  const games = startHomeGames({
    host,
    paths,
    db,
    tasks,
    repos,
    emit,
    now: ticker.now,
    tell: (taskId, facts) => supervisor.steer.programEvent(taskId, { facts }),
    judges: () => playtests.judges(),
    studio: () => supervisor,
    note: (line) => broadcastEvent({ type: "gm_note", ...line }),
    questions: {
      paths,
      settings,
      vault,
      baseRuntime: auth.modelRuntime,
      models: questionModels,
      selectAccount: homeRouting.accounts.selectForSpawn.bind(homeRouting.accounts),
      recordUsage,
    },
  });
  const { gameNotebook, gamePlay, gameDiaries, gamePaths, gameTurns } = games;
  workspace.bindBeforeLanding((repoDir) => gamePaths.keepBeforeLanding(repoDir));
  void gameNotebook.look(repos.list().map(({ id }) => id));
  const { browserData, readBrowsers, browserDisabled } = startHomeBrowsers({
    host,
    paths,
    tasks,
    workDevices,
    devices,
    taskFacts,
    broadcastEvent,
    policy,
    saidPolicies,
    placed,
    emit,
    audit: org.telemetry,
  });
  browsersThere = browserData?.there;
  const taskCommands = await openTaskChannel({
    // A journey's channel that does not open is one with no command process to open it with.
    host: standIns.taskChannelRefused ? { app: host.app } : host,
    paths,
    axiBinDir,
    tasks,
    jobs,
    shellGroups,
    browsers: browserData,
    browserDisabled,
  });
  taskFacts.browserDisabled = browserDisabled;
  taskFacts.browser = (taskId) => readBrowsers()?.fact(taskId);
  startTimings.mark("task-channel");
  // Files on the person's other computers, for every helper (docs/files.md).
  const files = startHomeFiles({
    paths,
    homeName,
    homeOwnName: sourceComputer,
    machines: placed,
    onThisMac: (deviceId) => devices.onThisMac(deviceId),
    work: workDevices,
    tasks,
    studio: () => supervisor,
    ...(host.setAsideProcess ? { setAsideProcess: host.setAsideProcess } : {}),
  });
  // A computer connected on an older GM takes no new work: answered
  // by the devices list, which is made after the supervisor.
  const { takesNoWorkUntilUpdated } = homeDevices;
  const { placement: automaticPlacement, directed: computerDirections } =
    startHomeAutomaticPlacement({
      homeDevices,
      tasks,
      router,
      repos,
      quotaCatalogModels,
      slots,
      laid: laidBudgets,
      homeRouting,
      supervisor: () => supervisor,
      forgeSignIns,
      homeName,
      decisions,
      knowledge,
    });
  const { keptRunning, leftoverPrograms, leftBehind } = startHomeLeftovers({
    paths,
    keptJobs: placed.keptJobs,
    tasks,
    workDevices,
    devices,
    homeName,
    runs: () => loadLine.snapshot().runs,
  });
  // Where the person's input comes from, for a helper's card that needs
  // them at a named computer (docs/devices.md, "Where the person is").
  const personPlaces = new PersonPlaces({
    devices: () => devices.list(),
    homeName,
    now: ticker.now,
    onPhone: () => emit("gm:window:person-on-phone", {}),
  });
  // What a /feedback report's command reads and keeps (docs/feedback.md).
  const feedbackHost = startHomeFeedback({
    host,
    computerName: sourceComputer,
    chosenName: () => devices.names.own(),
    computers: () => computers,
    vault,
    repos,
    forgeSignIns,
    accountForge: forges.accountForge,
    secrets: () => secrets,
    integrations,
    tasks,
    timeline,
    githubGateway,
  });
  // A call's voice reads the card in front with its picks, so a change to its draft reaches the call too.
  let draftChanged = () => {};
  const cardDrafts = new CardDrafts(db, (draft) => {
    emit("gm:cards:draft", draft);
    draftChanged();
  });
  // The search services the person adds with their own keys and the routed search (docs/web-search.md).
  const { webSearchKeys, webSearch } = openHomeWebSearch({
    keys: integrationKeys,
    settings,
    packaged: host.app.packaged,
    accounts: (providerId) => vault.list(providerId),
    sessions: sessionFactories,
    bindAccount: (accountId, providerId) => studioBinder.bindAccount(accountId, providerId),
    selectAccount: (taskId, providerId) => homeRouting.accounts.selectForSpawn(taskId, providerId),
    availableModels: () => routableModels(),
    catalog: () => quota.latestModels()?.models ?? [],
    // A task on a computer that runs work searches with a model its sign-ins serve.
    poolThere: async (deviceId, taskId) => {
      const pool = await placed.served(deviceId, false, taskId);
      return { available: slots.routable(pool.available).models, catalog: pool.catalog };
    },
    recordUsage,
  });
  // The studio's pictures from a Codex plan, Grok subscription or OpenRouter balance, from the Image generation
  // list (docs/image-generation.md), reading each computer's accounts through the port once it
  // is built below.
  let imageSignIns: (machineId: string) => SignInsNow | null = () => null;
  const images = new HomeImages({
    choice: () => settings.getImageGeneration(),
    signIns: (machineId) => imageSignIns(machineId),
    workComputers: () => deviceSignIns.deviceIds(),
    sessions: sessionFactories,
    bindAccount: (accountId, providerId) => studioBinder.bindAccount(accountId, providerId),
    availableModels: () => routableModels(),
    catalog: () => quota.latestModels()?.models ?? [],
    spendPaid: (taskId) => integrations.paid.spendJob(taskId, OPENROUTER_PICTURE) !== undefined,
    recordUsage,
  });
  // The studio's restore draws each open merge card's project-files line, which
  // names rules the scheduler keeps, but startHomeAutomation makes the
  // scheduler only once the supervisor exists: until then the line names each
  // rule by its file, and reading the scheduler itself would fail the start.
  let automationScheduler: ReturnType<typeof startHomeAutomation>["scheduler"] | undefined;
  actionGate = actionGateAtHome(tasks, studioApproval, studioRecords, decisions);
  const supervisor: StudioSupervisor = startHomeStudio({
    actionGate,
    webSearch,
    images,
    personPlaces,
    decisions,
    tasks,
    automaticPlacement,
    host,
    programQuestions,
    slots,
    settings,
    ...homeOwn,
    runbooks,
    sourceLocation,
    sessionFactories,
    placed,
    takesNoWorkUntilUpdated,
    reachOf,
    homeDevices,
    studioBinder,
    vault,
    classifier,
    workspace,
    gitCreated: gitRoute.endpoint,
    repos,
    studioRecords,
    ...taskReads,
    cardStore,
    knowledge,
    story,
    gameNotebook,
    keepBuilding: games.keepBuilding,
    gamePlanApproved: (id) => void gamePaths.planApproved(id).catch(() => {}),
    inbox,
    router,
    auth,
    selectors: homeRouting.selectors,
    recordReader,
    noteCutOff,
    agentSql,
    costLimitStore,
    recordUsage,
    usageStore,
    paths,
    ticker,
    credentialHealth: own.health,
    forgeSignIns,
    jobs,
    jobEnds,
    computerLoads,
    ledger,
    changeDelivery,
    integrations,
    githubGateway,
    panelAsks,
    workflowEvidence,
    batches,
    forgeFor,
    leftoverPrograms,
    step,
    homePersonal,
    readBrowsers: () => browserData,
    browserDisabled,
    studioApproval,
    taskCommands,
    feedback: feedbackHost,
    leftBehind,
    loadLine,
    loadScheduler,
    files,
    availableModels,
    quota,
    broadcastEvent,
    scheduleWorkPresentation: () => scheduleWorkPresentation("studio"),
    // A helper's client, or the computer running it, counts its background work through this.
    studioCountsPass: () => {
      studioCountsPass();
      awakeBackgroundMoved();
    },
    notifier,
    cardDrafts,
    emit,
    onCardsChanged: () => onCardsChanged(),
    onCardPlaced: (card) => onCardPlaced(card),
    later: {
      projectContributions: () => projectContributions,
      secrets: () => secrets,
      secretBrings: () => secretBrings,
      fileRules: (repoId) => automationScheduler?.fileRules(repoId) ?? [],
      projectRunbooks,
      projectPanels,
      port: () => computerPort,
      gm: () => gm,
    },
  });
  attachStudioFacts(taskFacts, supervisor, computerLoads);
  closingResolutionOf = (taskId) => supervisor.cards.newestResolutionForTask(taskId);
  const { secrets, secretBrings } = startHomeSecrets({
    host,
    paths,
    placed,
    beforeAct,
    supervisor,
    tasks,
    emit,
    homeName,
    deviceById,
    workDevices,
    devices,
    broadcastEvent,
    alwaysOff: () => policy.current().effective.disableSecretsWithoutAsking === true,
    pageKeys: () => readBrowsers()?.pageKeys,
    integrations,
    rules: () => automationScheduler?.rules(),
  });
  secretKeys.attach(secrets);
  // A Google sign-in an earlier version kept in its own file, the keys an
  // earlier version kept on an MCP server's line, and a decision model's key
  // an earlier version kept in its own file move into Secrets now.
  void moveIntegrationKeys();
  void moveDecisionKeys();
  // Each sign-in where projects live keeps its token in Secrets from now on,
  // and one an earlier version kept in its own file moves in at an unpaused
  // start (`startHomeSignIns` says why a paused one waits). With no native
  // store each file keeps its own token (docs/forge.md, "Where a sign-in is kept").
  if (host.secrets)
    startHomeSignIns(forgeSignIns, integrationKeys, host.secrets.standbyLock, !!options.paused);
  // Connection calls and looks made since the panels started waited for this.
  keysReady.open();
  taskFacts.workPosture = (record) => supervisor.postures.workPosture(record);
  taskFacts.waitFacts = (record) => supervisor.postures.workWaitFacts(record);
  const presentation = startHomeWorkPresentation({
    tasks,
    taskProtocol,
    broadcastEvent,
    measurePass: printSlowPass,
    step,
    passSteps,
    eventSeam,
    inbox,
    ticker,
  });
  const { workPresentation } = presentation;
  holdUpdates = presentation.holdUpdates;
  scheduleWorkPresentation = presentation.scheduleWorkPresentation;
  studioCountsPass = presentation.studioCountsPass;

  // The microphone note an earlier version raised on the first hold to talk
  // is a line under the input now (docs/composer.md, "Voice"); one still on
  // the stack comes down.
  supervisor.cards.hostCards.withdrawHostCard(
    "card-voice-mic-primer",
    "microphone line under the input",
  );
  // Seed the notifier with the restored stack: cards surviving a restart are
  // old news, and only cards born after this moment ping.
  notifier.observe(supervisor.cards.ended.stack());
  // The old name's warning card, once per folder (docs/integrations.md, "The inbox").
  integrationInbox.warnOldNameThrough((card) => supervisor.cards.hostCards.raiseHostCard(card));
  const { pluginInstaller, listings, removePanel, removeRunbook, addPlugin } =
    await startHomePlugins({
      pluginRecords,
      runbooks,
      projectRunbooks,
      projectPanels,
      paths,
      personalStore,
      supervisor,
      broadcastEvent,
      personal,
      preferences,
      tasks,
      ticker,
      listingsUrl: standIns.listingsUrl,
    });
  startTimings.mark("studio-plugins");
  const { projectContributions, projectSetups, projectChanges, teamQueueLeft } = startHomeProjects({
    repos,
    tasks,
    devices: () => devices.list(),
    forgeFor,
    supervisor,
    broadcastEvent,
    notify: (notice) => gmForSeat?.notifyOp(notice, "agent"),
    // The scheduler starts below; a move card is only asked for later.
    scheduler: () => scheduler,
    projectRunbooks,
    projectPanels,
    workspace,
  });
  // A sign-in where projects live, as the person meets it (PR 1.2), and
  // the first read of every sign-in, below the UI.
  forges.attachStudio({
    supervisor,
    tasks,
    broadcastEvent,
    settings,
    resumeProjectSetups: (host) => projectSetups.resumeAfterSignIn(host),
  });
  // The quiet-helper watchdog (P4): a stalled turn surfaces instead of
  // spinning forever; escalation only, never an automatic interrupt.
  supervisor.watch.startWatchdog(ticker, restClock.every);
  servePlacedToStudio({ placed, supervisor, workDevices, ticker, leftovers: leftoverPrograms });
  // Your devices, Remove and Update, and each computer's setup and update
  // cards (docs/devices.md), now that the supervisor holds the stack.
  // Staying awake while the studio works (docs/work-mode.md, "Staying awake while it works").
  let awakeComputers: { refresh(): void } | undefined;
  const awake = startHomeAwake({
    host,
    tasks,
    jobs,
    studio: supervisor.facts,
    models: decisions,
    directions: knowledge.directions,
    work: workDevices,
    nameOf: (computerId) => {
      if (computerId === null) return devices.names.own() ?? sourceComputer;
      const device = deviceById(computerId);
      return device ? deviceLabel(device) : computerId;
    },
    changed: () => awakeComputers?.refresh(),
  });
  awakeBackgroundMoved = awake.backgroundMoved;
  const { computers, deviceSetup, settingPress } = homeDevices.attachStudio({
    supervisor,
    placed,
    keptRunning,
    repos,
    ticker,
    awake,
  });
  awakeComputers = computers;
  sweepAtBoot({ supervisor, workspace, now: ticker.now, version: host.app.version });
  // What a closed task left on disk goes on its owners' clocks (docs/task-retention.md).
  const keptFiles = startHomeTaskFiles(homeDevices, homeName, supervisor, jobs, {
    paths,
    tasks,
    placed,
    workspace,
    leftoverPrograms,
    ticker,
    settings,
    outsideReads,
  });
  let gmForSeat: GmAgent | undefined;
  const { flagship, localOrchestrator, localSeat } = await startHomeSeat({
    host,
    paths,
    settings,
    vault,
    quota,
    baseRuntime: auth.modelRuntime,
    ledger,
    broadcastEvent,
    gm: () => gmForSeat,
  });
  startTimings.mark("local-orchestrator");
  // Persistent cron prompts (R3) wake the GM through the inbox, late-bound as it is built
  // below; the scheduler follows each delivery's row, and runbooks bring the heartbeat's rule.
  let notifyGm: (wake: TypedWake, origin: "scheduled") => number | null = () => null;
  // One home record of declined app-raised offers, written only by SettingsStore.
  const offerAnswers = new OfferAnswers(settings, ticker.now);
  supervisor.hostOps.setDeclineOffer((arg) => {
    offerAnswers.recordFromArg(arg);
  });
  const playerMail = startHomePlayerMail({
    paths,
    gamePaths,
    integrations,
    supervisor,
    gameTurns,
    scheduler: () => automationScheduler,
    repos,
    ...(standIns.steamUrl ? { steam: standIns.steamUrl } : {}),
    emit,
    note: (text) => broadcastEvent({ type: "gm_note", text }),
    now: ticker.now,
  });
  const { scheduleStore, eventScreenOffer, scheduler, projectFiles } = startHomeAutomation({
    db,
    decisions,
    supervisor,
    broadcastEvent,
    notifyGm: (wake, origin) => notifyGm(wake, origin),
    inbox,
    now: ticker.now,
    tasks,
    integrations,
    integrationInbox,
    runbooks,
    projectRunbooks,
    projectPanels,
    repos,
    defaultBranchHead: (repoDir, fetch) => workspace.projectFilesHead(repoDir, fetch),
    offerAnswers,
    gathersPlayers: (cardId) => playerMail.ran(cardId),
  });
  automationScheduler = scheduler;
  // Restored cards drew their project-files lines before the rules had names.
  supervisor.cards.refreshSettleFacts();
  const decisionUses = { db, tasks, models: decisions, settings, ticker };
  const corrections = startCorrections({
    ...decisionUses,
    inbox,
    cards: cardStore,
    supervisor,
    knowledge,
    repos,
  });
  const tagging = startTaskTagger({ ...decisionUses, broadcastEvent });
  // The GM's allowance line names every computer's accounts; the port is built after it.
  const gm = startHomeGm({
    step,
    corrections,
    decisions,
    workDevices,
    computers,
    ownKeyAt: (address) => devices.ownKeyPlacedIn(address),
    homeComputerName: homeName,
    host,
    runbooks,
    paths,
    inbox,
    ticker,
    settings,
    onPersonTurnAccepted: () => onPersonTurnAccepted(),
    sayOnCall: (askId, words) => sayOnCall(askId, words),
    forges,
    integrations,
    secrets,
    sharing,
    auth,
    flagship,
    quota,
    antigravity,
    vault,
    setKeepGoingOnCredits: credits.setKeepGoingOnCredits,
    redeemSavedReset: credits.redeemSavedReset,
    setUseSavedResets: credits.setUseSavedResets,
    savedResetsSpent: credits.savedResetsSpent,
    broadcastEvent,
    sessionFactories,
    localSeat,
    routing: homeRouting,
    slots,
    homeQuota,
    repos,
    supervisor,
    tasks,
    batches,
    knowledge,
    story,
    scheduler,
    keptJobs: placed.keptJobs,
    selfSourceDir,
    source,
    sourceLocation,
    noteCutOff,
    agentSql,
    recordUsage,
    ledger,
    preferences,
    personal,
    pluginInstaller,
    panelMounts,
    projectSetups,
    projectChanges,
    settingPress,
  });
  gmForSeat = gm;
  notifyGm = (wake, origin) => gm.notifyOp(wake, origin);
  homePersonal.attachGm((wake) => gm.notifyOp(wake, "agent"));
  // A call with the GM (docs/live-voice.md): its voice, its key and its bridge to the turn.
  const { liveVoice, calls } = openHomeCalls({
    build: host.app,
    settings,
    keys: integrationKeys,
    vault,
    bindAccount: (accountId, providerId) => studioBinder.bindAccount(accountId, providerId),
    gm: () => gm,
    card: (cardId) => cardStore.get(cardId),
    ...homeCallCardDoors({ supervisor, drafts: cardDrafts, tasks }),
    onEvent: eventSeam.listen,
    recordUsage,
    standIns,
  });
  sayOnCall = (askId, words) => calls.say(askId, words);
  draftChanged = () => calls.cardsChanged();
  homeDevices.cardAdds.attach((wake) => gm.notifyOp(wake, "agent"));
  // Cards shared as links (docs/card-links.md): built, sealed and sent here, whichever window asked.
  const { cardLinks, cardLinkInput } = startHomeCardLinks({
    db,
    paths,
    emit,
    policy,
    tasks,
    card: (cardId) => cardStore.get(cardId),
    ending: (cardId) => cardStore.ending(cardId),
    homeKey: () => devices.identity().key,
    computerNames: () => [
      homeName(),
      sourceComputer,
      ...devices.list().map((device) => device.name),
    ],
    version: host.app.version,
    created: () => sharing.record({ name: "card_link_created", data: {} }),
    ...(standIns.shareServiceUrl ? { serviceAddress: standIns.shareServiceUrl } : {}),
  });
  supervisor.cards.setAnsweredListener((card, said) => void cardLinks.answered(card.id, said));
  const terminalStepsUse = { homeName, tasks, supervisor, devices, workDevices, standIns };
  const terminalSteps = startTerminalSteps({
    ...terminalStepsUse,
    tell: (wake) => gm.notifyOp(wake, "agent"),
  });
  const { observe: observeFseventsd, fileEvents } = startHomeFseventsd({
    homeName,
    app: host.app,
    watched: fseventsdWatched,
    supervisor,
    settings,
    standIns,
    homeDevices,
  });
  attachComputerNotices(homeDevices, {
    tasks,
    moves: supervisor.moves,
    cards: supervisor.cards,
    here: leftBehind,
    work: workDevices,
    notify: (wake) => notifyGm(wake, "scheduled"),
    steer: (taskId, wake) => supervisor.steer.heavyRunQuiet(taskId, wake),
    steerProgram: (taskId, wake) => supervisor.steer.programEvent(taskId, wake),
    steerOverAsk: (taskId, wake) => supervisor.steer.heavyRunOverAsk(taskId, wake),
    inbox,
    observeDaemon: observeFseventsd,
    workPosture: (record) => supervisor.postures.workPosture(record),
    onHomeMac: (id) => homeDevices.pairing.onThisMac(id),
    broadcast: broadcastEvent,
    waitingMoves: waitingMovesOf({ tasks, studio: supervisor, automatic: automaticPlacement }),
  });
  // The freeze recorder, in alpha builds only (docs/freeze-recorder.md).
  const freezeRecorder = startHomeFreezeRecorder({
    host,
    paths,
    build: () => readSelfSourceIdentity(sourceLocation),
    steps: passSteps,
    projects: () => repos.list(),
    notify: (wake) => notifyGm(wake, "scheduled"),
    tasks,
    largestPrograms: homeDevices.largestPrograms,
  });
  holdSeat = (accountId) => gm.holdSeatFor(accountId);
  if (!options.paused) {
    scheduler.start(ticker);
    projectFiles.start(ticker);
  }
  // Your asks (docs/task-board.md, "Your asks"), with the tag waits' reader.
  const asks = startHomeAsks({
    tasks,
    taskProtocol,
    supervisor,
    repos,
    sourceLocation,
    starter,
    devices,
    work: workDevices,
    ticker,
    broadcast: broadcastEvent,
  });
  const savedOutsideData = startHomeSavedOutsideData({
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
    setAside: homeDevices.setAsideWords(ticker.now, () => settings.getGmClaudeSession()),
    scheduleStore,
    inbox,
    ticker,
  });
  // Before boot recovery: its cut-off sweep reads accounts through it.
  const { providerViews, computerPort } = startHomeComputerPort({
    own,
    auth,
    claudeBackend,
    forgeSignIns,
    homeQuota,
    settings,
    slots,
    gm,
    supervisor,
    emit,
    firstRun: () => firstLaunch.firstRun,
    now: ticker.now,
    tasks,
    workspace,
    policy,
    homeDevices,
    placedCopies: placed.copies,
    saidPolicies,
    newModels: boardNewModels,
    ownFiles: () => files.own,
  });
  // A folder on a computer that runs work, added as a project (docs/fleet.md, "A folder on another computer").
  const folderComputers = folderComputersOf(computerPort, () => files.computers());
  repos.bindFolders(folderComputers, (...args) => files.fetchCopy(...args));
  projectSetups.bindFolders({
    at: folderComputers,
    reachable: () =>
      files
        .computers()
        .filter(
          (computer) =>
            computer.inReach && computerPort.at(computer.id).supports(FOLDER_BUNDLE_CHANGE),
        ),
    homeName,
  });
  if (!options.paused) ticker.start();
  homeJobs.attachOwners({ gm, supervisor, broadcastEvent });
  // Boot recovery (bootRecovery.ts): safe mode, unfinished steer copies, each job end the last
  // run left, then the cut-off, inbox and idle sweeps; supervision-lane wakes go to the GM.
  const recovered = options.paused
    ? undefined
    : recoverAtBoot({
        enteredSafeMode,
        jobs: jobEnds,
        supervisor,
        inbox,
        sweepRead: startReads.sweep,
        now: ticker.now,
        broadcastEvent,
      });
  const { claudeCards, syncClaudeCards, syncSignInAgain } = startHomeAccountCards({
    deviceSignIns,
    computerPort,
    homeRouting,
    tasks,
    placed,
    supervisor,
    ticker,
    router,
    broadcastEvent,
    offerAnswers,
    vault,
    homeQuota,
    gm,
    scheduleWorkPresentation: (trigger) => scheduleWorkPresentation(trigger),
  });
  const accountUpkeep = startHomeAccountUpkeep({
    own,
    deviceSignIns,
    computerPort,
    slots,
    flagship,
    broadcastEvent,
    homeDevices,
    placedWork,
    onDeviceCredits: credits.onDeviceCredits,
    scheduleWorkPresentation: (trigger) => scheduleWorkPresentation(trigger),
    supervisor,
    deviceSetup,
    syncClaudeCards,
    syncSignInAgain,
    claudeCards,
    ticker,
    quota,
    gm,
    reconcileFirstRun: () => reconcileFirstRun(),
    step,
  });
  workComputers = () => deviceSignIns.deviceIds().map((deviceId) => computerPort.at(deviceId));
  imageSignIns = (machineId) => computerPort.atMachine(machineId).signIns.now();
  gm.startDeliveryAtBoot();
  const homeCredits = startHomeCredits({
    homeQuota,
    vault,
    quota,
    deviceSignIns,
    computerPort,
    cards: supervisor.cards.hostCards,
    models: decisions,
    version: host.app.version,
    broadcastEvent,
    offerAnswers,
  });
  credits.attach(homeCredits);
  modelNews = accountUpkeep.modelNews;
  const sweeps = accountUpkeep.startSweeps(homeCredits);
  onQuotaRefreshed = sweeps.onQuotaRefreshed;
  onCatalogSettled = sweeps.onCatalogSettled;
  // The first launch and the startup note (firstLaunch.ts).
  const firstLaunch = startFirstLaunch({
    host,
    paths,
    standIns,
    settings,
    routing: { gmRoutableModels: homeRouting.gmRoutableModels, availableModels },
    flagship,
    localOrchestrator,
    vault,
    auth,
    gm,
    tasks,
    cards: cardStore,
    repos,
    hasConnections: () => integrations.hasConnections() || devices.mayHoldDevices(),
    supervisor,
    cardDrafts,
    sharing,
    deviceSetup,
    now: ticker.now,
    emit,
  });
  reconcileFirstRun = () => firstLaunch.reconcile();
  onCardsChanged = () => {
    firstLaunch.cardsChanged();
    games.keepBuilding.soon();
    // A revision of the card in front reaches a call's voice with its new version.
    calls.cardsChanged();
  };
  onCardPlaced = (card) => firstLaunch.cardPlaced(card);
  onPersonTurnAccepted = () => firstLaunch.personTurnAccepted();
  eventSeam.attachFirstLaunch((taskId) => firstLaunch.helperStarted(taskId));
  firstLaunch.begin();
  const stopAccountIntervals = sweeps.startIntervals();
  const observe = startHomeObserve({
    host,
    db,
    tasks,
    settings,
    repos,
    gm,
    helperTranscript,
    supervisor,
    eventSeam,
  });
  // The daily read of each phone's box of letters (docs/phone-push.md, "Letters").
  if (!options.paused) notifier.start();
  const updateChecker = startHomeUpdateChecker({
    host,
    supervisor,
    policy,
  });
  // Boot recovery's idle sweep runs on a turn of its own, after the rest of
  // the start above, and the quota's first reading on the turn after it: the
  // gate sweep and cards a reading moves made the first of those stretches
  // too long on a slow processor. The services return, and the
  // window opens, once both have run, and the start's held presentation pass
  // and board push wait from then.
  await recovered;
  if (!options.paused) {
    await afterDueTimers();
    quota.start();
  }
  presentation.startEnded();
  startTimings.mark("gm-wiring");
  startTimings.finish();
  return {
    paths,
    someoneHere,
    recordDatabase: db,
    cardFiles: homeCardFileReads((cardId) => cardStore.get(cardId), paths, files),
    cardDrafts,
    personPlaces,
    timeline,
    auth,
    vault,
    setKeepGoingOnCredits: credits.setKeepGoingOnCredits,
    setBudget: (accountId, budget) => homeQuota.setBudget(accountId, budget),
    moveBeforeDisconnect: (key) =>
      claudeCards.disconnect(key, (id) => supervisor.moves.noteDisconnect(id)),
    claudeSignInEnded: claudeCards.signInEnded,
    redeemSavedReset: credits.redeemSavedReset,
    setUseSavedResets: credits.setUseSavedResets,
    codexSignedIn: (accountId) => vault.codexSignedIn(accountId),
    flagship,
    scheduler,
    projectFiles,
    projectRunbooks,
    projectPanels,
    ticker,
    step,
    jobs,
    stopGameChecks: () => {
      changeDelivery.games.dispose();
      changeDelivery.judge.dispose();
      gameDiaries.dispose();
    },
    shellGroups,
    providerViews,
    computerPort,
    policy,
    localYes: yesAtHome.localYes,
    hooks: homeOwn.homeHooks,
    saidPolicies,
    claudePolicy: async () => {
      const read = await readClaudeWorkSettings(claudeWorkSettings).catch(() => undefined);
      return read ? claudeStudioMode(read) : null;
    },
    availableModels,
    slots,
    servedModels: served,
    decisions,
    eventScreenOffer,
    corrections,
    tagging,
    stopLivenessSweep: () => {
      awake.stop();
      stopPolicyPush();
      yesAtHome.stop();
      stopTailscalePolicy();
      if (!options.policy) policy.stop();
      stopAccountIntervals();
      // The daily read of each phone's box of letters (docs/phone-push.md, "Letters").
      notifier.stop();
      // Each shared card's owner connection to the share service.
      cardLinkInput.stop();
      return usageRoutes.stop(() => usage.usageReporter.stop().then(() => org.telemetry.stop()));
    },
    stopWorkPresentation: () => workPresentation.dispose(),
    stopStartReads: startReads.stop,
    stopGitRoute: () => gitRoute.close(),
    supervisor,
    tasks,
    taskProtocol,
    askBoard: asks.board,
    stopAsks: asks.stop,
    gm,
    firstRun: firstLaunch.firstRun,
    localOrchestrator,
    observe,
    studioLive,
    usage: { ...usageReads(usageStore, slots, recordReader), ...usageRoutes.reads },
    costLimit: {
      view: () => appCostLimitView(),
      set: async (limit) => {
        settings.setTaskCostLimit(limit);
        return appCostLimitView();
      },
    },
    pluginFetch: createMediatedFetch(),
    sql,
    agentSqlService,
    recordReader,
    personal,
    removePanel,
    removeRunbook,
    addPlugin,
    listings,
    panelMounts,
    get browsers() {
      return readBrowsers();
    },
    ...(browserData ? { browserData } : {}),
    browserDisabled,
    ...(taskCommands ? { taskCommands } : {}),
    launchWatch,
    runNote,
    repos,
    gameEditors: new GameEditors({ repos, notebook: gameNotebook, steer: supervisor.steer }),
    gamePaths,
    gamePlay,
    gameDiaries,
    freshChoices: games.freshChoices,
    playerMail,
    gameMemories: games.gameMemories,
    gameNotebook,
    projectSetups,
    projectContributions,
    projectChanges,
    settingPress,
    teamQueueLeft,
    batches,
    workspace,
    forges: forgeSignIns,
    integrations,
    integrationInbox,
    integrationDiscord,
    secrets,
    secretBrings,
    savedOutsideData,
    keptFiles,
    ...homeDeviceServices(homeDevices),
    ownComputerName: sourceComputer,
    ownAwakeLine: () => awake.line(null),
    settledBeforeAct,
    computers,
    // The committed source a computer matched to this run from source builds.
    homeSource: () => (starter ? homeSourceOf(starter) : null),
    tailscale,
    freezeRecorder,
    automaticPlacement,
    computerDirections,
    placed,
    keptRunning,
    leftovers: leftoverPrograms,
    webSearchKeys,
    liveVoice,
    calls,
    images,
    playtests,
    forgeChanges: forges.changes,
    homeForges: forges,
    forgeAccountToAdd: forges.accountToAdd,
    broadcastEvent,
    activityRun: eventSeam.activityRun,
    quota,
    // Opening Settings reads each account's list unless it was tried in the
    // last ten periods (ten minutes in a packaged app); nothing waits on it.
    allowanceOpened: () => {
      void readStale(SETTINGS_READ_GAP_TICKS * ticker.periodMs);
      return antigravity.opened();
    },
    checkModels: checkAccount,
    ...settingsAndRunbooks,
    setupNotice,
    preferences,
    sharing,
    reports: new OutputReports(sharing, {
      card: (cardId) => cardStore.get(cardId) ?? cardStore.past(cardId) ?? null,
      taskProvider: (taskId) => newestProvider(tasks.archive.recordedSessions(taskId)),
      gmProvider: () => gm.modelRef()?.provider ?? null,
    }),
    cardLinks,
    cardLinkInput,
    activity,
    knowledge,
    story,
    updateChecker,
    adminSteps: new HomeAdminSteps({
      host,
      standIns,
      terminalSteps,
      fileEvents,
      updateChecker,
      devices: () => devices.list(),
      showing: (id) => supervisor.cards.get(id)?.status === "ready",
    }),
  };
}
