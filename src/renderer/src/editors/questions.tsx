import { type Clash, clashesOf } from "@shared/editors/changes";
import { type Json, textOf } from "@shared/editors/data";
import type { Editor, EditorData } from "@shared/editors/editor";
import * as m from "@shared/i18n/messages.generated";
import { useId, useState } from "react";
import { useShellStore } from "../app/store";
import { keepTyped, useTyped } from "../app/typedWords";
import { Button } from "../design";
import { QuestionSheet } from "../design/core/QuestionSheet";
import { fits, TextBox, useTalking } from "../game/TextBox";

const ASK_MAX = 4_000;

/** Sends words to the GM from where the person is. False when they did not leave. */
export async function tellGm(words: string): Promise<boolean> {
  try {
    await window.heygm.conversation.send(words);
    useShellStore.getState().markFirstTurn();
    return true;
  } catch {
    return false;
  }
}

/** What the GM should make or change, typed or spoken, without leaving the editor. */
export function AskGm({
  about,
  title,
  hint,
  worded,
  onSent,
  onBack,
}: {
  /** What the words are about, whose box keeps them until they are sent. */
  about: string;
  title: string;
  hint: string;
  /** The person's words as the GM gets them, with what they are about. */
  worded: (words: string) => string;
  onSent: () => void;
  onBack: () => void;
}) {
  const box = `editor-ask:${about}`;
  const [words, setWords] = useTyped(box);
  const [state, setState] = useState<"writing" | "sending" | "failed">("writing");
  const talking = useTalking();
  const field = useId();
  const ready = words.trim() !== "" && fits(words, ASK_MAX) && !talking && state !== "sending";
  const send = async () => {
    if (!ready) return;
    setState("sending");
    if (!(await tellGm(worded(words.trim())))) return setState("failed");
    keepTyped(box, "");
    onSent();
  };
  return (
    <QuestionSheet title={title} onBack={onBack}>
      <form
        data-editors-ask=""
        onSubmit={(event) => {
          event.preventDefault();
          void send();
        }}
      >
        <label htmlFor={field}>{m.editorAskLabel()}</label>
        <TextBox
          id={field}
          marker="editor-ask"
          autoFocus
          rows={3}
          value={words}
          max={ASK_MAX}
          hint={hint}
          onChange={setWords}
          // The GM reads a file where it is, by its path.
          onAttach={(paths) => setWords((now) => [now.trim(), ...paths].filter(Boolean).join("\n"))}
        />
        {state === "failed" && <p role="alert">{m.editorAskFailed()}</p>}
        <div data-editors-choice="">
          <Button type="submit" disabled={!ready}>
            {m.editorAskSend()}
          </Button>
          <Button variant="ghost" onClick={onBack}>
            {m.editorBack()}
          </Button>
        </div>
      </form>
    </QuestionSheet>
  );
}

const CLASHES_SHOWN = 4;
const LETTERS = 60;

function said(value: Json | undefined): string {
  if (value === undefined) return m.editorClashNothing();
  if (typeof value === "boolean") return value ? m.editorYes() : m.editorNo();
  return textOf(value);
}

/** A value's first letters; resting on it shows the rest (design/core/cutWords.ts). */
function Said({ value }: { value: Json | undefined }) {
  const text = said(value);
  return text.length > LETTERS ? (
    <b data-whole-words={text}>{`${text.slice(0, LETTERS)}…`}</b>
  ) : (
    <b>{text}</b>
  );
}

/** Whether a value can be shown side by side; a whole list or record is only named. */
const plain = ({ mine, theirs }: Clash) =>
  [mine, theirs].every((one) => typeof one !== "object" || one === null);

/** Asks whose change stays, after a helper changed the same thing in the game. */
export function WhoseChange({
  editor,
  clash,
  onMine,
  onTheirs,
  onBack,
}: {
  editor: Editor | null;
  clash: { saved: EditorData; data: EditorData; newer: EditorData };
  onMine: () => void;
  onTheirs: () => void;
  onBack: () => void;
}) {
  const all = editor ? clashesOf(editor, clash.saved, clash.data, clash.newer) : [];
  const shown = all.filter(plain).slice(0, CLASHES_SHOWN);
  return (
    <QuestionSheet title={m.editorMovedTitle()} onBack={onBack}>
      <p style={{ margin: 0 }}>{m.editorMoved()}</p>
      {shown.map((one) => (
        <div key={`${one.name} ${one.label}`} data-editors-clash="">
          <span>{[one.name, one.label].filter(Boolean).join(", ")}</span>
          <div>
            <span>{m.editorClashMine()}</span>
            <Said value={one.mine} />
          </div>
          <div>
            <span>{m.editorClashTheirs()}</span>
            <Said value={one.theirs} />
          </div>
        </div>
      ))}
      {all.length > shown.length && shown.length > 0 && <p>{m.editorClashMore()}</p>}
      <div data-editors-choice="">
        <Button data-first="" onClick={onMine}>
          {m.editorMovedMine()}
        </Button>
        <Button variant="secondary" onClick={onTheirs}>
          {m.editorMovedTheirs()}
        </Button>
        <Button variant="ghost" onClick={onBack}>
          {m.editorBack()}
        </Button>
      </div>
    </QuestionSheet>
  );
}
