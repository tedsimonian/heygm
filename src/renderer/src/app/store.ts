import type { StripPage } from "@shared/conversation";
import type { DeviceArrival } from "@shared/deviceArrival";
import type { ThisMac } from "@shared/devices";
import type { GmEvent } from "@shared/events";
import type { FirstRunView, StudioWord } from "@shared/firstRun";
import type { GmsView, ShowGmRefusal } from "@shared/gms";
import type { LastRound, LastTurn } from "@shared/lastTurn";
import type { ReleaseNotesView } from "@shared/releaseTracking";
import type { TaskBoard } from "@shared/tasks";
import { create, type StoreApi } from "zustand";
import { requestCharacterEmote } from "../character/emoteSignal";
import { stageNow } from "../character/stageClock";
import {
  applyStudioDependencies,
  applyStudioEvent,
  reconcileStudio,
  seedStudio,
  studioRoster,
} from "../character/studio/studioSignal";
import { changesOff, changesOffWords, isView, linkCameBack } from "../devices/viewWords";
import {
  beginPointing,
  offersSettingsSection,
  settingsPlaceState,
} from "../plugins/point/settingsPlace";
import { appReadExecutor, readBoardWithoutClosed } from "../plugins/reads/appExecutor";
import { ReadRound, windowReads } from "../plugins/reads/oneTime";
import type { AccountArrival } from "../settings/accountArrival";
import { readSecretsOffer } from "../settings/secretsTabOf";
import { detectVoiceSupport } from "../voice/voiceInput";
import { recognizerPlace } from "../voice/whisperClient";
import { type AppearanceSlice, appearanceSlice } from "./appearance";
import { askThread } from "./askThread";
import { type CardSlice, cardSlice } from "./cardActions";
import { startCardDrafts } from "./cardDrafts";
import { readCardsAgain } from "./cardsReadAgain";
import { type ComposerSlice, composerSlice, mainInputHeld, mainSendWaits } from "./composer";
import { followPolicy } from "./followPolicy";
import { keepWordsByGm } from "./gmWords";
import { keepReplies, mirrorReplyDrafts } from "./keptReplies";
import { followOverlayLending } from "./lendDraft";
import { conversationFocus, projectFocus } from "./projectFocus";
import { mirrorReviewModelPicks } from "./reviewModelPicks";
import { mirrorCardAnswers } from "./savedCardAnswers";
import { shownEntry, withoutKey } from "./stack";
import { openNotifiedCard, type StackSlice, stackSlice } from "./stackActions";
import { followStageBoard } from "./stageBoard";
import { STRIP_READ } from "./strip";
import { type VoiceSlice, voiceSlice } from "./voice";

/**
 * Shell state on real orchestrator data, composed of one slice per owner:
 * the look (./appearance.ts), the card stack (./stackActions.ts over the
 * pure ./stack.ts), the main message (./composer.ts), hold-to-talk
 * (./voice.ts) and what the person does on a card (./cardActions.ts).
 * This file keeps the window's own state, its boot, its reconnect and the
 * core's events. Any stack entry claims the Working layout; GM
 * mid-turn is `gmBusy`; studio work never heats the character (a
 * working helper shows only on its own cartridge).
 */
/**
 * `game` is the path from an idea to a finished game (docs/game-path.md); `story`
 * its story (docs/story.md); `editors` the editors of its systems
 * (docs/game-editors.md); `work` every helper's work in one list (docs/renderer.md).
 */
export type ShellView = "home" | "settings" | "game" | "story" | "editors" | "work";

/** What command search lists alone: open cards (Go to a card) or Settings' rows (Find a setting). */
export type CommandSearchOnly = "cards" | "settings" | null;

/** The window's own state: where it is, what it read from the core, and its boot. */
type ShellCore = {
  view: ShellView;
  /** The stage entry that has finished appearing, or null while none can take card commands. */
  readyCardId: string | null;
  /** This window is the card overlay and its outer entrance has not finished. */
  cardOverlayArriving: boolean;
  /** The GM agent is mid-turn: the character thinks while no entry is on the stack. */
  gmBusy: boolean;
  /** The GM agent is shortening its conversation: its face shows it thinking. */
  gmFolding: boolean;
  /** Active work-task activity, keyed for card-thread indicators. */
  studioActivity: Record<string, import("@shared/tasks").TaskView["activity"]>;
  /** Keyboard settings is recording a key: the window's keys run nothing (docs/keyboard.md). */
  recordingKeys: boolean;
  /**
   * The release notes the app showed, newest first, and the version running
   * now (docs/release-notes.md "Reading a note again"); null until read.
   */
  releaseNotes: ReleaseNotesView | null;
  /**
   * The first-launch state (docs/first-launch.md): null until read. While
   * the gate is open the stage carries the caption and the input is
   * disabled; the two stamps drive the input's hint.
   */
  firstRun: FirstRunView | null;
  /**
   * Whether the first read of `firstRun` has settled, answered or not.
   * Until it has, a send waits (`mainSendWaits`): a fresh profile's gate
   * may be up, and a turn sent then would skip its welcome.
   */
  firstRunSettled: boolean;
  /** Whether the window has asked for `firstRun` yet; a send waits only once it has (`firstRunUnread`). */
  firstRunAsked: boolean;
  /**
   * The last turn above the input (./LastTurn, docs/composer.md "The last
   * turn"): the person's newest message and the GM's reply line,
   * with the round before it (`previous`).
   * Read from the core as the window opens; `user_turn` and
   * `gm_reply` keep it after that.
   */
  lastTurn: LastTurn | null;
  /** The messages this window saw sent, so a new one enters as a new pair. */
  lastTurnSeq: number;
  /** Replies this window saw, so a repeated line still starts a fresh fade. */
  lastTurnReplySeq: number;
  /**
   * The GM's words so far beside the message `askId` names, while the
   * turn that read it runs (`gm_writing`); the reply line replaces
   * them, and the busy signal falling or a new message clears them.
   */
  gmWriting: { askId: string; text: string } | null;
  /**
   * The conversation's newest rounds for the strip (./strip, docs/composer.md
   * "The last turn"), with the `lastTurnSeq` it was read at; null until read
   * and on a home that refuses the read, when the strip shows messages alone.
   */
  stripPage: StripPage | null;
  initialized: boolean;
  /** Boot cards are present without an entrance; later shown surfaces may reveal. */
  cardsSnapshotLoaded: boolean;
  /**
   * The window's last read of the cards failed, so `cardsSnapshotLoaded`
   * waits on a read nothing else would ask: the next return to reach asks it
   * again (applyThisMac), as sightings wait on a loaded stack (useSeenReport).
   */
  cardsReadFailed: boolean;
  bootCardId: string | null;
  /**
   * Settings section to select when opening Settings (the restore card
   * lands on Subscriptions so the sign-in notice has a home).
   */
  settingsSection: string | null;
  /**
   * What a Settings section shows on arrival, named by a panel's
   * `point.openSettings` (docs/ui-plugins.md, "Pointing and the view"): an
   * id the section itself reads, such as an automation rule's, consumed
   * once by that section.
   */
  settingsItem: { section: string; item: string } | null;
  /**
   * The row Settings lands on (`src/shared/settingsPlaces.ts`): scrolled into
   * view, its control ringed and the row marked. Set beside `settingsItem`, so
   * a section that reads its own item keeps it; consumed once by the screen.
   */
  settingsLanding: { section: string; item: string } | null;
  /**
   * A card asking for a model account's sign-in: Settings -> Intelligence
   * lands on that account's row, or its provider's Add account chip, in the
   * group of the computer it names, and starts the sign-in there
   * (`AccountGroup`).
   */
  accountArrival: AccountArrival | null;
  /**
   * A card's Use a saved reset that needs Codex to sign in first: the
   * account's row starts the use on arrival, by the account's key.
   */
  pendingUseSavedReset: string | null;
  /**
   * A run-out card's Use saved resets on their own that needs Codex to sign
   * in first: the account's row turns it on on arrival, by the account's key.
   */
  pendingUseSavedResets: string | null;
  /**
   * The computer whose accounts Settings -> Intelligence shows on its tab
   * strip (`HOME_GROUP` or a computer's id), kept while Settings stays open;
   * null shows the GM's computer.
   */
  subscriptionsComputer: string | null;
  /**
   * A sign-in where projects live to start on arrival (git integration PR
   * 1.2): Projects starts the host's sign-in, so the code is on screen.
   */
  pendingForgeSignIn: string | null;
  /**
   * What Settings -> Devices does on arrival from a card (docs/devices.md,
   * "Asking the GM"): make a link, remove a device, add a Mac at an
   * address, or update GM on one added that way.
   */
  pendingDeviceArrival: DeviceArrival | null;
  /**
   * A private site Settings -> General adds on arrival from the app's Allow
   * card (docs/task-browser.md, "Private sites"), then forgets.
   */
  pendingPrivateSite: string | null;
  /** A computer's own sign-in where projects live that Settings -> Projects starts on arrival. */
  pendingDeviceForgeSignIn: { deviceId: string; host: string } | null;
  /**
   * What this app is on its Mac (docs/view.md): the one holding GM,
   * or one controlling GM on another Mac, with how well it hears it.
   * null until read. While changes are off there, nothing is sent.
   */
  thisMac: ThisMac | null;
  applyThisMac: (thisMac: ThisMac) => void;
  /**
   * The newest `caughtUp` of the Mac this one controls whose reading of
   * everything again has finished here; while it is behind, the window says
   * it is catching up (docs/view.md, "Live, catching up or out of reach").
   * -1 until the first `thisMac` is read, whose count the window's own
   * first reads cover.
   */
  rereadThrough: number;
  /**
   * Whether Settings -> Devices is offered here (`gm:devices:shown`,
   * docs/devices.md): its commands are listed only then. False until read;
   * a computer that controls the GM reads it from that computer.
   */
  devicesShown: boolean;
  browserDisabled: boolean;
  /**
   * The GMs this computer keeps and which one the window shows
   * (docs/view.md, "Several GMs"); null until read. The top line is
   * their switcher while more than one is kept.
   */
  gms: GmsView | null;
  /** The switcher's menu is open, from a press on the top line or its key. */
  gmsOpen: boolean;
  /**
   * The kept GM whose row in Settings -> Devices opens with its Take
   * over question asked, picked in the switcher (`GmRow.takeOver`);
   * the row clears it as it asks.
   */
  gmTakeOver: string | null;
  /**
   * The GM a switch to it was just refused for, with why, which its
   * item in the switcher and its row in Settings -> Devices say until the
   * next switch or the menu closes (`showGm`).
   */
  gmRefused: { id: string; refused: ShowGmRefusal } | null;
  /**
   * Whether the GM's computer keeps protected storage
   * (`gm:secrets:shown`, docs/secrets.md): without it, Settings -> Secrets
   * holds only Signed-in sites (`secretsSitesOnly`) or is not offered, and
   * Move from another tool is not listed. False until read; on a Mac that
   * controls another, the GM's computer answers it.
   */
  secretsShown: boolean;
  /**
   * Whether Settings -> Secrets is offered for Signed-in sites alone: no
   * protected storage, but task browsers kept (`readSecretsOffer`,
   * `secretsTabOf`). False until read.
   */
  secretsSitesOnly: boolean;
  /**
   * Whether no helper's use that needs a new approval can be allowed here (`secretsStudioOff`,
   * docs/secrets.md, "On a computer that cannot confirm you"), as
   * `gm:secrets:shown` answers it: Move from another tool's command is off.
   */
  secretsStudioOff: boolean;
  /**
   * Whether calls with the GM are offered here (`gm:call:shown`,
   * docs/live-voice.md, "Where calls are offered"). False until read.
   */
  callsShown: boolean;
  /**
   * Reads the stage again from the Mac this one controls, after a gap it
   * could not replay (that Mac restarted, or this one was away too long),
   * settling once the cards, their threads, the board, the release notes,
   * the first launch's state and the last turn are read.
   */
  resync: () => Promise<void>;
  init: () => void;
  /** Re-read the first-launch state from the core (after an account change). */
  loadFirstRun: () => Promise<void>;
  /** The person's first turn just left: the first-run hint is over. */
  markFirstTurn: () => void;
  /** Read the last turn from the core; a message seen sent meanwhile is newer and wins. */
  loadLastTurn: () => Promise<void>;
  /** Ask the home whether the GM works now; a push heard meanwhile is newer. */
  loadGmBusy: () => Promise<void>;
  /** Read the strip's page of the conversation again; a message sent meanwhile reads it once more. */
  loadStripPage: () => Promise<void>;
  noteStudioWord: (word: StudioWord) => void;
  setView: (view: ShellView) => void;
  /** Command search is open over the window (docs/keyboard.md). */
  commandSearchOpen: boolean;
  /** Open on open cards or Settings' rows alone, or on every row (null). */
  commandSearchOnly: CommandSearchOnly;
  /** The words its field starts with when it opens. */
  commandSearchWords: string;
  setCommandSearchOpen: (open: boolean, only?: CommandSearchOnly, words?: string) => void;
  clearSettingsSection: () => void;
  clearSettingsItem: () => void;
  clearSettingsLanding: () => void;
  clearAccountArrival: () => void;
  clearPendingUseSavedReset: () => void;
  clearPendingUseSavedResets: () => void;
  setSubscriptionsComputer: (id: string | null) => void;
  clearPendingForgeSignIn: () => void;
  clearPendingDeviceArrival: () => void;
  clearPendingDeviceForgeSignIn: () => void;
  applyEvent: (event: GmEvent) => void;
};

export type ShellState = ShellCore &
  AppearanceSlice &
  StackSlice &
  ComposerSlice &
  VoiceSlice &
  CardSlice;
/** The store's own writer and reader, as each slice (`(set, get)`) is handed them. */
export type ShellSet = StoreApi<ShellState>["setState"];
export type ShellGet = StoreApi<ShellState>["getState"];

/** Reads the notes the app showed; unanswered, the last known stay. */
function readReleaseNotes(round = new ReadRound()): Promise<void> {
  return round
    .ask("gm:release-notes:list", [], () => window.heygm.releaseNotes.list())
    .then((releaseNotes) => useShellStore.setState({ releaseNotes }))
    .catch(() => {});
}

/** Whether Settings -> Devices is offered (`gm:devices:shown`); unanswered, the last known stays. */
function readDevicesShown(round = new ReadRound()): Promise<void> {
  return round
    .ask("gm:devices:shown", [], () => window.heygm.devices.shown())
    .then(({ shown }) => useShellStore.setState({ devicesShown: shown }))
    .catch(() => {});
}

// A system unlock outside the app sends no push. Only while a Linux start is
// locked, repeat the small status read, never the list or history.
const RECHECK_LOCK_MS = 5_000;
let lockCheck: ReturnType<typeof setTimeout> | undefined;
let secretsRead = 0;

function readSecretsShown(round = new ReadRound()): Promise<void> {
  clearTimeout(lockCheck);
  const read = ++secretsRead;
  return readSecretsOffer(round)
    .then(({ shown, studioOff, sitesOnly, restartLock }) => {
      // An earlier read must not bring the card back after an unlock or reconnect.
      if (read !== secretsRead) return;
      useShellStore.setState({
        secretsShown: shown,
        secretsStudioOff: studioOff,
        secretsSitesOnly: sitesOnly,
      });
      useShellStore.getState().showRestartLock(restartLock);
    })
    .catch(() => {})
    .finally(() => {
      const s = useShellStore.getState();
      if (read === secretsRead && s.restartLockId && !changesOff(s.thisMac))
        lockCheck = setTimeout(readSecretsShown, RECHECK_LOCK_MS);
    });
}

/** Whether calls are offered (`gm:call:shown`); unanswered, the last known stays. */
function readCallsShown(round = new ReadRound()): Promise<void> {
  return round
    .ask("gm:call:shown", [], () => window.heygm.voice.callShown())
    .then(({ shown }) => useShellStore.setState({ callsShown: shown }))
    .catch(() => {});
}

/**
 * Reads the cards and sets what `loaded` gives once they are applied, and
 * resolves to whether they were read. A read that fails is remembered (`cardsReadFailed`) rather than only swallowed, as
 * `cardsSnapshotLoaded` would otherwise stay false until the next catch-up.
 */
function loadCards(
  get: ShellGet,
  set: (partial: Partial<ShellState>) => void,
  loaded: () => Partial<ShellState>,
  round?: ReadRound,
): Promise<boolean> {
  return readCardsAgain(get, () => set({ ...loaded(), cardsReadFailed: false }), round).then(
    () => true,
    () => {
      set({ cardsReadFailed: true });
      return false;
    },
  );
}

windowReads.follow(readReleaseNotes);
windowReads.follow(readDevicesShown);
windowReads.follow(readSecretsShown);
windowReads.follow(readCallsShown);
windowReads.follow(readBoard);
windowReads.follow((round, reload) => {
  const { getState, setState } = useShellStore;
  if (reload || getState().cardsReadFailed)
    return loadCards(getState, setState, () => ({ cardsSnapshotLoaded: true }), round);
});

function readBoard(round?: ReadRound): Promise<void> {
  // The stage has no use for closed rows.
  return readBoardWithoutClosed(round)
    .then(seatStudio)
    .catch(() => {});
}

function seatStudio(board: TaskBoard): void {
  seedStudio(studioRoster(), board.tasks, stageNow());
  reconcileStudio(studioRoster(), board, stageNow());
  useShellStore.setState({
    studioActivity: Object.fromEntries(
      board.tasks
        .filter((task) => task.kind === "work" && task.status === "active")
        .map((task) => [task.id, task.activity]),
    ),
  });
}

/**
 * Each read of the first-launch state, and the newest one applied: a read
 * waiting at the window's fence never overwrites an answer read after it.
 */
let firstRunReads = 0;
let firstRunApplied = 0;

/** The GM's state pushes heard, so an answer read before one never overwrites it. */
let gmStatesHeard = 0;

/** The newest round as the older one once a new message is sent: everything but its own older round. */
function olderRound({ previous: _previous, ...round }: LastTurn): LastRound {
  return round;
}

export const useShellStore = create<ShellState>()((set, get) => ({
  ...appearanceSlice(set, get),
  ...stackSlice(set, get),
  ...composerSlice(set, get),
  ...voiceSlice(set, get),
  ...cardSlice(set, get),
  view: "home",
  readyCardId: null,
  cardOverlayArriving: false,
  gmBusy: false,
  gmFolding: false,
  studioActivity: {},
  recordingKeys: false,
  releaseNotes: null,
  firstRun: null,
  firstRunSettled: false,
  firstRunAsked: false,
  lastTurn: null,
  lastTurnSeq: 0,
  lastTurnReplySeq: 0,
  gmWriting: null,
  stripPage: null,
  initialized: false,
  cardsSnapshotLoaded: false,
  cardsReadFailed: false,
  bootCardId: null,
  settingsSection: null,
  settingsItem: null,
  settingsLanding: null,
  accountArrival: null,
  pendingUseSavedReset: null,
  pendingUseSavedResets: null,
  subscriptionsComputer: null,
  pendingForgeSignIn: null,
  pendingDeviceArrival: null,
  pendingPrivateSite: null,
  pendingDeviceForgeSignIn: null,
  thisMac: null,
  rereadThrough: -1,
  devicesShown: false,
  browserDisabled: false,
  gms: null,
  gmsOpen: false,
  gmTakeOver: null,
  gmRefused: null,
  secretsShown: false,
  secretsSitesOnly: false,
  callsShown: false,
  secretsStudioOff: false,
  applyThisMac: (thisMac) => {
    const before = get().thisMac;
    set({ thisMac });
    // The window's own first reads cover what the first answer counts.
    if (get().rereadThrough < 0 && isView(thisMac)) set({ rereadThrough: thisMac.caughtUp });
    // A window whose control is off shows nothing of the GM, command
    // search and its Settings included (docs/view.md, "A computer that cannot
    // control"): it forgets the cards it kept and leaves Settings, and reads
    // the cards again once control is back.
    const offBefore = isView(before) && before.controlOff === true;
    const offNow = isView(thisMac) && thisMac.controlOff === true;
    if (offNow && !offBefore) set({ cards: [], threads: {}, view: "home" });
    if (isView(before) && changesOff(before) && !changesOff(thisMac)) {
      // Changes are on again: what said they were off goes, the words stay.
      const off = changesOffWords(before);
      set((s) => ({
        composerNotice: s.composerNotice === "away" ? null : s.composerNotice,
        replyNotices: Object.fromEntries(
          Object.entries(s.replyNotices).filter(([, notice]) => notice !== "away"),
        ),
        cardActionErrors: Object.fromEntries(
          Object.entries(s.cardActionErrors).filter(([, error]) => error !== off),
        ),
      }));
    }
    const through =
      isView(before) && isView(thisMac) && thisMac.caughtUp > before.caughtUp
        ? thisMac.caughtUp
        : undefined;
    const localGap =
      thisMac.role === "home" &&
      before?.role === "home" &&
      (thisMac.caughtUp ?? 0) > (before.caughtUp ?? 0);
    if (through !== undefined || localGap || (offBefore && !offNow)) {
      void get()
        .resync()
        .then(() => {
          if (through !== undefined)
            set((s) => ({ rereadThrough: Math.max(s.rereadThrough, through) }));
        });
    } else if (linkCameBack(before, thisMac)) {
      void windowReads.welcome(false);
    }
  },
  resync: async () => {
    set({ cardsSnapshotLoaded: false });
    const reads: Promise<unknown>[] = [windowReads.welcome(true)];
    for (const cardId of Object.keys(get().threads))
      reads.push(askThread(get, cardId, () => window.heygm.cards.thread(cardId)).catch(() => {}));
    // A turn that began or ended while this Mac was away said so to nobody here.
    set({ gmFolding: false, gmWriting: null });
    reads.push(get().loadGmBusy(), get().loadFirstRun(), get().loadLastTurn());
    await Promise.allSettled(reads);
  },
  init: () => {
    if (get().initialized) return;
    set({ initialized: true });
    // What this app is: the one holding GM, or a view of another Mac.
    window.heygm.devices.onThisMac((thisMac) => get().applyThisMac(thisMac));
    void window.heygm.devices
      .thisMac()
      .then((thisMac) => {
        if (!get().thisMac) get().applyThisMac(thisMac);
      })
      .catch(() => {});
    // The GMs this computer keeps, whole after every change and check.
    window.heygm.devices.onGms((gms) => set({ gms }));
    void window.heygm.devices
      .gms()
      .then((gms) => {
        if (!get().gms) set({ gms });
      })
      .catch(() => {});
    // Asked once: a build offers Devices or not for as long as it runs. A
    // view asks that GM, so an ask refused while it is away is asked
    // again when it comes back in reach (applyThisMac).
    readDevicesShown();
    // The first status read also covers a lock already present at startup.
    readSecretsShown();
    readCallsShown();
    if (window.heygm.policy)
      followPolicy((policy) => set({ browserDisabled: policy.effective.disableBrowser }));
    window.heygm.cards.onCards((cards) => get().applyCards(cards));
    // The project focus holds other projects' cards back (docs/project-focus.md "The card stack").
    projectFocus.subscribe(() => get().applyHold());
    window.heygm.cards.onThread((thread) => get().applyThread(thread.cardId, thread.messages));
    // Each open card's unsent draft follows every window (./cardDrafts.ts).
    startCardDrafts(get, set, useShellStore.subscribe);
    // The message box's message stays with the GM it was typed for, and outlives
    // a close (./gmWords.ts), as every reply's pastes, files and pictures do (./keptReplies.ts).
    keepWordsByGm(get, set, useShellStore.subscribe);
    keepReplies(get, set, useShellStore.subscribe);
    // The card overlay's message box borrows the main message and gives it back (./lendDraft.ts).
    followOverlayLending(get, set);
    // A click on a card's notification brings that card to the front, here or
    // in the window the click opened (src/main/notifiedCard.ts).
    window.heygm.cards.onNotified(() => void openNotifiedCard(get).catch(() => {}));
    window.heygm.events.on((event) => get().applyEvent(event));
    // Unanswered (a Mac this one controls is out of reach): the stage stays
    // as it is, and reads again when that Mac is back (resync).
    void loadCards(get, set, () => ({
      cardsSnapshotLoaded: true,
      bootCardId: shownEntry(get())?.id ?? null,
    }))
      .then((read) => (read ? openNotifiedCard(get) : undefined))
      .catch(() => {});
    // The studio's roster at boot (a side channel, never shell state) is
    // the first board the stage holds. A new or cleared wait, and a task's
    // parts and their links, arrive on the sequenced board, not on
    // task_changed, and so does a record erased with no close of its own,
    // such as a failed start's. The stage reads the board the
    // Tasks panel reads, which folds the core's deltas and reads again on a
    // gap, so every board change moves the stage too.
    followStageBoard(appReadExecutor(), {
      seat: seatStudio,
      move: (board) => {
        applyStudioDependencies(studioRoster(), board.tasks);
        reconcileStudio(studioRoster(), board, stageNow());
      },
    });
    // The activity feed is not shell state: its rail panel reads it from
    // the core over the read catalog (feed.recent - docs/ui-plugins.md),
    // which is also where its persistence across restarts lives.
    window.heygm.settings.onDictation(get().applyDictation);
    void window.heygm.settings
      .getDictation()
      .then(get().applyDictation)
      .catch(() => {});
    // What's new reads the notes the app showed (docs/release-notes.md).
    window.heygm.releaseNotes.onChange((releaseNotes) => set({ releaseNotes }));
    window.heygm.secrets.onChange(() => readSecretsShown());
    void readReleaseNotes();
    // The graphics gate: no card or adapter where the model runs means the
    // voice affordance hides entirely.
    void recognizerPlace()
      .then(detectVoiceSupport)
      .then((supported) => set({ voiceSupported: supported }));
    void window.heygm.voice
      .status()
      .then((status) => set({ voiceModelReady: status.modelReady }))
      .catch(() => {});
    // The first-launch gate is read once here and again on every quota
    // push, which follows each account change (docs/first-launch.md).
    void get().loadFirstRun();
    void get().loadLastTurn();
    void get().loadGmBusy();
    window.heygm.quota.onSnapshot(() => {
      void get().loadFirstRun();
    });
    window.heygm.models.onChanged(() => {
      void get().loadFirstRun();
    });
    window.heygm.voice.onProgress((progress) => {
      // A panel or the GM can start the download outside this page.
      if (progress.fraction === 1) set({ voiceModelReady: true });
      const notice = get().voiceNotice;
      if (notice?.kind === "download") {
        set({ voiceNotice: { kind: "download", fraction: progress.fraction } });
      }
    });
  },
  loadFirstRun: async () => {
    const read = ++firstRunReads;
    if (!get().firstRunAsked) set({ firstRunAsked: true });
    try {
      const firstRun = await window.heygm.app.firstRun();
      // An answer that opens the input waits at the window's fence: the core
      // publishes the welcome before it answers, and Chromium can hand the
      // window this answer ahead of that push (docs/first-launch.md).
      if (
        mainSendWaits(get()) &&
        !mainSendWaits({ firstRun, firstRunAsked: true, firstRunSettled: true })
      )
        await window.heygm.app.fence();
      if (read < firstRunApplied) return;
      firstRunApplied = read;
      // In one update, so a gated profile's input never opens in between.
      set({ firstRun, firstRunSettled: true });
    } catch {
      // An unreadable core answer leaves the last known state in place. A
      // first read that fails still settles: sends go as they would with no
      // gate, rather than waiting for a read that may not come.
      set({ firstRunSettled: true });
    }
    // A send pressed while the read was out goes now, unless the gate is up:
    // first-run setup comes first, and the words stay in the box.
    if (get().sendWaiting) {
      set({ sendWaiting: false });
      if (!mainInputHeld(get())) get().submit();
    }
  },
  markFirstTurn: () =>
    set((s) =>
      s.firstRun && s.firstRun.firstTurnAt === null
        ? { firstRun: { ...s.firstRun, firstTurnAt: Date.now() } }
        : {},
    ),
  loadGmBusy: async () => {
    const heard = gmStatesHeard;
    let busy = false;
    try {
      ({ busy } = await window.heygm.conversation.state());
    } catch {
      // Out of reach, or an older home: rest, since no push may ever say a turn ended.
    }
    if (heard === gmStatesHeard) set({ gmBusy: busy });
  },
  loadLastTurn: async () => {
    const seq = get().lastTurnSeq;
    try {
      const lastTurn = await window.heygm.conversation.lastTurn();
      if (get().lastTurnSeq === seq) set({ lastTurn });
    } catch {
      // An unreadable answer leaves the area as it is.
    }
  },
  loadStripPage: async () => {
    const seq = get().lastTurnSeq;
    const focus = conversationFocus();
    try {
      const page = await window.heygm.conversation.thread({
        limit: STRIP_READ,
        ...(focus ? { projectId: focus } : {}),
      });
      // A page read across a message sent meanwhile cannot say which
      // messages it holds, and one read for another focus holds other rounds.
      if (get().lastTurnSeq === seq && conversationFocus() === focus)
        set({ stripPage: { rounds: page.rounds, seq } });
    } catch {
      // A home that cannot answer keeps the strip to the messages the window holds.
      set({ stripPage: null });
    }
  },
  noteStudioWord: (word) => {
    const key = word === "working" ? "workingWordAt" : "idleWordAt";
    // Taught on the stage at once, so the word never shows again while the core writes it.
    set((s) => (s.firstRun ? { firstRun: { ...s.firstRun, [key]: Date.now() } } : {}));
    void window.heygm.app
      .noteStudioWord(word)
      .then((firstRun) => set({ firstRun }))
      .catch(() => {});
  },
  setView: (view) => set({ view }),
  commandSearchOpen: false,
  commandSearchOnly: null,
  commandSearchWords: "",
  setCommandSearchOpen: (commandSearchOpen, only, words) =>
    set({
      commandSearchOpen,
      ...(only === undefined ? {} : { commandSearchOnly: only }),
      ...(words === undefined ? {} : { commandSearchWords: words }),
    }),
  clearSettingsSection: () => set({ settingsSection: null }),
  clearSettingsItem: () => set({ settingsItem: null }),
  clearSettingsLanding: () => set({ settingsLanding: null }),
  clearAccountArrival: () => set({ accountArrival: null }),
  clearPendingUseSavedReset: () => set({ pendingUseSavedReset: null }),
  clearPendingUseSavedResets: () => set({ pendingUseSavedResets: null }),
  setSubscriptionsComputer: (id) => set({ subscriptionsComputer: id }),
  clearPendingForgeSignIn: () => set({ pendingForgeSignIn: null }),
  clearPendingDeviceArrival: () => set({ pendingDeviceArrival: null }),
  clearPendingDeviceForgeSignIn: () => set({ pendingDeviceForgeSignIn: null }),
  applyEvent: (event) => {
    // The shared show-card door (gm:cards:show-past): GM's pointing
    // and the shell's own gestures open the same held past-card entry.
    if (event.type === "past_card_shown") get().openPastCard(event.cardId);
    if (event.type === "open_card_shown") get().focusCard(event.cardId);
    // The GM's show-task and show-settings point as a panel's
    // `point.openRecord` and `point.openSettings` do (docs/primitives/app-actions.md).
    if (event.type === "task_record_shown") {
      beginPointing();
      if (get().view !== "home") get().setView("home");
      get().openRecord(event.taskId);
    }
    if (event.type === "settings_shown") {
      // The check a panel's point.openSettings meets: a section this window
      // does not offer opens nothing, never another tab.
      const place = { section: event.section, ...(event.item ? { item: event.item } : {}) };
      const newest = beginPointing();
      void offersSettingsSection(place.section, get().thisMac).then((offered) => {
        if (offered && newest()) set(settingsPlaceState(place));
      });
    }
    // Fleet moments the character reacts to (person-approved emote set),
    // keyed on the record since task-system P5: work landing or merging is
    // the rare success worth a celebrate; a task failing for good, or a
    // failed turn, earns a brief confusion. Only a status TRANSITION fires
    // (`from` differs), so a later write on a closed row - its worktree
    // going, a card resolving - never re-fires it. The motion is purely
    // visual - a side channel, not state - and the machine holds it off
    // while the voice has the conn.
    if (event.type === "task_changed" && event.from !== event.status) {
      const reason = event.closedReason;
      if (
        event.status === "done" &&
        (reason === "landed" ||
          reason === "merged" ||
          reason === "released" ||
          // An answer task delivered (Task B): the person resolved its card
          // and the row closed done/answered. Keyed on the event's kind, so a
          // question row the GM answered does not celebrate.
          (reason === "answered" && event.kind === "work"))
      ) {
        requestCharacterEmote("celebrate");
      } else if (event.status === "dropped" && reason === "failed") {
        requestCharacterEmote("confused");
      }
    }
    // The record states the third of the person's helpers that finished
    // (the create-your-own-panel slot, docs/first-launch.md): until it does,
    // a task closing done is the moment to read it again.
    if (
      event.type === "task_changed" &&
      event.status === "done" &&
      event.from !== "done" &&
      get().firstRun?.thirdHelperDoneAt === undefined
    )
      void get().loadFirstRun();
    if (event.type === "turn_failed") requestCharacterEmote("confused");
    // An emote's words reach the window only as a turn's reply line, which
    // the core chooses and sends (`gm_reply`).
    if (event.type === "gm_emote") requestCharacterEmote(event.emote);
    // The last turn above the input (./LastTurn): a message sent starts a
    // new round, the newest becomes the older one, and the turn that read
    // it fills in the reply line.
    if (event.type === "user_turn") {
      set((s) => ({
        lastTurn: {
          you: event.text,
          reply: null,
          ...(event.through ? { through: event.through } : {}),
          ...(event.spoken ? { spoken: true as const } : {}),
          ...(event.callTurn ? { callTurn: event.callTurn } : {}),
          ...(event.askId !== undefined ? { askId: event.askId } : {}),
          ...(event.sentAt !== undefined ? { sentAt: event.sentAt } : {}),
          ...(event.files && event.words !== undefined
            ? { files: event.files, words: event.words }
            : {}),
          previous: s.lastTurn ? olderRound(s.lastTurn) : null,
        },
        lastTurnSeq: s.lastTurnSeq + 1,
        gmWriting: null,
      }));
      // A call's request may finish and replace the newest message, which
      // then no longer shows (docs/live-voice.md, "The bridge"); the
      // receipt does not say so, and the core's read does.
      if (event.spoken) void get().loadLastTurn();
    }
    if (event.type === "gm_writing") set({ gmWriting: { askId: event.askId, text: event.text } });
    if (event.type === "gm_reply") {
      const reply = {
        text: event.text,
        ...(event.problem ? { problem: true } : {}),
        ...(event.eligibility ? { eligibility: event.eligibility } : {}),
        ...(event.words ? { words: event.words } : {}),
        ...(event.withdrawn ? { withdrawn: true as const } : {}),
      };
      set((s) => {
        const turn = s.lastTurn;
        if (!turn) return {};
        // A line naming another message stands beside that one: a message
        // taken back is the older round once any newer one was sent
        // (docs/composer.md "The last turn"), and a line for neither round
        // is not drawn here.
        if (event.askId && turn.askId && turn.askId !== event.askId)
          return turn.previous?.askId === event.askId
            ? { lastTurn: { ...turn, previous: { ...turn.previous, reply } } }
            : {};
        return {
          lastTurn: { ...turn, reply },
          lastTurnReplySeq: s.lastTurnReplySeq + 1,
          gmWriting: null,
        };
      });
    }
    // The studio stage follows the same stream: spawns, activity, packets,
    // closes (character/studio/studioSignal.ts) - a side channel like the emotes.
    applyStudioEvent(studioRoster(), event, stageNow());
    if (event.type === "task_changed" && event.kind === "work") {
      set((s) => ({
        studioActivity:
          event.status === "active"
            ? { ...s.studioActivity, [event.taskId]: event.activity }
            : withoutKey(s.studioActivity, event.taskId),
      }));
    }
    if (event.type === "gm_state") {
      gmStatesHeard += 1;
      const folding = event.folding === true;
      set({
        gmBusy: event.busy,
        ...(event.busy ? {} : { gmWriting: null }),
        gmFolding: folding,
      });
    }
  },
}));

// A card's picks outlive a restart: the saved copy follows every reading and
// every retirement the shell makes (./savedCardAnswers.ts).
useShellStore.subscribe((state, previous) =>
  mirrorCardAnswers(state.cardAnswers, previous.cardAnswers),
);
// So do the words of its reply, and of a line to a helper (./keptReplies.ts).
useShellStore.subscribe((state, previous) =>
  mirrorReplyDrafts(state.replyDrafts, previous.replyDrafts),
);
useShellStore.subscribe((state, previous) =>
  mirrorReviewModelPicks(state.reviewModelPicks, previous.reviewModelPicks),
);

// A card's landed sign-in lives only while Settings stays open:
// one left for a computer that never reported starts nothing on a later visit.
useShellStore.subscribe((state, previous) => {
  if (previous.view === "settings" && state.view !== "settings" && state.accountArrival)
    useShellStore.setState({ accountArrival: null });
});

// Settings opens on the GM's computer's accounts; the pick lasts while it stays open.
useShellStore.subscribe((state, previous) => {
  if (previous.view === "settings" && state.view !== "settings" && state.subscriptionsComputer)
    useShellStore.setState({ subscriptionsComputer: null });
});
