import * as m from "@shared/i18n/messages.generated";
import { limitBand } from "@shared/limitBand";
import { useRef } from "react";
import { useDictationField } from "../app/dictationField";
import { useShellStore } from "../app/store";
import { VoiceNotice } from "../app/VoiceNotice";
import { useAnyCallOn } from "../call/callController";
import { IconButton } from "../design";
import { ComposerCount, ComposerCountAnnouncer } from "../design/core/ComposerField";
import { AddFilesButton, type FileIntake, useFileDrop } from "../design/core/FileControls";
import { DictationMark } from "../design/voice/VoiceInput";
import { isView } from "../devices/viewWords";

/** Whether someone is talking, or their words are still coming: nothing moves on until they land. */
export const useTalking = () => useShellStore((s) => s.recording || s.transcribing);

/** Asks for a file on this computer, and gives its path to the box. */
export const pickFile = (onAttach: (paths: string[]) => void) =>
  void window.heygm.app
    .chooseFile()
    .then((path) => path && onAttach([path]))
    .catch(() => {});

/** Words past a box's limit are kept and said to be too long, never cut. */
export const fits = (text: string, max: number) => text.trim().length <= max;

const MIC = (
  <svg
    width="16"
    height="16"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={1.5}
    strokeLinecap="round"
    strokeLinejoin="round"
    aria-hidden="true"
  >
    <path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3ZM19 10v2a7 7 0 0 1-14 0v-2M12 19v3" />
  </svg>
);

/**
 * Every text box of the game path (docs/game-path.md, "Writing and talking"):
 * type, talk, or attach a file, with nothing ever cut off. One line high
 * unless `rows` says more; there Enter goes on, as it does in any one-line field.
 */
export function TextBox({
  id,
  value,
  max,
  onChange,
  hint,
  rows = 1,
  onEnter,
  onAttach,
  plus = true,
  autoFocus = false,
  marker,
  describedBy,
}: {
  id: string;
  value: string;
  max: number;
  onChange: (text: string) => void;
  hint?: string;
  rows?: number;
  /** What Enter does in a one-line box; the box's form is sent without it. */
  onEnter?: () => void;
  /** Takes the paths of chosen or dropped files; a box without it takes none. */
  onAttach?: (paths: string[]) => void;
  /** The plus button; false where a button with words does the same beside the box. */
  plus?: boolean;
  autoFocus?: boolean;
  /** The box's own `data-game-text`, for a journey to find it. */
  marker: string;
  describedBy?: string;
}) {
  const field = useRef<HTMLTextAreaElement>(null);
  const dictation = useDictationField(field, () => value, onChange);
  const canTalk = useShellStore((s) => s.dictation?.enabled === true && s.voiceSupported === true);
  const onCall = useAnyCallOn();
  // A file's path is on this computer, so a window onto another one offers none.
  const remote = useShellStore((s) => isView(s.thisMac));
  const length = value.trim().length;
  const oneLine = rows === 1;
  const intake: FileIntake | undefined =
    onAttach && !remote
      ? {
          onFiles: (files) =>
            void Promise.all(files.map((file) => window.heygm.files.dropped(file)))
              .then((found) =>
                onAttach(found.flatMap((one) => (one.kind === "regular" ? [one.path] : []))),
              )
              .catch(() => {}),
          onPick: () => pickFile(onAttach),
          pending: [],
          onCancel: () => {},
          status: "",
          enabled: true,
        }
      : undefined;
  const drop = useFileDrop(intake);
  return (
    <div
      className="fm-game-box"
      data-game-box={marker}
      data-drop={drop.over ? "over" : undefined}
      {...drop.handlers}
    >
      <div className="fm-game-box-row">
        <textarea
          ref={field}
          id={id}
          className="fm-game-text"
          data-game-text={marker}
          rows={rows}
          value={value}
          placeholder={hint}
          readOnly={dictation.recording}
          aria-invalid={length > max || undefined}
          aria-describedby={describedBy}
          // biome-ignore lint/a11y/noAutofocus: a box opens on the person's own press.
          autoFocus={autoFocus}
          onChange={(event) =>
            onChange(oneLine ? event.target.value.replace(/\s*\n\s*/g, " ") : event.target.value)
          }
          onKeyDown={(event) => {
            if (dictation.keyDown(event)) return;
            if (!oneLine || event.key !== "Enter" || event.nativeEvent.isComposing) return;
            event.preventDefault();
            if (dictation.recording || dictation.transcribing) return;
            if (onEnter) onEnter();
            else event.currentTarget.form?.requestSubmit();
          }}
        />
        {intake && plus && <AddFilesButton intake={intake} />}
        {canTalk && !onCall && !dictation.recording && (
          <IconButton
            label={m.gameSpeak()}
            data-game-speak=""
            onClick={() => {
              // The words go to the box that has the focus.
              field.current?.focus();
              useShellStore.getState().startRecording();
            }}
          >
            {MIC}
          </IconButton>
        )}
      </div>
      <DictationMark
        recording={dictation.recording}
        transcribing={dictation.transcribing}
        onAbandon={() => {
          useShellStore.getState().abandonRecording();
          field.current?.focus();
        }}
        onAccept={() => useShellStore.getState().acceptRecording()}
      />
      <VoiceNotice width="100%" field={dictation.field} />
      {limitBand(length, max) !== "none" && (
        <p className="fm-game-small" data-game-limit={limitBand(length, max)}>
          {length > max && <span className="fm-game-error">{m.gameTooLong()} </span>}
          <ComposerCount length={length} max={max} />
        </p>
      )}
      <ComposerCountAnnouncer length={length} max={max} />
    </div>
  );
}
