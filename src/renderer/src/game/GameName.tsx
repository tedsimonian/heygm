import { GAME_NAME_MAX } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useEffect, useId, useRef, useState } from "react";
import { Button } from "../design";
import { IconButton } from "../design/core/IconButton";
import { renameGame, useGamePath } from "./gamePathStore";
import { PixelIcon } from "./Mark";
import { fits, TextBox, useTalking } from "./TextBox";

/**
 * Changing a game's name where it stands, on Home and on the Roadmap
 * (docs/game-path.md, "The name"). The pen turns the row around it into a box;
 * Escape or Back leaves the name as it was. `children` draws the row as it
 * is otherwise, with the pen where it belongs.
 */
export function GameName({
  game,
  words = false,
  children,
}: {
  game: { repoId: string; name: string };
  /** The button says what it does in words; without them a pen stands for it. */
  words?: boolean;
  children: (pen: ReactNode) => ReactNode;
}) {
  const [editing, setEditing] = useState<string | null>(null);
  const pen = useRef<HTMLButtonElement>(null);
  const back = useRef(false);
  // The keyboard goes back to the pen it came from.
  useEffect(() => {
    if (editing !== null || !back.current) return;
    back.current = false;
    pen.current?.focus();
  }, [editing]);
  const close = () => {
    back.current = true;
    setEditing(null);
  };
  // Another game stands here now, so a name begun for the one before is not for it.
  if (editing === game.repoId) return <NameForm key={game.repoId} game={game} onClose={close} />;
  const edit = { "data-game-name-change": "", onClick: () => setEditing(game.repoId) };
  return children(
    words ? (
      <Button ref={pen} variant="secondary" size="sm" {...edit}>
        {m.gameNameChange()}
      </Button>
    ) : (
      <IconButton
        ref={pen}
        label={m.gameNameChange()}
        size={40}
        style={{ border: "2px solid var(--control-edge)", color: "var(--fg-1)", flex: "none" }}
        {...edit}
      >
        <PixelIcon name="pen" />
      </IconButton>
    ),
  );
}

function NameForm({
  game: { repoId, name },
  onClose,
}: {
  game: { repoId: string; name: string };
  onClose: () => void;
}) {
  const id = useId();
  const field = useRef<HTMLTextAreaElement>(null);
  const [text, setText] = useState(name);
  const [problem, setProblem] = useState<string | null>(null);
  const talking = useTalking();
  const busy = useGamePath((s) => s.busy);
  const next = text.trim();
  const ready = next !== "" && fits(text, GAME_NAME_MAX) && !talking;
  useEffect(() => {
    field.current?.focus();
    field.current?.select();
  }, []);
  const save = async () => {
    if (!ready) return;
    if (next === name) return onClose();
    const failed = await renameGame(repoId, next);
    if (failed === null) onClose();
    else setProblem(failed);
  };
  return (
    // biome-ignore lint/a11y/noNoninteractiveElementInteractions: Escape leaves from any of its controls
    <form
      className="gm-game-rename"
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented || event.nativeEvent.isComposing)
          return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      <label htmlFor={id} className="gm-game-hidden">
        {m.gameNameLabel()}
      </label>
      <TextBox
        id={id}
        fieldRef={field}
        marker="name"
        single
        max={GAME_NAME_MAX}
        hint={m.gameNameHint()}
        value={text}
        onChange={(to) => {
          setProblem(null);
          setText(to);
        }}
        onEnter={() => void save()}
      />
      <Button
        type="submit"
        variant="secondary"
        pending={busy}
        disabled={!ready && !busy}
        data-game-rename=""
      >
        {m.gameNameSave()}
      </Button>
      <Button variant="secondary" disabled={busy} data-game-rename-back="" onClick={onClose}>
        {m.gameBack()}
      </Button>
      {problem && (
        <p role="alert" className="gm-game-error">
          {problem}
        </p>
      )}
    </form>
  );
}
