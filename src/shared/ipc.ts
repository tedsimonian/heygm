import { z } from "zod";
import { callAskSchema, sharedCallSchema } from "./callShare";
import { cardDraftSchema } from "./cardDrafts";
import { cardLinkInputCountsSchema } from "./cardLinkInput";
import { cardLinksViewSchema } from "./cardLinks";
import { cardOverlaySchema } from "./cardOverlay";
import { cardsSnapshotSchema, cardThreadSchema } from "./cards";
import { activityChannels } from "./channels/activity";
import { callChannels } from "./channels/call";
import { cardChannels } from "./channels/cards";
import { type ChannelDeclaration, okSchema } from "./channels/common";
import { deviceChannels } from "./channels/devices";
import { gameChannels } from "./channels/game";
import { knowledgeChannels } from "./channels/knowledge";
import { modelChannels } from "./channels/models";
import { ownWindowChannels, ownWindowPushes } from "./channels/ownWindow";
import { panelChannels } from "./channels/panels";
import { playtestChannels } from "./channels/playtest";
import { secretsChannels } from "./channels/secrets";
import { settingsChannels } from "./channels/settings";
import {
  presenceSchema,
  shellChannels,
  windowFenceSchema,
  windowStateSchema,
} from "./channels/shell";
import { signInChannels } from "./channels/signIns";
import { storyChannels } from "./channels/story";
import { talkChannels } from "./channels/talk";
import { taskChannels } from "./channels/tasks";
import { upkeepChannels } from "./channels/upkeep";
import { workChannels } from "./channels/work";
import {
  computerPresenceSchema,
  deviceAddressesSchema,
  deviceViewSchema,
  thisMacSchema,
} from "./devices";
import { dictationSettingsSchema } from "./dictation";
import { gmEventSchema } from "./events";
import { forgesViewSchema } from "./forges";
import { gameDiarySchema } from "./game/diary";
import { gameMemorySchema } from "./game/pastChoices";
import { playerMailViewSchema } from "./game/playerPlaces";
import { gmsViewSchema } from "./gms";
import { homeMoveProgressSchema } from "./homeMove";
import { integrationsViewSchema } from "./integrations";
import {
  isPanelCommandId,
  MOVE_KEY_NAMES,
  type MoveKey,
  type PanelCommandId,
  SHELL_COMMAND_IDS,
  type ShellCommandId,
} from "./keyboard";
import { keymapSnapshotSchema, nextKeysSchema } from "./keymap";
import { keyRemindersSchema } from "./keyReminders";
import { callLiveSchema } from "./liveVoice";
import { managedPolicySchema } from "./managedPolicy";
import { nearbyMacsViewSchema } from "./nearbyMacs";
import { lendAskSchema, lentDraftSchema } from "./overlayDraft";
import { appPanelsSchema } from "./personal/appPanels";
import { personalSnapshotSchema, personalStoreChangeSchema } from "./personal/manifest";
import { playtestViewSchema } from "./playtest";
import { shellPreferencesSchema } from "./preferences";
import { authNoticeSchema, authPromptSchema } from "./providers";
import { quotaSnapshotViewSchema } from "./quota";
import { releaseNotesViewSchema } from "./releaseTracking";
import { computerResourcesSchema } from "./resources";
import { sharingViewSchema } from "./sharing";
import { deviceSignInEventSchema, deviceSignInsSchema } from "./signIns";
import { standbyViewsSchema } from "./standby";
import { deviceTailscaleSchema, tailscaleStatusSchema } from "./tailscale";
import { taskBrowserFrameSchema } from "./taskBrowser";
import { taskBoardDeltaSchema, taskBoardSchema } from "./tasks";
import { voiceDownloadProgressSchema } from "./voice";

/**
 * The typed IPC contract. Every invoke channel is declared here, in a group
 * of channels under ./channels/ that `invokeContract` spreads in, with zod
 * schemas for both directions: main validates the request args before the
 * handler runs, the preload validates the response before handing it to the
 * renderer. Raw Pi events never appear here - main normalizes them to the
 * GmEvent union first (docs/architecture.md section 4).
 *
 * Each channel also declares the SURFACE it belongs to (daemon study D0,
 * data/daemon-process-study-s1 section 4.5):
 *
 * - "core" channels are served by the application core, which knows nothing
 *   about the desktop shell. They are the protocol proper.
 * - "host" channels are the desktop shell's own surface - the window, the
 *   frames it serves to the renderer, the browser it opens links in,
 *   the folder picker and microphone priming. A host other than Electron would answer these
 *   itself rather than asking the core.
 *
 * Both surfaces ride the Electron IPC transport inside the app. The core
 * surface also rides the connection a paired device uses (docs/connection.md),
 * so every core channel declares its REACH as well:
 *
 * - "views" channels may also be asked by a paired view - the app on another
 *   Mac showing this one: talking, cards and their threads, task records and
 *   their bar, and the reads that draw them.
 * - "home" channels are answered only for this Mac's own window: settings,
 *   sign-ins and accounts, project setup, voice, added panels, Observe, SQL,
 *   and anything that acts on this Mac's own screen. The connection refuses
 *   them, whatever the asker says.
 * - "work" channels are asked only by a computer that runs work, about a
 *   helper's conversation it holds for this home (src/shared/work.ts):
 *   the window and a view are refused them.
 */

export { PROTOCOL_MAJORS_BEHIND, PROTOCOL_VERSION, VIEW_FLOOR } from "./protocolVersion";

/**
 * What this home serves beyond its channel set, by name, so a client hides
 * what a home lacks instead of reasoning about version numbers. A client
 * ignores a name it does not know. `connection`: paired devices reach this
 * home over the connection, with numbered pushes and catch-up after a drop
 * (docs/connection.md).
 */
export const HOME_CAPABILITIES = ["connection"] as const;

const appInfoSchema = z.object({
  ok: z.literal(true),
  version: z.string(),
  platform: z.string(),
  /** The contract version this app speaks; see PROTOCOL_VERSION. */
  protocolVersion: z.string(),
  /** See HOME_CAPABILITIES; open names, so a newer home's list still parses. */
  capabilities: z.array(z.string().min(1).max(64)).max(64),
  /** Named additive changes, as advertised by the connection welcome. */
  changes: z.array(z.string()).optional(),
});
export type AppInfo = z.infer<typeof appInfoSchema>;

const healthcheckChannels = {
  "gm:app:healthcheck": {
    effect: "read",
    surface: "core",
    reach: "views",
    request: z.tuple([]),
    response: appInfoSchema,
  },
} as const satisfies Record<string, ChannelDeclaration>;

// Name the groups in the public type so declaration emit need not flatten every schema.
type InvokeContract = typeof healthcheckChannels &
  typeof talkChannels &
  typeof deviceChannels &
  typeof cardChannels &
  typeof signInChannels &
  typeof modelChannels &
  typeof playtestChannels &
  typeof upkeepChannels &
  typeof callChannels &
  typeof knowledgeChannels &
  typeof storyChannels &
  typeof taskChannels &
  typeof settingsChannels &
  typeof secretsChannels &
  typeof shellChannels &
  typeof activityChannels &
  typeof panelChannels &
  typeof ownWindowChannels &
  typeof gameChannels &
  typeof workChannels;

export const invokeContract: InvokeContract = {
  ...healthcheckChannels,
  ...talkChannels,
  ...deviceChannels,
  ...cardChannels,
  ...signInChannels,
  ...modelChannels,
  ...playtestChannels,
  ...upkeepChannels,
  ...callChannels,
  ...knowledgeChannels,
  ...storyChannels,
  ...taskChannels,
  ...settingsChannels,
  ...secretsChannels,
  ...shellChannels,
  ...activityChannels,
  ...panelChannels,
  ...ownWindowChannels,
  ...gameChannels,
  ...workChannels,
} as const satisfies Record<string, ChannelDeclaration>;

export type InvokeChannel = keyof typeof invokeContract;
export type InvokeRequest<C extends InvokeChannel> = z.infer<(typeof invokeContract)[C]["request"]>;
export type InvokeResponse<C extends InvokeChannel> = z.infer<
  (typeof invokeContract)[C]["response"]
>;

/** Invoke channels the core answers - the protocol proper. */
export type CoreInvokeChannel = {
  [C in InvokeChannel]: (typeof invokeContract)[C]["surface"] extends "core" ? C : never;
}[InvokeChannel];

/** Invoke channels the desktop shell answers for itself. */
type HostInvokeChannel = Exclude<InvokeChannel, CoreInvokeChannel>;

export const INVOKE_CHANNELS = Object.keys(invokeContract) as InvokeChannel[];

function isCoreInvokeChannel(channel: InvokeChannel): channel is CoreInvokeChannel {
  return invokeContract[channel].surface === "core";
}

export const CORE_INVOKE_CHANNELS = INVOKE_CHANNELS.filter(isCoreInvokeChannel);
export const HOST_INVOKE_CHANNELS = INVOKE_CHANNELS.filter(
  (channel): channel is HostInvokeChannel => !isCoreInvokeChannel(channel),
);

/**
 * Core channels a paired view may ask as well as this computer (see
 * ChannelReach): one rule for every view, whatever started its GM
 * (docs/connection.md, "Requests").
 */
type ViewInvokeChannel = {
  [C in CoreInvokeChannel]: (typeof invokeContract)[C]["reach"] extends "views" ? C : never;
}[CoreInvokeChannel];

export function isViewInvokeChannel(channel: CoreInvokeChannel): channel is ViewInvokeChannel {
  return invokeContract[channel].reach === "views";
}

export const VIEW_INVOKE_CHANNELS = CORE_INVOKE_CHANNELS.filter(isViewInvokeChannel);

/** Core channels only a computer that runs work asks (see ChannelReach). */
export type WorkInvokeChannel = {
  [C in CoreInvokeChannel]: (typeof invokeContract)[C]["reach"] extends "work" ? C : never;
}[CoreInvokeChannel];

export function isWorkInvokeChannel(channel: CoreInvokeChannel): channel is WorkInvokeChannel {
  return invokeContract[channel].reach === "work";
}

export const WORK_INVOKE_CHANNELS = CORE_INVOKE_CHANNELS.filter(isWorkInvokeChannel);

/**
 * What only the person at this computer answers, in its own window
 * (docs/managed-policy.md, "A yes on this computer"): a command never
 * reaches them, as the studio's programs run commands.
 */
export const PERSON_HERE_CHANNELS: ReadonlySet<CoreInvokeChannel> = new Set<CoreInvokeChannel>([
  "gm:local-yes:answer",
  "gm:local-yes:end",
]);

/**
 * Core channels only the window's own program asks, never its page nor the
 * person's command: Join by its address's link, which stays in the main
 * process (docs/view.md, "Joining by its address"), and a reset's undoing
 * and a reset asked by a computer that controls this one, which each only
 * follow the system's own confirmation (docs/reset.md), and setting up an
 * approving device confirmed on such a computer (docs/secrets.md), a Copy
 * value the window beside a command writes (`window-secret-copy.md`), and an
 * SSH run’s grant and receipt (docs/required-actions.md). The desktop adapter
 * serves the page none of them (`src/main/ipc/index.ts`), and
 * `heygm-axi` reaches none (`commandReaches`).
 */
export const PROGRAM_ONLY_CHANNELS: ReadonlySet<CoreInvokeChannel> = new Set<CoreInvokeChannel>([
  "gm:devices:link-at",
  "gm:app:reset-prepare",
  "gm:secrets:paired-copy",
  "gm:home-reset:start",
  "gm:admin-step:home",
  "gm:secrets:enroll-confirm",
  "gm:own-window:secret-copy",
]);

/**
 * Zod-parses one invoke request against the contract. The single place a
 * request is admitted, so every transport validates identically rather than
 * each adapter re-deciding.
 */
export function parseInvokeRequest<C extends InvokeChannel>(
  channel: C,
  rawArgs: unknown,
): InvokeRequest<C> {
  const parsed = invokeContract[channel].request.safeParse(rawArgs);
  if (!parsed.success) {
    throw new Error(`Rejected ${channel}: ${refusalReason(parsed.error.issues)}`);
  }
  return parsed.data as InvokeRequest<C>;
}

/**
 * Why a request was refused. A string over its limit names its field and
 * the limit, since a caller can fix that by itself (an MCP
 * server's long name read as "malformed request"); any other refusal stays
 * "malformed request", which says nothing of the request's shape.
 */
function refusalReason(issues: readonly z.core.$ZodIssue[]): string {
  const tooLong = issues.map((issue) => {
    const field = issue.path.findLast((key) => typeof key === "string");
    return issue.code === "too_big" && issue.origin === "string" && field !== undefined
      ? // i18n-exempt: a refusal for the program that sent the request; a form words its own limit first
        `${field} is longer than ${issue.maximum} characters`
      : undefined;
  });
  return tooLong.length > 0 && tooLong.every((reason) => reason !== undefined)
    ? tooLong.join("; ")
    : // i18n-exempt: a refusal for the program that sent the request, as it always read
      "malformed request";
}

/**
 * A window command the shell page runs (docs/keyboard.md): the main process
 * sends its id, not the key or typed text. The optional flag requests
 * acknowledgment only if a single-letter shortcut runs.
 */
const shellCommandSchema = z.object({
  letter: z.literal(true).optional(),
  command: z.union([
    z.enum(SHELL_COMMAND_IDS as [ShellCommandId, ...ShellCommandId[]]),
    // A panel's command, by its id alone (docs/keyboard.md, "A panel's commands").
    z
      .string()
      .max(64)
      .refine(isPanelCommandId, "a panel command's id")
      .transform((id) => id as PanelCommandId),
  ]),
});

/** A movement command's key, for the frame that holds focus (docs/keyboard.md). */
const moveKeySchema = z.object({
  key: z.enum(MOVE_KEY_NAMES as [MoveKey, ...MoveKey[]]),
  frame: z.uuid(),
});

/** A key Keyboard settings recorded, as the main process heard it (docs/keyboard.md). */
const recordedKeySchema = z.object({
  key: z.string().min(1).max(32),
  code: z.string().max(32),
  meta: z.boolean(),
  ctrl: z.boolean(),
  alt: z.boolean(),
  shift: z.boolean(),
});
export type RecordedKey = z.infer<typeof recordedKeySchema>;

/** A page to open in a browser, by its address (`gm:app:open-page`). */
export const openPageSchema = z.object({ url: z.string().min(1).max(4096) }).strict();

/** A return's id, as the GM's computer names a waiting sign-in's (src/core/signInReturns.ts). */
export const signInReturnIdSchema = z.string().min(1).max(64);

/**
 * A sign-in page whose browser comes back to the GM's computer's
 * loopback address at `port`, and the return's id
 * (`gm:app:sign-in-page`, src/core/signInReturns.ts).
 */
export const signInPageSchema = z
  .object({
    url: z.string().min(1).max(4096),
    id: signInReturnIdSchema,
    port: z.number().int().min(1).max(65_535),
  })
  .strict();

/** The sign-in a return waited for stopped waiting (`gm:app:sign-in-ended`). */
export const signInEndedSchema = z.object({ id: signInReturnIdSchema }).strict();

/** Push channels (main to renderer). Payloads are validated in the preload. */
export const pushContract = {
  "gm:secrets:changed": { payload: z.object({}), surface: "core" },
  /** A project's story changed: a page, a suggestion, or which task read what (docs/story.md). */
  "gm:story:changed": { payload: z.object({}), surface: "core" },
  "gm:event": { payload: gmEventSchema, surface: "core" },
  // Desktop transport only: the core and paired computers keep individual events.
  "gm:events": { payload: z.array(gmEventSchema), surface: "host" },
  "gm:cards": { payload: cardsSnapshotSchema, surface: "core" },
  // One card's thread, whole, after any message lands on it.
  "gm:cards:thread": { payload: cardThreadSchema, surface: "core" },
  // One open card's draft, whole, after a window changed it: a `live`
  // frame to each view whose hello lists `card-drafts`, never numbered or
  // kept (docs/connection.md, "Live pushes").
  "gm:cards:draft": { payload: cardDraftSchema, surface: "core" },
  // The playtester's whole view: a game waiting for a yes, one being played, or an engine found.
  "gm:playtest:changed": { payload: playtestViewSchema, surface: "core" },
  // A picture of a game being built was taken, or its job closed: every diary, without the pictures.
  "gm:game:building-changed": { payload: z.string(), surface: "core" },
  "gm:game:mail-changed": { payload: playerMailViewSchema, surface: "core" },
  "gm:game:memory-changed": { payload: gameMemorySchema, surface: "core" },
  "gm:game:diaries-changed": { payload: z.array(gameDiarySchema), surface: "core" },
  // The person clicked a card's notification: the window takes which card
  // (`gm:cards:take-notified`) and brings it to the front (src/main/notifiedCard.ts).
  "gm:cards:notified": { payload: z.object({}), surface: "host" },
  "gm:auth:prompt": { payload: authPromptSchema, surface: "core" },
  "gm:auth:notice": { payload: authNoticeSchema, surface: "core" },
  "gm:quota": { payload: quotaSnapshotViewSchema, surface: "core" },
  "gm:models:changed": { payload: okSchema, surface: "core" },
  // The live board, whole, rebuilt from SQLite after each commit and
  // coalesced like gm:cards; `seq` orders pushes (task-system P3).
  "gm:tasks": { payload: taskBoardSchema, surface: "core" },
  // After the first push the board rides as deltas on the same seq: what
  // changed since the last push, applied by the client, resynced from
  // gm:tasks:board on a gap.
  "gm:tasks:delta": { payload: taskBoardDeltaSchema, surface: "core" },
  // Personal extensions: the whole snapshot on any change (a file saved, a
  // presence key written, a task on an extension starting or ending), and
  // one notice per store write so a panel re-reads only its own keys.
  "gm:plugins:personal": { payload: personalSnapshotSchema, surface: "core" },
  "gm:plugins:db": { payload: personalStoreChangeSchema, surface: "core" },
  // The app's own panels a view may draw, whole, when the set whose gate is open changes.
  "gm:plugins:app-panels": { payload: appPanelsSchema, surface: "core" },
  // Dictation is changed only in Settings; every renderer reads the saved choice.
  "gm:settings:dictation": { payload: dictationSettingsSchema, surface: "core" },
  // The person's preferences, whole, after every write: the value of the
  // `shell.preferences` read, so the window applies a change the GM
  // made the moment it lands (talk-to-personalize Step 1).
  "gm:shell:preferences": { payload: shellPreferencesSchema, surface: "core" },
  // The two switches, whole, after every write (roadmap 1.4).
  "gm:sharing": { payload: sharingViewSchema, surface: "core" },
  // Cards shared as links and the allowance, whole, after every change (docs/card-links.md).
  "gm:card-links": { payload: cardLinksViewSchema, surface: "core" },
  // Which cards have votes and notes from their links, and how many, whole, after every change; never the words.
  "gm:card-link-input": { payload: cardLinkInputCountsSchema, surface: "core" },
  // The release notes the app showed, whole, after a new one is shown.
  "gm:release-notes": { payload: releaseNotesViewSchema, surface: "core" },
  // The sign-ins where projects live, whole, after every change (PR 1.2).
  "gm:forges": { payload: forgesViewSchema, surface: "core" },
  // The integrations, whole, after every change to one or to a sign-in it reads.
  "gm:integrations": { payload: integrationsViewSchema, surface: "core" },
  // The whisper model download the renderer drives; the shell serves it.
  "gm:voice:progress": { payload: voiceDownloadProgressSchema, surface: "core" },
  // Your devices, whole, after any change to the list or to what the home
  // reads of a computer that runs work (docs/devices.md, "Your devices").
  "gm:computers:presence": { payload: z.array(computerPresenceSchema), surface: "core" },
  "gm:devices": { payload: z.array(deviceViewSchema), surface: "core" },
  "gm:computers:resources": { payload: computerResourcesSchema, surface: "core" },
  // Where devices find this Mac, whole, after it reads differently - the
  // person's choice, or this Mac's network moving (docs/devices.md).
  "gm:devices:addresses": { payload: deviceAddressesSchema, surface: "core" },
  // Built-in Tailscale device status, whole, after every state change.
  "gm:devices:tailscale": { payload: tailscaleStatusSchema, surface: "core" },
  // The GM's computer's administrator policy changed (docs/managed-policy.md).
  "gm:policy": { payload: managedPolicySchema, surface: "core" },
  "gm:policy:worker": { payload: z.null(), surface: "core" },
  "gm:devices:tailscale:devices": { payload: z.array(deviceTailscaleSchema), surface: "core" },
  // Where moving the GM to another computer stands, whole, at each
  // change (docs/devices.md, "Moving the GM").
  "gm:home-move:progress": { payload: homeMoveProgressSchema, surface: "core" },
  "gm:standby:views": { payload: standbyViewsSchema, surface: "core" },
  // Macs nearby, whole, whenever the list reads differently while it is looked for.
  "gm:devices:nearby": { payload: nearbyMacsViewSchema, surface: "core" },
  // Each computer that runs work and what it is signed in to, whole, after
  // every change; and one step of a sign-in running on one of them.
  "gm:devices:sign-ins": { payload: z.array(deviceSignInsSchema), surface: "core" },
  "gm:devices:sign-in": { payload: deviceSignInEventSchema, surface: "core" },
  // What this app is on its Mac, whole, after every change (docs/view.md).
  "gm:devices:this-mac": { payload: thisMacSchema, surface: "host" },
  // The GMs this computer keeps, whole, after every change and check.
  "gm:devices:gms": { payload: gmsViewSchema, surface: "host" },
  "gm:devices:local-tailscale": { payload: tailscaleStatusSchema, surface: "host" },
  // A key this window heard for one of the shell's commands, by the command's id.
  "gm:keyboard:command": { payload: shellCommandSchema, surface: "host" },
  // A movement command's key for the frame holding focus, named by the
  // frame the main process saw holding it (docs/keyboard.md, "Moving by a key of your own").
  "gm:keyboard:move": { payload: moveKeySchema, surface: "host" },
  // The window took a key for itself, which the page heard nothing of, nor any
  // key's release after it until the next goes down; which key stays unsaid.
  "gm:keyboard:taken": { payload: z.object({}), surface: "host" },
  // The window's keys, whole, after every install.
  "gm:keyboard:keymap": { payload: keymapSnapshotSchema, surface: "host" },
  // A key pressed while Keyboard settings records one.
  "gm:keyboard:recorded": { payload: recordedKeySchema, surface: "host" },
  // The key reminder's switch and the keys pressed, whole, after every change
  // (docs/keyboard.md, "The key reminder").
  "gm:keyboard:reminders": { payload: keyRemindersSchema, surface: "host" },
  // The window took a two-key shortcut's first key and waits for the second:
  // each pair that may follow, for the next-keys hint, or null once it stopped.
  "gm:keyboard:next": { payload: nextKeysSchema, surface: "host" },
  // The card overlay's switch and key changed (docs/card-overlay.md).
  "gm:overlay:settings": { payload: cardOverlaySchema, surface: "host" },
  // The call another page of this program holds now, or null once none does (docs/live-voice.md).
  "gm:call:shared": { payload: sharedCallSchema.nullable(), surface: "host" },
  // To the page holding the call: what another page, or the mute key, asks of it.
  "gm:call:asked": { payload: callAskSchema, surface: "host" },
  // The overlay's panel is going: its page settles its unsent words, then asks to hide.
  "gm:overlay:leave": { payload: z.object({}), surface: "host" },
  // The overlay is opening: the window lends its unsent message by answering `gm:composer:lent`.
  "gm:composer:lend-ask": { payload: lendAskSchema, surface: "host" },
  // The overlay went: the message it was lent comes back, taken only while the window's box is as it lent it.
  "gm:composer:hand-back": { payload: lentDraftSchema, surface: "host" },
  // Words are kept - the overlay went with words no window lent for, or a window typed in as they came
  // gave them back: a window with an empty box takes them (`gm:composer:take-kept`).
  "gm:composer:kept": { payload: z.object({}), surface: "host" },
  // The window filled the screen or stopped filling it.
  "gm:window:state": { payload: windowStateSchema, surface: "host" },
  // Someone came back to this computer or left it (src/main/presence.ts).
  "gm:window:presence": { payload: presenceSchema, surface: "host" },
  // The fence the window asked for, behind every push it was sent before it.
  "gm:window:fence": { payload: windowFenceSchema, surface: "host" },
  // One picture of a watched task's page, to whoever watches it alone: a
  // window here, or a connection as a `live` frame, never numbered or kept
  // (docs/task-browser.md, "The view"; docs/connection.md, "Live pushes").
  "gm:browser:frame": { payload: taskBrowserFrameSchema, surface: "core" },
  // A call's state, the voice's speech and its words, to the window or
  // connection that started it alone, unnumbered and never kept
  // (docs/live-voice.md, "Audio").
  "gm:call:live": { payload: callLiveSchema, surface: "core" },
  // A page the GM would open in a browser for a view's request,
  // such as a sign-in's, or any page when a command started it and nobody
  // sits at its computer: each computer that controls it opens the page
  // instead (docs/view.md, "Pages it would open").
  "gm:app:open-page": { payload: openPageSchema, surface: "core" },
  // A sign-in page whose browser comes back to the GM's own loopback
  // address, for each computer that controls it to open and catch its return
  // at that port, until the sign-in ends (docs/view.md, "A sign-in that
  // returns to the GM's computer").
  "gm:app:sign-in-page": { payload: signInPageSchema, surface: "core" },
  "gm:app:sign-in-ended": { payload: signInEndedSchema, surface: "core" },
  // The person's own input came from a paired phone or iPad: each window's
  // program untouched in the moments before says nobody is at its computer
  // until its next touch (`gm:window:someone-here`; docs/phone-push.md).
  "gm:window:person-on-phone": { payload: z.strictObject({}), surface: "core" },
  ...ownWindowPushes,
} as const;

export type PushChannel = keyof typeof pushContract;
export type PushPayload<C extends PushChannel> = z.infer<(typeof pushContract)[C]["payload"]>;

/** Push channels the core emits; a second client would subscribe to these. */
export type CorePushChannel = {
  [C in PushChannel]: (typeof pushContract)[C]["surface"] extends "core" ? C : never;
}[PushChannel];

export const PUSH_CHANNELS = Object.keys(pushContract) as PushChannel[];

function isCorePushChannel(channel: PushChannel): channel is CorePushChannel {
  return pushContract[channel].surface === "core";
}

export const CORE_PUSH_CHANNELS = PUSH_CHANNELS.filter(isCorePushChannel);
