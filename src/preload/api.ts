import { KEEP_BOTH } from "@shared/gmRoles";
import {
  type CoreInvokeChannel,
  type InvokeChannel,
  type InvokeRequest,
  type InvokeResponse,
  invokeContract,
  type PushChannel,
  type PushPayload,
  pushContract,
} from "@shared/ipc";
import { readKeepingUnknown } from "@shared/openLists";
import {
  type ReadArgs,
  type ReadEntry,
  type ReadGrant,
  type ReadName,
  type ReadResult,
  readCatalog,
} from "@shared/reads";
import { RESOURCE_TASK_USE_DEMAND } from "@shared/resources";
import type { GmApi } from "@shared/windowApi";
import type { z } from "zod";
import { createPushHub } from "./pushHub";
import { readableRequest } from "./readableRequest";

function optionalTail<T>(value: T | undefined): [T] | [] {
  return value === undefined ? [] : [value];
}

/**
 * What the window API needs from Electron: `ipcRenderer`'s invoke, on and
 * off. The preload hands it Electron's own; the browser tests hand it the
 * shared fake bridge (tests/browser/bridge.ts), so both build the very same
 * API, validating every answer and push against the contract.
 */
export type BridgeIpc = {
  invoke(channel: string, ...args: unknown[]): Promise<unknown>;
  on(channel: string, handler: (event: unknown, raw: unknown) => void): void;
  off(channel: string, handler: (event: unknown, raw: unknown) => void): void;
};

/** A dropped file's path on disk, which only Electron's `webUtils` can read. */
export type BridgeFiles = { pathForFile(file: File): string };

/**
 * An answer read against its schema. When this app views a newer home, a
 * member of an open list it does not know is kept as that list's stand-in
 * (`VIEW_OPEN_LISTS`); anything else that breaks the schema still throws.
 */
function readAnswer(schema: z.ZodType, raw: unknown): unknown {
  const parsed = readKeepingUnknown(schema, raw);
  if (!parsed.success) throw parsed.error;
  return parsed.data;
}

/**
 * The board as JSON, serialized once per push however many subscribers ask
 * for it (every subscriber of one push gets the same validated object from
 * the hub). contextBridge copies an object into the page value by value;
 * a string crosses as one value - on a board of a few hundred rows that is
 * most of what a push costs the renderer's main thread.
 */
const boardJson = new WeakMap<object, string>();
function serializedBoard(board: PushPayload<"gm:tasks">): string {
  let json = boardJson.get(board);
  if (json === undefined) {
    json = JSON.stringify(board);
    boardJson.set(board, json);
  }
  return json;
}

/**
 * The one window API (docs/architecture.md section 4) over an IPC. The
 * preload freezes it and exposes it as `window.heygm`.
 */
export function createApi(ipc: BridgeIpc, files: BridgeFiles): GmApi {
  async function invoke<C extends InvokeChannel>(
    channel: C,
    ...args: InvokeRequest<C>
  ): Promise<InvokeResponse<C>> {
    const raw = await ipc.invoke(channel, ...args);
    return readAnswer(invokeContract[channel].response, raw) as InvokeResponse<C>;
  }

  /**
   * A read is a catalog entry over a core channel (src/shared/reads.ts): the
   * entry names the channel and shapes the args, so the frozen API grows by
   * one method rather than one per read. The response is validated against
   * the channel's own schema exactly as a direct invoke would be.
   */
  async function invokeRead(
    name: ReadName,
    args: unknown,
    grant: ReadGrant = {},
    held?: string,
  ): Promise<unknown> {
    const entry: ReadEntry<CoreInvokeChannel, z.ZodType> = readCatalog[name];
    const request = entry.toRequest(entry.args.parse(args) as never, grant, held) as unknown[];
    const raw = await ipc.invoke(entry.channel, ...request);
    return readAnswer(invokeContract[entry.channel].response, raw);
  }

  /** One listener and one validation per push, per channel (./pushHub.ts). */
  const pushes = createPushHub(
    {
      on: (channel, handler) => ipc.on(channel, handler),
      off: (channel, handler) => ipc.off(channel, handler),
    },
    (channel, raw) => {
      const parsed = readKeepingUnknown(pushContract[channel as PushChannel].payload, raw);
      return parsed.success ? { ok: true, value: parsed.data } : { ok: false };
    },
  );

  function subscribe<C extends PushChannel>(
    channel: C,
    listener: (payload: PushPayload<C>) => void,
  ): () => void {
    return pushes.subscribe(channel, (value) => listener(value as PushPayload<C>));
  }

  /** The tokens of this window's fences (`app.fence`), one per ask. */
  let fences = 0;

  return {
    files: {
      // The path comes from Electron's own `webUtils.getPathForFile` on the
      // File itself (the old `File.path` is gone); a generated File - pasted
      // from the clipboard - has none, and answers so rather than inventing one.
      dropped: async (file) => {
        let path = "";
        try {
          path = files.pathForFile(file);
        } catch {
          path = "";
        }
        return path ? invoke("gm:files:inspect", path) : { kind: "no-path" as const };
      },
      choose: () => invoke("gm:files:choose"),
    },
    app: {
      healthcheck: () => invoke("gm:app:healthcheck"),
      firstRun: () => invoke("gm:app:first-run"),
      noteStudioWord: (word) => invoke("gm:app:first-run:studio-word", word),
      openExternal: (url) => invoke("gm:app:open-external", url),
      chooseFolder: (startAt) =>
        startAt === undefined
          ? invoke("gm:app:choose-folder")
          : invoke("gm:app:choose-folder", startAt),
      chooseFile: (startAt) =>
        startAt === undefined
          ? invoke("gm:app:choose-file")
          : invoke("gm:app:choose-file", startAt),
      savePicture: (name, png) => invoke("gm:app:save-picture", name, png),
      startHere: () => invoke("gm:app:start-here"),
      startDetails: (action) => invoke("gm:app:start-details", action),
      restartCommand: () => invoke("gm:app:restart-command"),
      stopCommand: () => invoke("gm:app:stop-command"),
      quit: () => invoke("gm:app:quit"),
      resetScope: () => invoke("gm:app:reset-scope"),
      reset: () => invoke("gm:app:reset"),
      controlWindow: (control) => invoke("gm:window:control", control),
      windowState: () => invoke("gm:window:state"),
      browserMenu: () => invoke("gm:window:browser-menu"),
      copy: () => invoke("gm:window:copy"),
      onWindowState: (listener) => subscribe("gm:window:state", listener),
      presence: () => invoke("gm:window:presence"),
      onPresence: (listener) => subscribe("gm:window:presence", listener),
      idle: () => invoke("gm:window:idle"),
      // Main pushes the fence's token back behind every push it sent this
      // window before, so it resolves once they have all arrived. A fence that
      // cannot be asked holds nothing: what waits on it goes on as before.
      fence: () =>
        new Promise<void>((resolve) => {
          const token = ++fences;
          const off = subscribe("gm:window:fence", (payload) => {
            if (payload.token !== token) return;
            off();
            resolve();
          });
          invoke("gm:window:fence", token).catch(() => {
            off();
            resolve();
          });
        }),
    },
    conversation: {
      send: (text) => invoke("gm:converse", text),
      lastTurn: () => invoke("gm:conversation:last-turn"),
      state: () => invoke("gm:conversation:state"),
      thread: (request) => invoke("gm:conversation:thread", request),
      takeBack: (askId) => invoke("gm:conversation:take-back", { askId }),
      sentPicture: (owner, number) => invoke("gm:pictures:sent", owner, number),
    },
    task: {
      abort: (taskId) => invoke("gm:task:abort", taskId),
      delete: (taskId) => invoke("gm:task:delete", taskId),
      run: (taskId, op, review, from) =>
        from
          ? invoke("gm:task:run", taskId, op, review, from)
          : review
            ? invoke("gm:task:run", taskId, op, review)
            : invoke("gm:task:run", taskId, op),
      closeDone: (taskId) => invoke("gm:task:close-done", taskId),
      leaveOut: (taskId) => invoke("gm:task:leave-out", taskId),
      pin: (taskId, pinned, from) =>
        from ? invoke("gm:task:pin", taskId, pinned, from) : invoke("gm:task:pin", taskId, pinned),
      tags: (taskId, tagIds) => invoke("gm:task:tags", taskId, tagIds),
      moveOptions: (taskId) => invoke("gm:task:move-options", taskId),
      move: (taskId, to, options) =>
        options ? invoke("gm:task:move", taskId, to, options) : invoke("gm:task:move", taskId, to),
      steer: (taskId, text, more) =>
        readableRequest("gm:task:steer", () =>
          more
            ? invoke("gm:task:steer", taskId, text, more)
            : invoke("gm:task:steer", taskId, text),
        ),
      interrupt: (taskId) => invoke("gm:task:interrupt", taskId),
      switchModel: (taskId, to) => invoke("gm:task:switch-model", taskId, to),
      switchOptions: (taskId) => invoke("gm:task:switch-options", taskId),
      switchEffort: (taskId, to) => invoke("gm:task:switch-effort", taskId, to),
    },
    automation: {
      list: () => invoke("gm:automation:list"),
      preview: (spec, options) =>
        options
          ? invoke("gm:automation:preview", spec, options)
          : invoke("gm:automation:preview", spec),
      watchPreview: (spec, options) =>
        options
          ? invoke("gm:automation:watch-preview", spec, options)
          : invoke("gm:automation:watch-preview", spec),
      save: (rule) =>
        readableRequest("gm:automation:save", () => invoke("gm:automation:save", rule)),
      setState: (id, change) =>
        readableRequest("gm:automation:state", () => invoke("gm:automation:state", id, change)),
      apply: (id, commit) =>
        readableRequest("gm:automation:apply", () => invoke("gm:automation:apply", id, commit)),
      saveNotes: (id, text) =>
        readableRequest("gm:automation:notes-save", () =>
          invoke("gm:automation:notes-save", id, text),
        ),
      pauseAll: () => invoke("gm:automation:pause-all"),
      delete: (id) => invoke("gm:automation:delete", id),
      kept: () => invoke("gm:automation:kept"),
      checkKept: (id) => invoke("gm:automation:kept-check", id),
      removeKept: (id) => invoke("gm:automation:kept-remove", id),
      forgetKept: (id) => invoke("gm:automation:kept-forget", id),
    },
    game: {
      list: () => invoke("gm:game:list"),
      open: (repoId) => readableRequest("gm:game:open", () => invoke("gm:game:open", repoId)),
      start: (repoId, spec) =>
        readableRequest("gm:game:start", () => invoke("gm:game:start", repoId, spec)),
      change: (repoId, change) =>
        readableRequest("gm:game:change", () => invoke("gm:game:change", repoId, change)),
      memory: () => readableRequest("gm:game:memory", () => invoke("gm:game:memory")),
      remember: (change) =>
        readableRequest("gm:game:remember", () => invoke("gm:game:remember", change)),
      notebook: (repoId) =>
        readableRequest("gm:game:notebook", () => invoke("gm:game:notebook", repoId)),
      decide: (repoId, decision) =>
        readableRequest("gm:game:decide", () => invoke("gm:game:decide", repoId, decision)),
      firstVersion: (repoId) =>
        readableRequest("gm:game:first-version", () => invoke("gm:game:first-version", repoId)),
      smallChange: (repoId, words) =>
        readableRequest("gm:game:small-change", () =>
          invoke("gm:game:small-change", repoId, words),
        ),
      fixNote: (repoId, noteId) =>
        readableRequest("gm:game:fix-note", () => invoke("gm:game:fix-note", repoId, noteId)),
      bills: () => invoke("gm:game:bills"),
      rounds: () => invoke("gm:game:rounds"),
      answerRound: (repoId, round, addCheck) =>
        readableRequest("gm:game:round-answer", () =>
          invoke("gm:game:round-answer", repoId, round, addCheck),
        ),
      mail: (repoId) => readableRequest("gm:game:mail", () => invoke("gm:game:mail", repoId)),
      saveMail: (repoId, setup) =>
        readableRequest("gm:game:mail-save", () => invoke("gm:game:mail-save", repoId, setup)),
      gatherMail: (repoId, answer) =>
        readableRequest("gm:game:mail-gather", () =>
          invoke("gm:game:mail-gather", repoId, answer ?? null),
        ),
      onBuilding: (listener) => subscribe("gm:game:building-changed", listener),
      onMail: (listener) => subscribe("gm:game:mail-changed", listener),
      play: (repoId, of) =>
        readableRequest("gm:game:play", () => invoke("gm:game:play", repoId, of)),
      playable: (repoId, taskId) => invoke("gm:game:playable", repoId, taskId),
      freshChoices: (repoId, ask) =>
        readableRequest("gm:game:fresh-choices", () =>
          invoke("gm:game:fresh-choices", repoId, ask),
        ),
      look: (path) => readableRequest("gm:game:look", () => invoke("gm:game:look", path)),
      lookArt: (path) =>
        readableRequest("gm:game:look-art", () => invoke("gm:game:look-art", path)),
      picture: (repoId, file) => invoke("gm:game:picture", repoId, file),
      diaries: () => invoke("gm:game:diaries"),
      diaryPicture: (taskId, id) => invoke("gm:game:diary-picture", taskId, id),
      allowPictures: () => invoke("gm:game:allow-pictures"),
      onMemory: (listener) => subscribe("gm:game:memory-changed", listener),
      onDiaries: (listener) => subscribe("gm:game:diaries-changed", listener),
      addPicture: (repoId, from, mine) =>
        readableRequest("gm:game:add-picture", () =>
          invoke("gm:game:add-picture", repoId, from, mine),
        ),
      editors: () => readableRequest("gm:game:editors", () => invoke("gm:game:editors")),
      editor: (repoId, id) =>
        readableRequest("gm:game:editor", () => invoke("gm:game:editor", repoId, id)),
      saveEditor: (change) =>
        readableRequest("gm:game:editor-save", () => invoke("gm:game:editor-save", change)),
      editorPicture: (repoId, path) => invoke("gm:game:editor-picture", repoId, path),
      runInEditor: (ask) => invoke("gm:game:editor-run", ask),
      closeRun: (id) => invoke("gm:game:editor-run-close", id),
    },
    repos: {
      setup: (spec, accounts) =>
        readableRequest("gm:repos:setup", () =>
          accounts?.length
            ? invoke("gm:repos:setup", spec, accounts)
            : invoke("gm:repos:setup", spec),
        ),
      offerFolder: (path) => invoke("gm:repos:offer-folder", path),
      removal: (repoId) => invoke("gm:repos:removal", repoId),
      remove: (repoId) =>
        readableRequest("gm:repos:remove", () => invoke("gm:repos:remove", repoId)),
      move: (repoIds, target) =>
        readableRequest("gm:repos:move", () => invoke("gm:repos:move", repoIds, target)),
      list: () => invoke("gm:repos:list"),
      configure: (repoId, changes) =>
        readableRequest("gm:repos:configure", () => invoke("gm:repos:configure", repoId, changes)),
      applyFileSettings: (repoId, commit) =>
        readableRequest("gm:repos:apply-file-settings", () =>
          invoke("gm:repos:apply-file-settings", repoId, commit),
        ),
      batchAnswer: (repoId, answer) =>
        readableRequest("gm:repos:batch-answer", () =>
          invoke("gm:repos:batch-answer", repoId, answer),
        ),
      folder: () => invoke("gm:repos:folder"),
      setFolder: (path) =>
        readableRequest("gm:repos:folder:set", () => invoke("gm:repos:folder:set", path)),
    },
    keyboard: {
      onCommand: (listener) => subscribe("gm:keyboard:command", listener),
      onMove: (listener) => subscribe("gm:keyboard:move", listener),
      onTaken: (listener) => subscribe("gm:keyboard:taken", () => listener()),
      run: (command) => invoke("gm:keyboard:run", command),
      keymap: () => invoke("gm:keyboard:keymap"),
      onKeymap: (listener) => subscribe("gm:keyboard:keymap", listener),
      save: (keymap) =>
        readableRequest("gm:keyboard:save", () => invoke("gm:keyboard:save", keymap)),
      setPanels: (panels) =>
        invoke(
          "gm:keyboard:panels",
          panels.map(({ words, ...command }) => ({
            ...command,
            keys: [...command.keys],
            ...(words ? { words: [...words] } : {}),
          })),
        ),
      offer: (press, frame) => invoke("gm:keyboard:offer", press, frame),
      send: (press, frame, asked) => invoke("gm:keyboard:send", press, frame, asked),
      letterCommandRan: () => invoke("gm:keyboard:letter-ran"),
      record: (recording) => invoke("gm:keyboard:record", recording),
      onRecorded: (listener) => subscribe("gm:keyboard:recorded", listener),
      reminders: () => invoke("gm:keyboard:reminders"),
      onReminders: (listener) => subscribe("gm:keyboard:reminders", listener),
      setReminders: (on) => invoke("gm:keyboard:reminders:set", on),
      onNext: (listener) => subscribe("gm:keyboard:next", ({ next }) => listener(next)),
    },
    cardOverlay: {
      settings: () => invoke("gm:overlay:settings"),
      onSettings: (listener) => subscribe("gm:overlay:settings", listener),
      set: (next) => invoke("gm:overlay:settings:set", next),
      start: () => invoke("gm:overlay:start"),
      ready: (cards) => invoke("gm:overlay:ready", { cards }),
      hide: () => invoke("gm:overlay:hide"),
      pointer: (over) => invoke("gm:overlay:pointer", over),
      shape: (boxes) => invoke("gm:overlay:shape", boxes),
      wide: (wide) => invoke("gm:overlay:wide", wide),
      onLeave: (listener) => subscribe("gm:overlay:leave", () => listener()),
      handBack: (lent) => invoke("gm:overlay:hand-back", lent),
      onLendAsk: (listener) => subscribe("gm:composer:lend-ask", ({ ask }) => listener(ask)),
      lend: (lent) => invoke("gm:composer:lent", lent),
      onHandBack: (listener) => subscribe("gm:composer:hand-back", listener),
      onKept: (listener) => subscribe("gm:composer:kept", () => listener()),
      takeKept: () => invoke("gm:composer:take-kept"),
      keep: (draft) => invoke("gm:composer:keep", draft),
    },
    devices: {
      adminStep: (source) => invoke("gm:admin-step:read", source),
      runAdminStep: (offer, password) => {
        try {
          return invoke("gm:admin-step:run", offer, password);
        } finally {
          // Electron serializes invoke arguments before returning the promise.
          password.fill(0);
        }
      },
      shown: () => invoke("gm:devices:shown"),
      list: () => invoke("gm:devices:list"),
      invite: (request) =>
        readableRequest("gm:devices:invite", () => invoke("gm:devices:invite", request)),
      stop: (linkId) => invoke("gm:devices:stop", linkId),
      add: (address, options) =>
        readableRequest("gm:devices:add", () => invoke("gm:devices:add", address, options)),
      update: (deviceId, options) =>
        readableRequest("gm:devices:update", () => invoke("gm:devices:update", deviceId, options)),
      remove: (deviceId, when) =>
        readableRequest("gm:devices:remove", () => invoke("gm:devices:remove", deviceId, when)),
      ownName: () => invoke("gm:devices:own-name"),
      rename: (target, name) =>
        readableRequest("gm:devices:rename", () => invoke("gm:devices:rename", target, name)),
      setAbility: (deviceId, ability, on) =>
        invoke("gm:devices:set-ability", deviceId, ability, on),
      setScheduler: (computerId, on, startWaiting) =>
        invoke("gm:devices:set-scheduler", computerId, on, startWaiting),
      setHours: (target, hours) =>
        readableRequest("gm:devices:set-hours", () =>
          invoke("gm:devices:set-hours", target, hours),
        ),
      keep: (deviceId) => invoke("gm:devices:keep", deviceId),
      updateLater: (deviceId) => invoke("gm:devices:update-later", deviceId),
      restart: (deviceId) => invoke("gm:devices:restart", deviceId),
      carryOn: (from, to) => invoke("gm:devices:carry-on", from, to),
      homeMove: {
        ready: (deviceId, leave, address) =>
          address
            ? invoke("gm:home-move:ready", deviceId, leave ?? KEEP_BOTH, address)
            : leave
              ? invoke("gm:home-move:ready", deviceId, leave)
              : invoke("gm:home-move:ready", deviceId),
        start: (deviceId, leave, address, startAtLogin) =>
          startAtLogin !== undefined
            ? invoke(
                "gm:home-move:start",
                deviceId,
                leave ?? KEEP_BOTH,
                address ?? null,
                startAtLogin,
              )
            : address
              ? invoke("gm:home-move:start", deviceId, leave ?? KEEP_BOTH, address)
              : leave
                ? invoke("gm:home-move:start", deviceId, leave)
                : invoke("gm:home-move:start", deviceId),
        now: () => invoke("gm:home-move:now"),
        cancel: () => invoke("gm:home-move:cancel"),
        startHere: () => invoke("gm:home-move:start-here"),
        lookForSpace: (deviceId, line) => invoke("gm:home-move:look-for-space", deviceId, line),
        onProgress: (listener) => subscribe("gm:home-move:progress", listener),
      },
      standby: {
        list: () => invoke("gm:standby:list"),
        savedAddresses: (deviceId) => invoke("gm:standby:saved-addresses", deviceId),
        name: (deviceId, on) => invoke("gm:standby:name", deviceId, on),
        keepSecrets: (deviceId) => invoke("gm:standby:keep-secrets", deviceId),
        ready: (deviceId) => invoke("gm:standby:ready", deviceId),
        keepHome: (choice) => invoke("gm:standby:keep-home", choice),
        onViews: (listener) => subscribe("gm:standby:views", listener),
      },
      tryAgain: (deviceId) =>
        readableRequest("gm:devices:try-again", () => invoke("gm:devices:try-again", deviceId)),
      changeAddress: (deviceId, address) =>
        readableRequest("gm:devices:change-address", () =>
          invoke("gm:devices:change-address", deviceId, address),
        ),
      onDevices: (listener) => subscribe("gm:devices", listener),
      onResources: (listener) => subscribe("gm:computers:resources", listener),
      resourcesForUse: () => invoke("gm:computers:resources", RESOURCE_TASK_USE_DEMAND),
      directions: () => invoke("gm:computers:directions"),
      nearby: (watching) => invoke("gm:devices:nearby", watching),
      onNearby: (listener) => subscribe("gm:devices:nearby", listener),
      addresses: () => invoke("gm:devices:addresses"),
      macPrompt: (taskId) =>
        taskId ? invoke("gm:devices:mac-prompt", taskId) : invoke("gm:devices:mac-prompt"),
      stopCommand: (taskId, token) => invoke("gm:devices:stop-command", taskId, token),
      screenSharing: () => invoke("gm:devices:screen-sharing"),
      onAddresses: (listener) => subscribe("gm:devices:addresses", listener),
      tailscale: () => invoke("gm:devices:tailscale:get"),
      tailscaleDevices: () => invoke("gm:devices:tailscale:devices"),
      setTailscale: (enabled: boolean, target?: string) =>
        invoke("gm:devices:tailscale:set", target ? { enabled, deviceId: target } : { enabled }),
      logoutTailscale: (target?: string) =>
        target
          ? invoke("gm:devices:tailscale:logout", { deviceId: target })
          : invoke("gm:devices:tailscale:logout"),
      onTailscale: (listener) => subscribe("gm:devices:tailscale", listener),
      onTailscaleDevices: (listener) => subscribe("gm:devices:tailscale:devices", listener),
      localTailscale: () => invoke("gm:devices:local-tailscale:get"),
      setLocalTailscale: (enabled) => invoke("gm:devices:local-tailscale:set", { enabled }),
      logoutLocalTailscale: () => invoke("gm:devices:local-tailscale:logout"),
      onLocalTailscale: (listener) => subscribe("gm:devices:local-tailscale", listener),
      setAddress: (address) =>
        readableRequest("gm:devices:address:set", () => invoke("gm:devices:address:set", address)),
      removeAddedAddress: (address) =>
        readableRequest("gm:devices:added-address:remove", () =>
          invoke("gm:devices:added-address:remove", address),
        ),
      reachAt: (address) =>
        readableRequest("gm:devices:reach-at", () => invoke("gm:devices:reach-at", address)),
      runsOn: (repoId, deviceId) =>
        readableRequest("gm:devices:runs-on", () => invoke("gm:devices:runs-on", repoId, deviceId)),
      thisMac: () => invoke("gm:devices:this-mac"),
      onThisMac: (listener) => subscribe("gm:devices:this-mac", listener),
      join: (link) => invoke("gm:devices:join", link),
      joinAt: (address, options) => invoke("gm:devices:join-at", address, options),
      homeAt: (address, options) => invoke("gm:devices:home-at", address, options),
      cancelHomeAt: (address) => invoke("gm:devices:home-at-cancel", address),
      joinHeld: (choice) => invoke("gm:devices:join-held", choice),
      leave: (id) =>
        id === undefined ? invoke("gm:devices:leave") : invoke("gm:devices:leave", id),
      gms: () => invoke("gm:devices:gms"),
      onGms: (listener) => subscribe("gm:devices:gms", listener),
      showGm: (id) => invoke("gm:devices:show-gm", id),
      takeOver: (gm) => invoke("gm:devices:take-over", gm),
      setUpWork: () => invoke("gm:devices:set-up-work"),
      setUpHere: (reads) => invoke("gm:devices:set-up-here", reads),
      openSharing: () => invoke("gm:devices:open-sharing"),
      followAdded: () => invoke("gm:devices:follow-added"),
      controlFromHere: () => invoke("gm:devices:control-from-here"),
      fixWork: (deviceId) => invoke("gm:devices:fix-work", deviceId),
      updateApp: (deviceId) => invoke("gm:devices:update-app", deviceId),
      signIns: () => invoke("gm:devices:sign-ins"),
      onSignIns: (listener) => subscribe("gm:devices:sign-ins", listener),
      onSignIn: (listener) => subscribe("gm:devices:sign-in", listener),
    },
    cards: {
      list: () => invoke("gm:cards:list"),
      act: (cardId, actionId, source, value, submission) =>
        readableRequest("gm:cards:act", () =>
          invoke("gm:cards:act", cardId, actionId, source, value, submission),
        ),
      minimize: (cardId, minimized) => invoke("gm:cards:minimize", cardId, minimized),
      show: (cardId) => invoke("gm:cards:show", cardId),
      places: () => invoke("gm:cards:places"),
      close: (cardId, submission) => invoke("gm:cards:close", cardId, submission),
      noteDone: (cardId, submission, value) =>
        value
          ? invoke("gm:cards:note-done", cardId, submission, value)
          : invoke("gm:cards:note-done", cardId, submission),
      onCards: (listener) => subscribe("gm:cards", listener),
      seen: (cardId, offerId) => invoke("gm:cards:seen", cardId, offerId),
      seenUpdate: (cardId, lifecycleId, updateId) =>
        invoke("gm:cards:seen-update", cardId, lifecycleId, updateId),
      thread: (cardId) => invoke("gm:cards:thread", cardId),
      drafts: () => invoke("gm:cards:drafts"),
      reviewModels: (cardId, actionId) => invoke("gm:cards:review-models", cardId, actionId),
      draft: (cardId, change) => invoke("gm:cards:draft", cardId, change),
      past: (cardId) => invoke("gm:cards:past", cardId),
      showPast: (cardId) => invoke("gm:cards:show-past", cardId),
      openPage: (cardId) => invoke("gm:cards:open-page", cardId),
      data: (name) => invoke("gm:cards:data", name),
      library: (name, offset, length) => invoke("gm:cards:library", name, offset, length),
      log: (fileName) => invoke("gm:cards:log", fileName),
      picture: (name) => invoke("gm:cards:picture", name),
      saveFile: (cardId, fileId) =>
        readableRequest("gm:cards:save-file", () => invoke("gm:cards:save-file", cardId, fileId)),
      savePicture: (name, source) => invoke("gm:cards:save-picture", name, source),
      viewFile: (cardId, fileId) => invoke("gm:cards:view-file", cardId, fileId),
      viewPiece: (viewId, offset) => invoke("gm:cards:view-piece", viewId, offset),
      closeView: (viewId) => invoke("gm:cards:view-close", viewId),
      savedFiles: (cardId, fileIds) => invoke("gm:cards:saved-files", cardId, fileIds),
      openSavedFile: (cardId, fileId) => invoke("gm:cards:open-saved-file", cardId, fileId),
      saveTaskFiles: (taskId, files, name) =>
        readableRequest("gm:cards:save-task-files", () =>
          invoke("gm:cards:save-task-files", taskId, files, name),
        ),
      savedTaskFiles: (taskId, files) => invoke("gm:cards:saved-task-files", taskId, files),
      openTaskFolder: (taskId) => invoke("gm:cards:open-task-folder", taskId),
      saveFiles: (cardId, fileIds, name) =>
        readableRequest("gm:cards:save-files", () =>
          invoke("gm:cards:save-files", cardId, fileIds, name),
        ),
      reply: (cardId, payload, submission) =>
        readableRequest("gm:cards:reply", () =>
          invoke("gm:cards:reply", cardId, payload, submission),
        ),
      onThread: (listener) => subscribe("gm:cards:thread", listener),
      onDraft: (listener) => subscribe("gm:cards:draft", listener),
      takeNotified: () => invoke("gm:cards:take-notified"),
      onNotified: (listener) => subscribe("gm:cards:notified", () => listener()),
    },
    events: {
      on: (listener) => {
        // Keep the single-event carrier for a core/connection that sends it;
        // this desktop's transport sends a pass's events together.
        const single = subscribe("gm:event", listener);
        const batch = subscribe("gm:events", (events) => {
          for (const event of events) {
            try {
              listener(event);
            } catch (error) {
              queueMicrotask(() => {
                throw error;
              });
            }
          }
        });
        return () => {
          single();
          batch();
        };
      },
    },
    feed: {
      recent: () => invoke("gm:feed:recent"),
    },
    studio: {
      counts: () => invoke("gm:studio:counts"),
    },
    tasks: {
      board: (read) => (read ? invoke("gm:tasks:board", read) : invoke("gm:tasks:board")),
      detail: (taskId) => invoke("gm:tasks:detail", taskId),
      branches: (taskId) => invoke("gm:tasks:branches", taskId),
      opened: (taskId) => invoke("gm:tasks:opened", taskId),
      helperResult: (taskId, ref) => invoke("gm:tasks:helper:result", taskId, ref),
      helperPicture: (taskId, ref) => invoke("gm:tasks:helper:picture", taskId, ref),
      onBoard: (listener) => subscribe("gm:tasks", listener),
      onBoardJson: (listener) => subscribe("gm:tasks", (board) => listener(serializedBoard(board))),
      onBoardDelta: (listener) => subscribe("gm:tasks:delta", listener),
    },
    browser: {
      watch: (taskId) => invoke("gm:browser:watch", taskId),
      unwatch: (taskId) => invoke("gm:browser:unwatch", taskId),
      onFrame: (listener) => subscribe("gm:browser:frame", listener),
      stop: (taskId) => invoke("gm:browser:stop", taskId),
      reopen: (taskId) => invoke("gm:browser:reopen", taskId),
      places: (taskId) => invoke("gm:browser:places", taskId),
      take: (taskId, handle) => invoke("gm:browser:take", taskId, handle),
      ask: (taskId, handle, id, answer) => invoke("gm:browser:ask", taskId, handle, id, answer),
      return: (taskId, handle, options) =>
        options
          ? invoke("gm:browser:return", taskId, handle, options)
          : invoke("gm:browser:return", taskId, handle),
      signIns: () => invoke("gm:browser:sign-ins"),
      allowAutomaticSignIn: (site, id, automatic, deviceId) =>
        deviceId
          ? invoke("gm:browser:sign-ins:automatic", site, id, automatic, deviceId)
          : invoke("gm:browser:sign-ins:automatic", site, id, automatic),
      removeSignIn: (site, deviceId) =>
        deviceId
          ? invoke("gm:browser:sign-ins:remove", site, deviceId)
          : invoke("gm:browser:sign-ins:remove", site),
      removeAllSignIns: (deviceId) =>
        deviceId
          ? invoke("gm:browser:sign-ins:remove-all", deviceId)
          : invoke("gm:browser:sign-ins:remove-all"),
      privateSites: () => invoke("gm:browser:private-sites"),
      addPrivateSite: (site) => invoke("gm:browser:private-sites:add", site),
      removePrivateSite: (site) => invoke("gm:browser:private-sites:remove", site),
      input: (taskId, input) =>
        readableRequest("gm:browser:input", () => invoke("gm:browser:input", taskId, input)),
      size: (taskId, size) => invoke("gm:browser:size", taskId, size),
    },
    projects: {
      list: () => invoke("gm:projects:list"),
      rename: (projectId, name) =>
        readableRequest("gm:projects:rename", () => invoke("gm:projects:rename", projectId, name)),
      tags: (change) =>
        readableRequest("gm:projects:tags", () => invoke("gm:projects:tags", change)),
      tagChecks: (read) =>
        read ? invoke("gm:projects:tag-checks", read) : invoke("gm:projects:tag-checks"),
      tagCheck: (change) => invoke("gm:projects:tag-check", change),
      suggestTags: (request) => invoke("gm:projects:suggest-tags", request),
    },
    quota: {
      snapshot: () => invoke("gm:quota:snapshot"),
      refresh: () => readableRequest("gm:quota:refresh", () => invoke("gm:quota:refresh")),
      opened: () => invoke("gm:quota:opened"),
      models: () => invoke("gm:quota:models"),
      onSnapshot: (listener) => subscribe("gm:quota", listener),
    },
    settings: {
      getRouting: () => invoke("gm:settings:routing:get"),
      setRouting: (settings) =>
        readableRequest("gm:settings:routing:set", () =>
          invoke("gm:settings:routing:set", settings),
        ),
      getGmModel: () => invoke("gm:settings:gm-model:get"),
      setGmModel: (model) =>
        readableRequest("gm:settings:gm-model:set", () =>
          invoke("gm:settings:gm-model:set", model),
        ),
      getGmAccount: () => invoke("gm:settings:gm-account:get"),
      setGmAccount: (accountId) =>
        readableRequest("gm:settings:gm-account:set", () =>
          invoke("gm:settings:gm-account:set", accountId),
        ),
      getLocalOrchestrator: () => invoke("gm:settings:local-orchestrator:get"),
      setLocalOrchestrator: (setting) => invoke("gm:settings:local-orchestrator:set", setting),
      onDictation: (listener) => subscribe("gm:settings:dictation", listener),
      getDictation: () => invoke("gm:settings:dictation:get"),
      setDictation: (setting) =>
        readableRequest("gm:settings:dictation:set", () =>
          invoke("gm:settings:dictation:set", setting),
        ),
      getRunbooks: () => invoke("gm:settings:runbooks:get"),
      runbookFiles: (id) =>
        invoke(
          "gm:runbooks:files",
          id === undefined ? { kind: "personal" } : { kind: "builtin", id },
        ),
      readRunbook: (id, file, offset) =>
        invoke(
          "gm:runbooks:read",
          id === undefined ? { kind: "personal" } : { kind: "builtin", id },
          file,
          offset,
        ),
      openRunbooksFolder: () => invoke("gm:app:open-runbook-folder", { kind: "personal" }),
      viewRunbook: (id) => invoke("gm:app:open-runbook-folder", { kind: "builtin", id }),
      setRunbook: (id, enabled) =>
        readableRequest("gm:settings:runbooks:set", () =>
          invoke("gm:settings:runbooks:set", id, enabled),
        ),
      applyRunbook: (id, commit) =>
        readableRequest("gm:settings:runbooks:apply", () =>
          invoke("gm:settings:runbooks:apply", id, commit),
        ),
      getProjectPanels: () => invoke("gm:settings:project-panels:get"),
      setProjectPanel: (id, enabled) =>
        readableRequest("gm:settings:project-panels:set", () =>
          invoke("gm:settings:project-panels:set", id, enabled),
        ),
      applyProjectPanel: (id, commit) =>
        readableRequest("gm:settings:project-panels:apply", () =>
          invoke("gm:settings:project-panels:apply", id, commit),
        ),
      addPlugin: (typed) =>
        readableRequest("gm:settings:runbooks:add", () =>
          invoke("gm:settings:runbooks:add", typed),
        ),
      removeRunbook: (id) =>
        readableRequest("gm:settings:runbooks:remove", () =>
          invoke("gm:settings:runbooks:remove", id),
        ),
      getPersonalResources: () => invoke("gm:settings:personal-resources:get"),
      setPersonalResources: (enabled) =>
        readableRequest("gm:settings:personal-resources:set", () =>
          invoke("gm:settings:personal-resources:set", enabled),
        ),
      getStudioActions: () => invoke("gm:settings:studio-actions:get"),
      setStudioActions: (pick) => invoke("gm:settings:studio-actions:set", pick),
      getHooks: () => invoke("gm:settings:hooks:get"),
      changeHooks: (change) => invoke("gm:settings:hooks:change", change),
      readHookFile: (id, sha256) => invoke("gm:settings:hooks:file", id, sha256),
      getSummaryPoint: () => invoke("gm:settings:summary-point:get"),
      setSummaryPoint: (point) => invoke("gm:settings:summary-point:set", point),
      getPaidJobLimit: () => invoke("gm:settings:paid-job-limit:get"),
      setPaidJobLimit: (limit) => invoke("gm:settings:paid-job-limit:set", limit),
      getImageGeneration: () => invoke("gm:settings:image-generation:get"),
      setImageGeneration: (row, allowed) =>
        invoke("gm:settings:image-generation:set", row, allowed),
      getWebSearch: () => invoke("gm:settings:web-search:get"),
      setWebSearch: (row, allowed) => invoke("gm:settings:web-search:set", row, allowed),
      addWebSearchService: (service, key) => invoke("gm:settings:web-search:add", service, key),
      removeWebSearchService: (service) => invoke("gm:settings:web-search:remove", service),
      getCostLimit: () => invoke("gm:settings:cost-limit:get"),
      setCostLimit: (limit) =>
        readableRequest("gm:settings:cost-limit:set", () =>
          invoke("gm:settings:cost-limit:set", limit),
        ),
      getUsageConnection: () => invoke("gm:settings:usage-connection:get"),
      saveUsageConnection: (input) => invoke("gm:settings:usage-connection:save", input),
      removeUsageConnection: () => invoke("gm:settings:usage-connection:remove"),
      getNotifications: () => invoke("gm:settings:notifications:get"),
      setNotifications: (enabled) =>
        readableRequest("gm:settings:notifications:set", () =>
          invoke("gm:settings:notifications:set", enabled),
        ),
      getAppearance: () => invoke("gm:settings:appearance:get"),
      setAppearance: (appearance) =>
        readableRequest("gm:settings:appearance:set", () =>
          invoke("gm:settings:appearance:set", appearance),
        ),
      removeOwn: (removal) =>
        readableRequest("gm:settings:own-list:remove", () =>
          invoke("gm:settings:own-list:remove", removal),
        ),
      getLayout: () => invoke("gm:settings:layout:get"),
      setLayout: (layout, move) => invoke("gm:settings:layout:set", layout, move),
      setPanels: (enabled) =>
        readableRequest("gm:settings:panels:set", () => invoke("gm:settings:panels:set", enabled)),
      getPreferences: () => invoke("gm:shell:preferences"),
      onPreferences: (listener) => subscribe("gm:shell:preferences", listener),
      getSharing: () => invoke("gm:settings:sharing:get"),
      setSharing: (channel, enabled) =>
        readableRequest("gm:settings:sharing:set", () =>
          invoke("gm:settings:sharing:set", channel, enabled),
        ),
      markSharingViewed: (channel) =>
        readableRequest("gm:settings:sharing:viewed", () =>
          invoke("gm:settings:sharing:viewed", channel),
        ),
      sharingPreview: () => invoke("gm:settings:sharing:preview"),
      answerSharingAsk: (answer) =>
        readableRequest("gm:settings:sharing:ask", () => invoke("gm:settings:sharing:ask", answer)),
      onSharing: (listener) => subscribe("gm:sharing", listener),
    },
    models: {
      onChanged: (listener) => subscribe("gm:models:changed", listener),
      available: () => invoke("gm:models:available"),
      check: (accountId, deviceId) =>
        readableRequest("gm:models:check", () =>
          deviceId
            ? invoke("gm:models:check", accountId, deviceId)
            : invoke("gm:models:check", accountId),
        ),
      slots: () => readableRequest("gm:models:slots", () => invoke("gm:models:slots")),
      setSlotMembership: (key, slot, on) =>
        readableRequest("gm:models:slots:set", () => invoke("gm:models:slots:set", key, slot, on)),
      setSpeed: (key, speed) =>
        readableRequest("gm:models:speed:set", () => invoke("gm:models:speed:set", key, speed)),
      setReasoning: (key, slot, level) =>
        readableRequest("gm:models:reasoning:set", () =>
          invoke("gm:models:reasoning:set", key, slot, level),
        ),
      setPersistentReasoning: (key, slot) =>
        readableRequest("gm:models:reasoning:persistent:set", () =>
          invoke("gm:models:reasoning:persistent:set", key, slot),
        ),
      resetSlots: (providerId) =>
        readableRequest("gm:models:slots:reset", () =>
          providerId === undefined
            ? invoke("gm:models:slots:reset")
            : invoke("gm:models:slots:reset", providerId),
        ),
      // Decision models hang off the frozen `settings` namespace rather than
      // a new top-level key (S7b): the window.heygm key set is pinned.
      decisions: () => invoke("gm:settings:decisions"),
      setDecisions: (decisions) =>
        readableRequest("gm:settings:decisions:set", () =>
          invoke("gm:settings:decisions:set", decisions),
        ),
      setDecisionKey: (id, key) =>
        readableRequest("gm:decisions:key:set", () => invoke("gm:decisions:key:set", id, key)),
      removeDecisionKey: (id) =>
        readableRequest("gm:decisions:key:remove", () => invoke("gm:decisions:key:remove", id)),
      setDecisionUse: (request) =>
        readableRequest("gm:decisions:use:set", () => invoke("gm:decisions:use:set", request)),
      liveVoice: () => invoke("gm:settings:live-voice"),
      setLiveVoice: (sent) => invoke("gm:settings:live-voice:set", sent),
      setLiveVoiceStyle: (sent) => invoke("gm:settings:live-voice:style", sent),
      setLiveVoiceKey: (key) => invoke("gm:live-voice:key:set", key),
      removeLiveVoiceKey: () => invoke("gm:live-voice:key:remove"),
    },
    update: {
      status: () => invoke("gm:update:status"),
      check: () => invoke("gm:update:check"),
      setChannel: (channel) =>
        readableRequest("gm:update:channel", () => invoke("gm:update:channel", channel)),
      openReleasePage: () => invoke("gm:update:open-release"),
      install: (options) => invoke("gm:update:install", options),
      later: () => invoke("gm:update:later"),
      passwordFreeOff: () => invoke("gm:update:password-free-off"),
      onAsked: (listener) => subscribe("gm:update:asked", listener),
      unsent: (holds) => invoke("gm:update:unsent", holds),
      home: {
        status: () => invoke("gm:home-update:status"),
        // Bare when not Update now, as every major's home reads it (`READ_ONLY_ASKS`).
        install: (options) =>
          options ? invoke("gm:home-update:install", options) : invoke("gm:home-update:install"),
        later: () => invoke("gm:home-update:later"),
        check: () => invoke("gm:home-update:check"),
        setChannel: (channel) =>
          readableRequest("gm:home-update:channel", () =>
            invoke("gm:home-update:channel", channel),
          ),
      },
    },
    releaseNotes: {
      list: () => invoke("gm:release-notes:list"),
      show: (version) => invoke("gm:release-notes:show", version),
      onChange: (listener) => subscribe("gm:release-notes", listener),
    },
    listings: {
      get: (fresh = false) => invoke("gm:settings:listings:get", fresh),
    },
    playtest: {
      get: () => invoke("gm:playtest:get"),
      look: (may) => invoke("gm:playtest:look", may),
      judge: (on) => invoke("gm:playtest:judge", on),
      place: (engine, folder) => invoke("gm:playtest:place", engine, folder),
      answer: (ask, answer) => invoke("gm:playtest:answer", ask, answer),
      forget: (game) => invoke("gm:playtest:forget", game),
      onChanged: (listener) => subscribe("gm:playtest:changed", listener),
    },
    star: {
      get: () => invoke("gm:star:get"),
    },
    cardLinks: {
      get: () => invoke("gm:card-links:get"),
      card: (cardId) => invoke("gm:card-links:card", cardId),
      preview: (cardId, choices, look) => invoke("gm:card-links:preview", cardId, choices, look),
      create: (cardId, choices, look) => invoke("gm:card-links:create", cardId, choices, look),
      update: (linkId, choices, look) => invoke("gm:card-links:update", linkId, choices, look),
      end: (linkId) => invoke("gm:card-links:end", linkId),
      showDecision: (linkId, on) => invoke("gm:card-links:show-decision", linkId, on),
      onChange: (listener) => subscribe("gm:card-links", listener),
      inputCounts: () => invoke("gm:card-link-input:counts"),
      input: (cardId) => invoke("gm:card-link-input:card", cardId),
      removeNote: (cardId, noteId) => invoke("gm:card-link-input:remove", cardId, noteId),
      onInput: (listener) => subscribe("gm:card-link-input", listener),
    },
    policy: {
      get: () => invoke("gm:policy:get"),
      onChange: (listener) => subscribe("gm:policy", listener),
      onWorkerChange: (listener) => subscribe("gm:policy:worker", listener),
    },
    localYes: {
      get: () => invoke("gm:local-yes:get"),
      answer: (ask, answer) => invoke("gm:local-yes:answer", ask, answer),
      end: (device) => invoke("gm:local-yes:end", device),
      onChange: (listener) => subscribe("gm:local-yes", listener),
      work: {
        get: () => invoke("gm:local-yes:work-get"),
        answer: (ask, answer) => invoke("gm:local-yes:work-answer", ask, answer),
        end: (device) => invoke("gm:local-yes:work-end", device),
        onChange: (listener) => subscribe("gm:local-yes:work", listener),
      },
    },
    claudePolicy: {
      get: () => invoke("gm:claude-policy:get"),
    },
    presence: {
      get: () => invoke("gm:presence:get"),
      homeLogin: () => invoke("gm:home-login:get"),
      setHomeLogin: (enabled) => invoke("gm:home-login:set", enabled),
      set: (settings) =>
        readableRequest("gm:presence:set", () => invoke("gm:presence:set", settings)),
    },
    retention: {
      purge: () => readableRequest("gm:retention:purge", () => invoke("gm:retention:purge")),
      scope: () => invoke("gm:retention:scope"),
      deleteOutside: (label) =>
        readableRequest("gm:retention:delete-outside", () =>
          label === undefined
            ? invoke("gm:retention:delete-outside")
            : invoke("gm:retention:delete-outside", label),
        ),
      keptFiles: () => invoke("gm:retention:kept-files:get"),
      keptFilesComputers: () => invoke("gm:retention:kept-files:computers"),
      setKeptFiles: (length) =>
        readableRequest("gm:retention:kept-files:set", () =>
          invoke("gm:retention:kept-files:set", length),
        ),
      removeKeptFiles: () =>
        readableRequest("gm:retention:kept-files:remove", () =>
          invoke("gm:retention:kept-files:remove"),
        ),
      openKeptFiles: () =>
        readableRequest("gm:app:open-kept-files", () => invoke("gm:app:open-kept-files")),
    },
    knowledge: {
      enabled: () => invoke("gm:knowledge:enabled"),
    },
    story: {
      shelf: () => invoke("gm:story:shelf"),
      book: (projectId) => invoke("gm:story:book", projectId),
      saveOutline: (save) => invoke("gm:story:outline:save", save),
      savePage: (save) => invoke("gm:story:page:save", save),
      approve: (page) => invoke("gm:story:page:approve", page),
      build: (build) => invoke("gm:story:pages:build", build),
      remove: (page) => invoke("gm:story:page:remove", page),
      answerSuggestion: (answer) => invoke("gm:story:suggestion:answer", answer),
      write: (ask, untitled) => invoke("gm:story:write", ask, untitled),
      check: (pageId) => invoke("gm:story:check", pageId),
      sort: (pageId) => invoke("gm:story:sort", pageId),
      taste: (ask) => invoke("gm:story:taste", ask),
      sayOnPurpose: (said) => invoke("gm:story:on-purpose", said),
      writer: () => invoke("gm:story:writer:get"),
      setWriter: (model) => invoke("gm:story:writer:set", model),
      onChange: (listener) => subscribe("gm:story:changed", () => listener()),
    },
    voice: {
      status: () => invoke("gm:voice:status"),
      ensureModel: () => invoke("gm:voice:ensure-model"),
      micAccess: () => invoke("gm:voice:mic-access"),
      openMicSettings: () => invoke("gm:voice:open-mic-settings"),
      recognizer: () => invoke("gm:voice:recognizer"),
      warmUp: () => invoke("gm:voice:warm-up"),
      windowFailure: (failure) => invoke("gm:voice:window-failure", failure),
      // The window's clips are never backed by shared memory, which IPC cannot carry.
      transcribe: (audio) => invoke("gm:voice:transcribe", audio as Float32Array<ArrayBuffer>),
      onProgress: (listener) => subscribe("gm:voice:progress", listener),
      callShown: () => invoke("gm:call:shown"),
      callStart: (input) => invoke("gm:call:start", input),
      callAudio: (callId, pcm) => invoke("gm:call:audio", callId, pcm),
      callCard: (callId, cardId) => invoke("gm:call:card", callId, cardId),
      callMoved: (callId, moveId, moved) => invoke("gm:call:moved", callId, moveId, moved),
      callEnd: (callId) => invoke("gm:call:end", callId),
      onCall: (listener) => subscribe("gm:call:live", listener),
      sharedCall: () => invoke("gm:call:shared"),
      onSharedCall: (listener) => subscribe("gm:call:shared", listener),
      shareCall: (call) => invoke("gm:call:share", call),
      askCall: (ask) => invoke("gm:call:ask", ask),
      onCallAsked: (listener) => subscribe("gm:call:asked", listener),
    },
    auth: {
      providers: () => invoke("gm:auth:providers"),
      missingClients: (on) =>
        on ? invoke("gm:auth:missing-clients", on) : invoke("gm:auth:missing-clients"),
      hasWsl: (deviceId) => invoke("gm:auth:has-wsl", { deviceId }),
      clientSetups: (deviceId) => invoke("gm:auth:client-setups", { deviceId }),
      installClient: (client, deviceId) =>
        deviceId
          ? invoke("gm:auth:install-client", client, deviceId)
          : invoke("gm:auth:install-client", client),
      replyPrompt: (promptId, value, signInId) =>
        signInId
          ? invoke("gm:auth:prompt-reply", promptId, value, signInId)
          : invoke("gm:auth:prompt-reply", promptId, value),
      cancel: (signInId) =>
        signInId ? invoke("gm:auth:cancel", signInId) : invoke("gm:auth:cancel"),
      onPrompt: (listener) => subscribe("gm:auth:prompt", listener),
      onNotice: (listener) => subscribe("gm:auth:notice", listener),
    },
    accounts: {
      custom: {
        profiles: (deviceId) =>
          deviceId
            ? invoke("gm:accounts:custom:profiles", deviceId)
            : invoke("gm:accounts:custom:profiles"),
        review: (baseUrl, mode, pem, deviceId) =>
          readableRequest("gm:accounts:custom:review", () =>
            deviceId
              ? invoke("gm:accounts:custom:review", baseUrl, mode, pem ?? null, deviceId)
              : pem !== undefined
                ? invoke("gm:accounts:custom:review", baseUrl, mode, pem)
                : invoke("gm:accounts:custom:review", baseUrl, mode),
          ),
        address: (baseUrl, deviceId) =>
          readableRequest("gm:accounts:custom:address", () =>
            deviceId
              ? invoke("gm:accounts:custom:address", baseUrl, deviceId)
              : invoke("gm:accounts:custom:address", baseUrl),
          ),
        connect: (input, deviceId) =>
          readableRequest("gm:accounts:custom:connect", () =>
            deviceId
              ? invoke("gm:accounts:custom:connect", input, deviceId)
              : invoke("gm:accounts:custom:connect", input),
          ),
        prepare: (input) =>
          readableRequest("gm:accounts:custom:prepare", () =>
            invoke("gm:accounts:custom:prepare", input),
          ),
        check: (draftId, modelId, deviceId) =>
          readableRequest("gm:accounts:custom:check", () =>
            deviceId
              ? invoke("gm:accounts:custom:check", draftId, modelId, deviceId)
              : invoke("gm:accounts:custom:check", draftId, modelId),
          ),
        discover: (draftId, deviceId) =>
          readableRequest("gm:accounts:custom:discover", () =>
            deviceId
              ? invoke("gm:accounts:custom:discover", draftId, deviceId)
              : invoke("gm:accounts:custom:discover", draftId),
          ),
        cancel: (draftId, deviceId) =>
          deviceId
            ? invoke("gm:accounts:custom:cancel", draftId, deviceId)
            : invoke("gm:accounts:custom:cancel", draftId),
        save: (draftId, paused, deviceId) =>
          readableRequest("gm:accounts:custom:save", () =>
            deviceId
              ? invoke("gm:accounts:custom:save", draftId, paused, deviceId)
              : invoke("gm:accounts:custom:save", draftId, paused),
          ),
        recheck: (accountId, deviceId) =>
          readableRequest("gm:accounts:custom:recheck", () =>
            deviceId
              ? invoke("gm:accounts:custom:recheck", accountId, deviceId)
              : invoke("gm:accounts:custom:recheck", accountId),
          ),
        list: () => invoke("gm:accounts:custom:list"),
        file: () => invoke("gm:accounts:custom:file"),
        setFile: (path) => invoke("gm:accounts:custom:file:set", path),
      },
      list: () => readableRequest("gm:accounts:list", () => invoke("gm:accounts:list")),
      add: ((
        providerId: string,
        type: "oauth" | "api_key",
        options?: { enterpriseHost?: string; deviceId?: string },
      ) =>
        readableRequest("gm:accounts:add", () =>
          options
            ? invoke("gm:accounts:add", providerId, type, options)
            : invoke("gm:accounts:add", providerId, type),
        )) as GmApi["accounts"]["add"],
      signIn: ((accountId: string, options?: { another?: true; deviceId?: string }) =>
        readableRequest("gm:accounts:sign-in", () =>
          options
            ? invoke("gm:accounts:sign-in", accountId, options)
            : invoke("gm:accounts:sign-in", accountId),
        )) as GmApi["accounts"]["signIn"],
      remove: (accountId, deviceId) =>
        readableRequest("gm:accounts:remove", () =>
          deviceId
            ? invoke("gm:accounts:remove", accountId, deviceId)
            : invoke("gm:accounts:remove", accountId),
        ),
      rename: (accountId, label, deviceId) =>
        readableRequest("gm:accounts:rename", () =>
          deviceId
            ? invoke("gm:accounts:rename", accountId, label, deviceId)
            : invoke("gm:accounts:rename", accountId, label),
        ),
      setEnabled: (accountId, enabled, deviceId) =>
        readableRequest("gm:accounts:set-enabled", () =>
          deviceId
            ? invoke("gm:accounts:set-enabled", accountId, enabled, deviceId)
            : invoke("gm:accounts:set-enabled", accountId, enabled),
        ),
      pin: (providerId, accountId, deviceId) =>
        readableRequest("gm:accounts:pin", () =>
          deviceId
            ? invoke("gm:accounts:pin", providerId, accountId, deviceId)
            : invoke("gm:accounts:pin", providerId, accountId),
        ),
      keepGoing: (accountId, on, deviceId) =>
        readableRequest("gm:accounts:keep-going", () =>
          deviceId
            ? invoke("gm:accounts:keep-going", accountId, on, deviceId)
            : invoke("gm:accounts:keep-going", accountId, on),
        ),
      setAllowanceReader: (accountId, command, deviceId) =>
        readableRequest("gm:accounts:allowance-reader", () =>
          deviceId
            ? invoke("gm:accounts:allowance-reader", accountId, command, deviceId)
            : invoke("gm:accounts:allowance-reader", accountId, command),
        ),
      setBudget: (accountId, budget) =>
        readableRequest("gm:accounts:budget", () =>
          invoke("gm:accounts:budget", accountId, budget),
        ),
      checkAllowanceReader: (command, deviceId) =>
        readableRequest("gm:accounts:allowance-reader-check", () =>
          deviceId
            ? invoke("gm:accounts:allowance-reader-check", command, deviceId)
            : invoke("gm:accounts:allowance-reader-check", command),
        ),
      setUseOn: (accountId, projects, deviceId) =>
        readableRequest("gm:accounts:use-on", () =>
          deviceId
            ? invoke("gm:accounts:use-on", accountId, projects, deviceId)
            : invoke("gm:accounts:use-on", accountId, projects),
        ),
      setUseSavedResets: (accountId, on, options) =>
        readableRequest("gm:accounts:use-saved-resets", () =>
          options
            ? invoke("gm:accounts:use-saved-resets", accountId, on, options)
            : invoke("gm:accounts:use-saved-resets", accountId, on),
        ),
      redeemSavedReset: (accountId, options) =>
        readableRequest("gm:accounts:use-saved-reset", () =>
          options
            ? invoke("gm:accounts:use-saved-reset", accountId, options)
            : invoke("gm:accounts:use-saved-reset", accountId),
        ),
    },
    forges: {
      projects: (host) =>
        // A view of an older home lists through its older request (`src/main/view/projectsListed.ts`).
        readableRequest("gm:forges:projects-listed", () =>
          invoke("gm:forges:projects-listed", host),
        ),
      list: () => invoke("gm:forges:list"),
      signIn: ((host: string, deviceId?: string) =>
        deviceId
          ? invoke("gm:forges:sign-in", host, deviceId)
          : invoke("gm:forges:sign-in", host)) as GmApi["forges"]["signIn"],
      signInWithBrowser: ((
        input: InvokeRequest<"gm:forges:sign-in-browser">[0],
        deviceId?: string,
      ) =>
        deviceId
          ? invoke("gm:forges:sign-in-browser", input, deviceId)
          : invoke("gm:forges:sign-in-browser", input)) as GmApi["forges"]["signInWithBrowser"],
      signInWithKey: (input, deviceId) =>
        deviceId
          ? invoke("gm:forges:sign-in-key", input, deviceId)
          : invoke("gm:forges:sign-in-key", input),
      signInWithCli: (address, deviceId) =>
        deviceId
          ? invoke("gm:forges:sign-in-cli", address, deviceId)
          : invoke("gm:forges:sign-in-cli", address),
      cancel: (deviceId) => invoke("gm:forges:cancel", ...optionalTail(deviceId)),
      setCommitIdentity: (host, identity, revision, deviceId) =>
        deviceId
          ? invoke("gm:forges:commit-identity", host, identity, revision, deviceId)
          : invoke("gm:forges:commit-identity", host, identity, revision),
      signOut: (host, deviceId) =>
        deviceId
          ? invoke("gm:forges:sign-out", host, deviceId)
          : invoke("gm:forges:sign-out", host),
      changes: () => invoke("gm:forges:changes"),
      onChange: (listener) => subscribe("gm:forges", listener),
    },
    secrets: {
      shown: () => invoke("gm:secrets:shown"),
      view: () => invoke("gm:secrets:view"),
      entry: (input) => invoke("gm:secrets:entry", input),
      action: (input) => invoke("gm:secrets:action", input),
      rehearse: (input) => invoke("gm:secrets:rehearse", input),
      keep: (input) => invoke("gm:secrets:keep", input),
      bring: (input) => invoke("gm:secrets:bring", input),
      exportHistory: () => invoke("gm:secrets:export"),
      onChange: (listener) => subscribe("gm:secrets:changed", listener),
    },
    integrations: {
      list: () => invoke("gm:integrations:list"),
      addMcp: (server, how) =>
        readableRequest("gm:integrations:add", () =>
          how ? invoke("gm:integrations:add", server, how) : invoke("gm:integrations:add", server),
        ),
      signInAgain: (id) =>
        readableRequest("gm:integrations:sign-in-again", () =>
          invoke("gm:integrations:sign-in-again", id),
        ),
      openSignInPage: (only) =>
        only
          ? invoke("gm:integrations:sign-in-page", only)
          : invoke("gm:integrations:sign-in-page"),
      // A target rides only beside a notice's accept: Google, the one kind that takes it, always has one.
      signIn: (kind, consent, target) =>
        readableRequest("gm:integrations:sign-in", () =>
          target && consent
            ? invoke("gm:integrations:sign-in", kind, consent, target)
            : invoke("gm:integrations:sign-in", kind, consent),
        ),
      answerOtherAccount: (kind, add) =>
        readableRequest("gm:integrations:other-account", () =>
          invoke("gm:integrations:other-account", kind, { add }),
        ),
      cancelSignIn: (only) =>
        only
          ? invoke("gm:integrations:sign-in-cancel", only)
          : invoke("gm:integrations:sign-in-cancel"),
      signInReturn: (id, address) => invoke("gm:integrations:sign-in-return", { id, address }),
      linkInbox: () => invoke("gm:integrations:inbox-link"),
      configure: (id, patch) =>
        readableRequest("gm:integrations:configure", () =>
          invoke("gm:integrations:configure", id, patch),
        ),
      rule: (id, action, allowed, expected) =>
        expected === undefined
          ? invoke("gm:integrations:rule", id, action, allowed)
          : invoke("gm:integrations:rule", id, action, allowed, expected),
      groupRule: (id, effect, allowed, expected) =>
        expected === undefined
          ? invoke("gm:integrations:group-rule", id, effect, allowed)
          : invoke("gm:integrations:group-rule", id, effect, allowed, expected),
      places: () => invoke("gm:integrations:places"),
      forgetPlace: (id, action, scope) => invoke("gm:integrations:forget-place", id, action, scope),
      remove: (id) => invoke("gm:integrations:remove", id),
      check: (id) => invoke("gm:integrations:check", id),
      secret: (id, slot, value) => invoke("gm:integrations:secret", id, slot, value),
      discord: (request) =>
        readableRequest("gm:integrations:discord", () =>
          invoke("gm:integrations:discord", request),
        ),
      keepClient: (kind, file, target) =>
        target
          ? invoke("gm:integrations:client", kind, file, target)
          : invoke("gm:integrations:client", kind, file),
      onChange: (listener) => subscribe("gm:integrations", listener),
    },
    observe: {
      enabled: () => invoke("gm:observe:enabled"),
      sessions: () => invoke("gm:observe:sessions"),
      detail: (sessionId) => invoke("gm:observe:detail", sessionId),
    },
    plugins: {
      mountFrame: (request) => invoke("gm:frames:mount", request),
      unmountFrame: (mountId) => invoke("gm:frames:unmount", mountId),
      mainAlive: () => invoke("gm:frames:alive"),
      focusedFrame: () => invoke("gm:frames:focused"),
      read: <N extends ReadName>(name: N, args: ReadArgs<N>, grant?: ReadGrant, held?: string) =>
        invokeRead(name, args, grant, held) as Promise<ReadResult<N>>,
      fetch: (call) => invoke("gm:plugins:fetch", call),
      personal: {
        list: () => invoke("gm:plugins:personal:list"),
        onSnapshot: (listener) => subscribe("gm:plugins:personal", listener),
        reportMounts: (mounts) => invoke("gm:plugins:personal:mounts", mounts),
        retry: (extensionId, options) => invoke("gm:plugins:retry", extensionId, options),
        update: (extensionId) => invoke("gm:plugins:update", extensionId),
        allow: (extensionId) => invoke("gm:plugins:allow", extensionId),
        askGm: (extensionId) => invoke("gm:plugins:ask-gm", extensionId),
        pressed: (extensionId) => invoke("gm:plugins:pressed", extensionId),
        offPanels: () => invoke("gm:plugins:off-panels"),
        remove: (extensionId, source) =>
          source
            ? invoke("gm:plugins:remove", extensionId, source)
            : invoke("gm:plugins:remove", extensionId),
        askAgain: (extensionId, integration, action) =>
          invoke("gm:plugins:ask-again", extensionId, integration, action),
      },
      integrations: (extensionId, request, options) =>
        invoke("gm:plugins:integrations", extensionId, request, options),
      changeSetting: (extensionId, action, value) =>
        invoke("gm:plugins:settings:change", extensionId, action, value),
      viewKeptFile: (extensionId, fileId) =>
        invoke("gm:plugins:view-kept-file", extensionId, fileId),
      saveKeptFile: (extensionId, fileId) =>
        invoke("gm:plugins:save-kept-file", extensionId, fileId),
      invoke: (extensionId, action, input, options) =>
        invoke("gm:plugins:invoke", extensionId, action, input, options),
      db: {
        request: (request) => invoke("gm:plugins:db", request),
        onChange: (listener) => subscribe("gm:plugins:db", listener),
      },
    },
  };
}
