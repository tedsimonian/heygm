import * as m from "@shared/i18n/messages.generated";
import { limitBand } from "@shared/limitBand";
import { type RefObject, useRef, useState } from "react";
import "./gamePath.css";
import { useDictationField } from "../app/dictationField";
import { useShellStore } from "../app/store";
import { VoiceNotice } from "../app/VoiceNotice";
import { useAnyCallOn } from "../call/callController";
import { IconButton } from "../design";
import { ComposerCount } from "../design/core/ComposerField";
import { AddFilesButton, type FileIntake, useFileDrop } from "../design/core/FileControls";
import { DictationMark } from "../design/voice/VoiceInput";
import { isView } from "../devices/viewWords";
import { type AddedFile, readFiles, useFilePicker } from "./addedFiles";

/** Whether someone is talking, or their words are still coming: nothing moves on until they land. */
export const useTalking = () => useShellStore((s) => s.recording || s.transcribing);

/** Words past a box's limit are kept and said to be too long, never cut. */
export const fits = (text: string, max: number) => text.trim().length <= max;

const SEND = (
  <svg width="16" height="16" viewBox="0 0 20 20" fill="currentColor" aria-hidden="true">
    <path d="M9 2h2v2h2v2h2v2h2v2h-4V8h-2v10H9V8H7v2H3V8h2V6h2V4h2z" />
  </svg>
);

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
 * unless `rows` says more; there Enter goes on, as it does in any one-line field,
 * and Shift+Enter starts a new line unless the box is `single`.
 */
export function TextBox({
  id,
  value,
  max,
  onChange,
  hint,
  rows = 1,
  single = false,
  onEnter,
  onAttach,
  onSend,
  autoFocus = false,
  marker,
  describedBy,
  fieldRef,
}: {
  id: string;
  value: string;
  max: number;
  onChange: (text: string) => void;
  hint?: string;
  rows?: number;
  /** A name or an address, which has no second line. */
  single?: boolean;
  /** What Enter does in a one-line box; the box's form is sent without it. */
  onEnter?: () => void;
  /** Takes the chosen, dropped or pasted files; a box without it takes none. */
  onAttach?: (files: AddedFile[]) => void;
  /** Sends the box's words, from its own button and from Enter. Shift+Enter starts a new line. */
  onSend?: () => void;
  autoFocus?: boolean;
  /** The box's own `data-game-text`, for a journey to find it. */
  marker: string;
  describedBy?: string;
  /** The box's field, for a page that puts words or the keyboard in it. */
  fieldRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const own = useRef<HTMLTextAreaElement>(null);
  const field = fieldRef ?? own;
  const dictation = useDictationField(field, () => value, onChange);
  const canTalk = useShellStore((s) => s.dictation?.enabled === true && s.voiceSupported === true);
  const onCall = useAnyCallOn();
  // A file's path is on this computer, so a window onto another one offers none.
  const remote = useShellStore((s) => isView(s.thisMac));
  const length = value.trim().length;
  const goesOn = rows === 1 && !onSend;
  const [problem, setProblem] = useState<string | null>(null);
  const take = (files: File[]) => {
    setProblem(null);
    void readFiles(files).then(({ added, problem }) => {
      setProblem(problem);
      if (added.length) onAttach?.(added);
    });
  };
  const picker = useFilePicker(take);
  const intake: FileIntake | undefined =
    onAttach && !remote
      ? {
          onFiles: take,
          onPick: picker.open,
          pending: [],
          onCancel: () => {},
          status: "",
          enabled: true,
        }
      : undefined;
  const drop = useFileDrop(intake);
  const attach = intake && <AddFilesButton intake={intake} size={40} label={m.gameAttach()} />;
  // A big box gives its words the whole width, with the buttons in a row under them.
  const big = rows >= 3;
  return (
    <div
      className="gm-game-box"
      data-game-box={marker}
      data-drop={drop.over ? "over" : undefined}
      {...drop.handlers}
    >
      <div className="gm-game-box-row" data-big={big || undefined}>
        {intake && picker.input}
        {!big && attach}
        <textarea
          ref={field}
          id={id}
          className="gm-game-text"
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
            onChange(single ? event.target.value.replace(/\s*\n\s*/g, " ") : event.target.value)
          }
          onPaste={(event) => {
            const { files } = event.clipboardData;
            // Copied words can bring a picture of themselves along; the words are what was meant.
            if (!intake || !files.length || event.clipboardData.getData("text/plain")) return;
            event.preventDefault();
            take([...files]);
          }}
          onKeyDown={(event) => {
            if (dictation.keyDown(event)) return;
            if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
            if ((event.shiftKey && !single) || (!goesOn && !onSend)) return;
            event.preventDefault();
            if (dictation.recording || dictation.transcribing) return;
            if (onSend) onSend();
            else if (onEnter) onEnter();
            else event.currentTarget.form?.requestSubmit();
          }}
        />
        {big && attach}
        {canTalk && !onCall && !dictation.recording && (
          <IconButton
            label={m.gameSpeak()}
            size={40}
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
        {onSend && (
          <IconButton label={m.gameSend()} size={40} data-game-send="" onClick={onSend}>
            {SEND}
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
      <p className="gm-game-error" role="status">
        {length > max && m.gameTooLong()}
      </p>
      {problem && (
        <p className="gm-game-error" role="alert" data-game-file-problem="">
          {problem}
        </p>
      )}
      {limitBand(length, max) !== "none" && (
        <p className="gm-game-small" data-game-limit={limitBand(length, max)}>
          <ComposerCount length={length} max={max} />
        </p>
      )}
    </div>
  );
}
