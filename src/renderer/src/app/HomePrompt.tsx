import { type DictationSettings, dictationKeyCap } from "@shared/dictation";
import { type FirstRunView, isFirstRunHint } from "@shared/firstRun";
import * as m from "@shared/i18n/messages.generated";
import { hasNotTypingKeys } from "@shared/keyboard";
import { keyName, markKey } from "@shared/keyCaps";
import {
  type KeyboardEvent,
  memo,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
import { mainDestination } from "../attachments/destinations";
import { useFileIntake } from "../attachments/useFileIntake";
import { useAnyCallOn, useCallTurns } from "../call/callController";
import { VoiceInput } from "../design";
import { thisDesktop } from "../design/core/desktop";
import { useInstalledKeymap } from "../design/core/installedKeys";
import { GoOn } from "../game/GoOn";
import { CallNotice } from "./CallNotice";
import { ComposerNotice } from "./ComposerNotice";
import { ControlOffNotice } from "./ControlOffNotice";
import { scrollShownCard } from "./cardStage";
import { mainInputHeld, recordingIntoMain } from "./composer";
import { DiagnosticsNotice } from "./DiagnosticsNotice";
import { focusTakenElsewhere } from "./focusRecovery";
import { useCommandKeys } from "./keyHints";
import { LastTurn, useCardUp } from "./LastTurn";
import { usePromptFoot } from "./promptFoot";
import {
  lastTurnLane,
  lastTurnRise,
  PROMPT_WIDTH,
  promptFoldsRails,
  promptShellMax,
} from "./promptGeometry";
import { foldRails, useShellLayout } from "./shellLayout";
import { useChatShown } from "./side/SidePlace";
import { CHAT, openSide, useQuietStudio, useSide } from "./side/sideStore";
import { shownEntry } from "./stack";
import { useShellStore } from "./store";
import { shownStrip, stripRoundHeight } from "./strip";
import { useTypingMark } from "./typingMarkState";
import { useMessageBoxCall } from "./useCallFace";
import { VoiceNotice } from "./VoiceNotice";
import { WorkSetupNotice } from "./WorkSetupNotice";
import { FACTS_ROW, StudioFacts, StudioTrays, useStudioFacts } from "./work/StudioFacts";

/**
 * A key hint as a sentence writes it: a letter pressed with no modifier, the
 * one chord `chordLabel` draws as a lone capital, stays as it is typed
 * (`press i`, `press ⌃X m`), since a capital in a sentence reads as Shift.
 */
function typedKeys(keys: string): string {
  return keys.replace(/(?<=^| )[A-Z](?= |$)/g, (letter) => letter.toLowerCase());
}

/**
 * The input's hint - transcription status, the gated line, the return key,
 * the first-run hint, or the standard one - in the language the window
 * speaks, fullest form first, then the shorter forms a narrow input shows
 * (docs/composer.md, "Growth and reflow"). Each shorter form keeps what the
 * empty box does not already say. The voice hint's shortest form is for a
 * key whose name is longer than a Mac's glyph, as Linux's Ctrl is. The
 * first-run hint ends on its frame ("give" is not "chat"), then on the
 * typed-only line, which fits the narrowest input in a language whose frame
 * does not, as German's. The return hint's shortest form fits the narrowest
 * input with Emacs's Ctrl+X m, the longest key a preset gives; a key a person
 * set that is longer still ends on the typed-only line, never on a sentence
 * cut off. The gated lines fit the disabled input whole, which
 * has no Add files button. A message names the dictation key by its cap
 * alone, so each language says "right" in its own word order.
 */
export function inputPlaceholder(input: {
  firstRun: FirstRunView | null;
  voiceSupported: boolean | null;
  dictation?: DictationSettings | null;
  transcribing: boolean;
  returnToMessageKey?: string;
  onCall?: boolean;
  /** Mark each key, for a field that draws it (`markKey`); the words alone otherwise. */
  drawKeys?: boolean;
}): readonly string[] {
  const named = (key: string) => (input.drawKeys ? markKey(key) : key);
  if (input.transcribing) return [m.shellPromptTranscribing(), m.shellPromptTranscribingShort()];
  if (input.firstRun?.gateOpen)
    return [
      input.firstRun.freshCheck ? m.shellPromptCheckConnection() : m.shellPromptConnectFirst(),
    ];
  if (input.onCall) return [m.shellPromptOnCall()];
  const typeOnly = [m.shellPromptMessageFirstMate()];
  if (input.returnToMessageKey) {
    const key = named(typedKeys(input.returnToMessageKey));
    return [
      m.shellPromptReturnToMessage({ key }),
      m.shellPromptReturnToMessageShort({ key }),
      m.shellPromptReturnToMessageShortest({ key }),
      ...typeOnly,
    ];
  }
  const noVoice =
    input.voiceSupported === false ||
    input.dictation === null ||
    input.dictation?.enabled === false;
  if (input.dictation?.enabled === false) return typeOnly;
  const desktop = thisDesktop();
  const cap = dictationKeyCap(input.dictation?.key ?? desktop.dictationKey, desktop.keys);
  const key = input.drawKeys ? markKey(cap) : keyName(cap, desktop.windows);
  if (input.firstRun && isFirstRunHint(input.firstRun)) {
    const frame = [m.shellPromptFirstTask(), ...typeOnly];
    return noVoice
      ? frame
      : [m.shellPromptFirstTaskVoice({ key }), m.shellPromptFirstTaskVoiceShort({ key }), ...frame];
  }
  return noVoice
    ? typeOnly
    : [
        m.shellPromptVoice({ key }),
        m.shellPromptVoiceShort({ key }),
        m.shellPromptVoiceShortest({ key }),
      ];
}

/**
 * The key `inputPlaceholder` names to come back to the main message, in the
 * window and the card overlay alike: only while the box is neither focused nor
 * held, and only when the installed keys hold a not-typing key, since only
 * then does a typed letter run a command instead of writing.
 */
export function useReturnToMessageKey(focused: boolean, held: boolean): string | undefined {
  const { bindings } = useInstalledKeymap();
  const messageKeys = useCommandKeys("focus.main-message");
  return !focused && !held && hasNotTypingKeys(bindings) ? messageKeys.keys : undefined;
}

/**
 * The input's room between the docked rails (docs/renderer.md, "Docked rails
 * and the input's room"): where they would leave it narrower than
 * `PROMPT_MIN_WIDTH`, they fold for it as they do for a card, with no card
 * up too, and come back once the window or a smaller Size gives the room
 * back. It reads what the rails ask for, never what they take, so the fold
 * cannot undo itself; it is its own component, so typing never re-reads it.
 */
const PromptRoom = memo(function PromptRoom() {
  const layout = useShellLayout();
  const folds = promptFoldsRails(layout.windowWidth, layout.left, layout.right);
  useLayoutEffect(() => {
    foldRails("prompt", folds);
    return () => foldRails("prompt", false);
  }, [folds]);
  return null;
});

/** The tallest the message box grows at the foot of the chat, px. */
const CHAT_BOX_MAX = 260;

/**
 * Prompt, window-centred (under the card's column side by side), painted
 * above the stage so it stays clickable. In the quiet studio the row under
 * the board holds the facts and the game's buttons alone, and the box stands
 * in the side place's chat. `focusHandled` is the last focus
 * request answered, kept by the shell because Settings unmounts the prompt.
 */
export const HomePrompt = memo(function HomePrompt({
  focusHandled,
}: {
  focusHandled: RefObject<number>;
}) {
  const [focused, setFocused] = useState(false);
  const cardShift = useShellStore((s) => s.cardColumnShift);
  const inputText = useShellStore((s) => s.inputText);
  const setInputText = useShellStore((s) => s.setInputText);
  const setInputCaret = useShellStore((s) => s.setInputCaret);
  const abandonRecording = useShellStore((s) => s.abandonRecording);
  const acceptRecording = useShellStore((s) => s.acceptRecording);
  const submit = useShellStore((s) => s.submit);
  const attachments = useShellStore((s) => s.attachments);
  const attachImages = useShellStore((s) => s.attachImages);
  const removeAttachment = useShellStore((s) => s.removeAttachment);
  const pastes = useShellStore((s) => s.pastes);
  const attachPastedText = useShellStore((s) => s.attachPastedText);
  const removePaste = useShellStore((s) => s.removePaste);
  const attachedFiles = useShellStore((s) => s.attachedFiles);
  const removeAttachedFile = useShellStore((s) => s.removeAttachedFile);
  const recallLastSent = useShellStore((s) => s.recallLastSent);
  const replacing = useShellStore((s) => s.replacing !== null);
  const showComposerNotice = useShellStore((s) => s.showComposerNotice);
  const dictation = useShellStore((s) => s.dictation);
  const voiceSupported = useShellStore((s) => s.voiceSupported);
  // Another field's recording is drawn at that field (docs/composer.md, "Voice").
  const transcribing = useShellStore((s) => s.transcribing && s.voiceField === null);
  const firstRun = useShellStore((s) => s.firstRun);
  const held = useShellStore(mainInputHeld);
  const typingMark = useTypingMark(!held && !focused);
  const returnToMessageKey = useReturnToMessageKey(focused, held);
  const view = useShellStore((s) => s.view);
  const recording = useShellStore((s) => s.recording);
  const recordingHere = useShellStore(recordingIntoMain);
  // The last turn above the input takes room the stage gives it the way it
  // gives the composer's growth (./promptGeometry `lastTurnRise`): two
  // rounds, or only the newest while a card is up (./LastTurn).
  const cardUp = useCardUp();
  // The quiet studio's message box stands at the foot of the chat (./side).
  const quiet = useQuietStudio();
  const chatFoot = useSide((side) => side.foot);
  const chatShown = useChatShown();
  // The rounds' heights as one value, so the lane reads again only when they change.
  const turns = useCallTurns();
  const onCall = useAnyCallOn();
  const call = useMessageBoxCall();
  const lastTurnHeights = useShellStore((s) =>
    quiet ? "" : shownStrip(s, cardUp, turns).map(stripRoundHeight).join(","),
  );
  // The three facts stand between the last turn and the input, never over a card.
  const facts = useStudioFacts();
  const factsShown = facts.any && !cardUp;
  const heights = [
    ...(lastTurnHeights ? lastTurnHeights.split(",").map(Number) : []),
    ...(factsShown && !quiet ? [FACTS_ROW] : []),
  ];
  const laneRise = lastTurnRise(heights);
  const lane = lastTurnLane(heights);
  // The whole lane, for what sits above the input and must clear it (the gate).
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty("--last-turn-lane", `${lane}px`);
    return () => {
      root.style.removeProperty("--last-turn-lane");
    };
  }, [lane]);

  const focusRequest = useShellStore((s) => s.focusRequest);
  const focusCaret = useShellStore((s) => s.focusCaret);
  const focusYields = useShellStore((s) => s.focusYields);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  // Files given to the main input: bound to it by key, so a result that
  // lands late is still this draft's and never another input's.
  const fileDestination = useMemo(
    () =>
      mainDestination(
        () => inputRef.current,
        () => mainInputHeld(useShellStore.getState()),
      ),
    [],
  );
  const fileIntake = useFileIntake(fileDestination);
  // The window opens with the caret in the main message, in its first drawn
  // frame and in every preset, so the first letters typed at launch are
  // words, never a command (docs/keyboard.md, "Where focus lands"). A card in
  // front, a recording, or a press that already put focus somewhere keeps it.
  useLayoutEffect(() => {
    const s = useShellStore.getState();
    if (s.view !== "home" || s.recording || mainInputHeld(s) || shownEntry(s)) return;
    const active = document.activeElement;
    if (active && active !== document.body) return;
    inputRef.current?.focus({ preventScroll: true });
  }, []);
  useEffect(() => {
    // Each request is consumed exactly once, at the moment it fires: a
    // later view or recording change must not replay a stale focus steal
    // (returning from Settings uses the shared lost-focus fallback).
    if (focusRequest === focusHandled.current) return;
    if (quiet && view === "home" && !(chatShown && chatFoot && inputRef.current)) {
      // A plain way back lands on the studio; any other request opens the chat, and is answered once it stands.
      if (focusYields === focusRequest) focusHandled.current = focusRequest;
      else openSide(CHAT);
      return;
    }
    focusHandled.current = focusRequest;
    if (view === "home" && !recording) {
      // A way back gives way to a control that took focus in this render,
      // such as a control reached by a command from search, and to
      // command search opened again before the way back ran.
      if (
        focusYields === focusRequest &&
        (focusTakenElsewhere() || useShellStore.getState().commandSearchOpen)
      )
        return;
      const input = inputRef.current;
      input?.focus();
      // A transcript, a recalled turn or an inlined paste places the caret
      // after React renders the text; a card closing keeps the selection.
      if (input && focusCaret?.request === focusRequest) {
        input.setSelectionRange(focusCaret.at, focusCaret.at);
      }
    }
  }, [
    focusRequest,
    focusCaret,
    focusYields,
    focusHandled,
    view,
    recording,
    quiet,
    chatShown,
    chatFoot,
  ]);

  // What lands in the message box while the chat is closed opens it: a
  // recording, a call, a dropped file, words another part put there.
  const inBox = inputText.length + attachments.length + pastes.length + attachedFiles.length;
  const wasInBox = useRef(inBox);
  const heardHere = recordingHere || transcribing || onCall;
  useEffect(() => {
    const more = inBox > wasInBox.current;
    wasInBox.current = inBox;
    if (quiet && (more || heardHere) && !useSide.getState().foot) openSide(CHAT);
  }, [quiet, inBox, heardHere]);

  // The input grows upward, never over the Firstmate's frame.
  const [windowHeight, setWindowHeight] = useState(() => window.innerHeight);
  useEffect(() => {
    const measure = () => setWindowHeight(window.innerHeight);
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  // Its growth, and the last turn's room above it, are published as
  // `--prompt-rise` on the document, never through the store, so a new line
  // never re-renders the stage: the Firstmate, the card and the card's
  // height cap read the variable. The growth alone is `--prompt-growth`,
  // which a rail ending above the input follows (design/styles.css).
  const shellRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const shell = shellRef.current;
    if (!shell) return;
    const root = document.documentElement;
    const publish = () => {
      const oneLine = Number.parseFloat(getComputedStyle(shell).minHeight) || 0;
      const growth = Math.max(0, shell.getBoundingClientRect().height - oneLine);
      root.style.setProperty("--prompt-growth", `${growth}px`);
      root.style.setProperty("--prompt-rise", `${growth + laneRise}px`);
    };
    const observer = new ResizeObserver(publish);
    observer.observe(shell);
    return () => {
      observer.disconnect();
      root.style.removeProperty("--prompt-growth");
      root.style.removeProperty("--prompt-rise");
    };
  }, [laneRise]);

  // What the input's foot stands on (./promptFoot): it comes down only as
  // far as the notices under it let it, including a long refusal, so none is
  // cut off, and never over a collapsed panel header it shares columns with
  // (`--prompt-floor`, design/styles.css): with no card up it stands on the
  // header, and while a card is up the header steps aside. A foot the
  // headers lift takes the composer's growth down with it, so its top stays
  // clear of the Firstmate's frame.
  const dockRef = useRef<HTMLDivElement>(null);
  const noticesRef = useRef<HTMLDivElement>(null);
  const footLift = usePromptFoot(dockRef, noticesRef);

  // Esc on a replacing draft only drops the mark and keeps the words;
  // the next Esc does what it always does (docs/composer.md "Recall
  // and a failed send").
  const dropsReplacing = (event: KeyboardEvent) => {
    if (event.key !== "Escape" || event.nativeEvent.isComposing) return;
    if (event.target !== inputRef.current) return;
    if (!useShellStore.getState().dropReplacing()) return;
    event.preventDefault();
    event.stopPropagation();
  };

  const box = (
    <VoiceInput
      mode={recordingHere ? "recording" : "idle"}
      width="100%"
      value={inputText}
      disabled={held}
      onFocusChange={setFocused}
      typingMark={typingMark}
      keybindHint={inputPlaceholder({
        firstRun,
        voiceSupported,
        dictation,
        transcribing,
        returnToMessageKey,
        onCall,
        drawKeys: true,
      })}
      call={call}
      attachments={attachments}
      onAttach={attachImages}
      onPictureTooBig={() => showComposerNotice("picture-too-big")}
      onRemoveAttachment={removeAttachment}
      pastes={pastes}
      onPasteText={attachPastedText}
      onRemovePaste={removePaste}
      attachedFiles={attachedFiles}
      onRemoveAttachedFile={removeAttachedFile}
      onCaretChange={setInputCaret}
      files={fileIntake}
      onRecall={recallLastSent}
      onScrollCard={scrollShownCard}
      replacing={replacing}
      onChange={(e) => setInputText(e.target.value)}
      onAbandon={abandonRecording}
      onAccept={() => acceptRecording()}
      onSubmit={submit}
      inputRef={inputRef}
      shellRef={shellRef}
      maxHeight={
        quiet
          ? Math.min(CHAT_BOX_MAX, windowHeight * 0.4)
          : promptShellMax(windowHeight) - laneRise - footLift
      }
    />
  );

  // Under the board and the cards, which give the side place its room (docs/renderer.md, "The side place").
  const centre = `calc(50% + var(--stage-shift, 0px) + ${cardShift}px)`;
  return (
    <div style={{ position: "absolute", inset: 0, pointerEvents: "none" }}>
      {quiet ? (
        chatFoot && createPortal(<div onKeyDownCapture={dropsReplacing}>{box}</div>, chatFoot)
      ) : (
        <PromptRoom />
      )}
      {!cardUp && <StudioTrays facts={facts} />}
      <div
        ref={dockRef}
        data-prompt-dock=""
        data-quiet={quiet ? "" : undefined}
        data-voice-transcribing={transcribing ? "true" : "false"}
        // One of the window's parts F6 moves between (./regions.ts), which the chat is in the quiet studio.
        data-window-region={quiet ? undefined : "main-message"}
        onKeyDownCapture={dropsReplacing}
        style={{
          position: "absolute",
          // Under the card's column side by side (docs/renderer.md, "Side-by-side views").
          left: centre,
          // Pinned by its bottom: the input grows upward, and the notices
          // below hang in their own container, so neither moves its foot.
          // It is `--space-9` above the floor, less in a short window, and
          // clear of the collapsed panel headers under it.
          bottom: "var(--prompt-floor)",
          transform: "translateX(-50%)",
          width: PROMPT_WIDTH,
          pointerEvents: "auto",
        }}
      >
        <div
          data-last-turn-slot=""
          // The last turn rides just above the input's top edge, in its own
          // slot: a bubble appearing or changing never moves the input.
          style={{
            position: "absolute",
            left: 0,
            right: 0,
            // On the input's foot while the first launch hides the input (./firstRunGate.css).
            bottom: "var(--last-turn-foot, 100%)",
            pointerEvents: "none",
          }}
        >
          {!quiet && <LastTurn />}
          {!quiet && factsShown && <StudioFacts facts={facts} />}
        </div>
        {quiet && factsShown && <StudioFacts facts={facts} />}
        <GoOn />
        {!quiet && box}
      </div>
      <div
        ref={noticesRef}
        data-prompt-notices=""
        style={{
          position: "absolute",
          left: centre,
          top: "calc(100% - var(--prompt-floor))",
          paddingTop: 10,
          transform: "translateX(-50%)",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 10,
          pointerEvents: "auto",
        }}
      >
        <ComposerNotice width={PROMPT_WIDTH} />
        <CallNotice width={PROMPT_WIDTH} leavesFocusTo={() => inputRef.current} />
        <VoiceNotice width={PROMPT_WIDTH} />
        <DiagnosticsNotice width={PROMPT_WIDTH} />
        <WorkSetupNotice width={PROMPT_WIDTH} />
        <ControlOffNotice width={PROMPT_WIDTH} />
      </div>
    </div>
  );
});
