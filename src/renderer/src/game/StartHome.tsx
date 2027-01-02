import { engineNameOf, isEngineId } from "@shared/engines";
import { GAME_PITCH_MAX } from "@shared/game/answers";
import { type FoundGame, GAME_NAME_MAX, type PathStepId } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, type RefObject, useEffect, useId, useRef, useState } from "react";
import { mainInputHeld } from "../app/composer";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { useFileDrop } from "../design/core/FileControls";
import { isView } from "../devices/viewWords";
import { FileChips, readFiles, withFiles } from "./addedFiles";
import { CostNote } from "./CostNote";
import { GmPicture } from "./GmPicture";
import {
  fetchExisting,
  findExisting,
  justTalk,
  openExisting,
  openGame,
  startFromIdea,
  suggestName,
  useGamePath,
  writeNewGame,
} from "./gamePathStore";
import { IDEAS, STEP_WORDS } from "./gameWords";
import { withIdea } from "./IdeaBox";
import { RememberedChoices } from "./PastChoices";
import { IDEA_PICTURES, Scene } from "./scenes";
import { fits, TextBox, useTalking } from "./TextBox";
import "./gamePath.css";

type Sheet =
  | { kind: "ideas"; from: number }
  | { kind: "sure" }
  | { kind: "existing" }
  | { kind: "web" }
  | { kind: "found"; path: string; found: FoundGame; repoId?: string };

/**
 * Where every game starts (docs/game-path.md, "The start"): one box for the
 * idea, with files, and one yellow button. It stands on Home until there is a
 * game, and on the path's own view when the person wants one more.
 * `focusHandled` is the shell's last answered request to focus the message
 * box, whose place this box takes.
 */
export function StartHome({ focusHandled }: { focusHandled?: RefObject<number> }) {
  const { idea, files, name, suggested } = useGamePath((s) => s.newGame);
  const games = useGamePath((s) => s.games);
  const busy = useGamePath((s) => s.busy);
  const error = useGamePath((s) => s.error);
  const view = useShellStore((s) => isView(s.thisMac));
  const talking = useTalking();
  const held = useShellStore(mainInputHeld);
  const [sheet, setSheet] = useState<Sheet | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const box = () => document.getElementById(id);

  // The view may still be sliding in when the box mounts, and cannot take focus until it stands.
  useEffect(() => {
    const frame = requestAnimationFrame(() => {
      if (!root.current?.contains(document.activeElement)) document.getElementById(id)?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [id]);

  const focusRequest = useShellStore((s) => s.focusRequest);
  useEffect(() => {
    if (!focusHandled || focusRequest === focusHandled.current) return;
    focusHandled.current = focusRequest;
    if (!useShellStore.getState().recording) document.getElementById(id)?.focus();
  }, [focusRequest, focusHandled, id]);

  const attach = (more: typeof files) =>
    // The files added by now, since the chooser may have been open for a while.
    writeNewGame({ files: withFiles(useGamePath.getState().newGame.files, more) });
  const drop = useFileDrop(
    view
      ? undefined
      : {
          onFiles: (dropped) =>
            void readFiles(dropped).then(({ added, problem }) => {
              setSay(problem);
              attach(added);
            }),
          onPick: () => {},
          pending: [],
          onCancel: () => {},
          status: "",
          enabled: sheet === null,
        },
  );

  const ready = fits(idea.text, GAME_PITCH_MAX) && !talking && !busy;
  /** Goes on with the idea, or says how to give one. */
  const withWords = (go: () => void) => {
    if (!ready) return;
    if (!idea.text.trim() && files.length === 0) {
      setSay(m.gameStartEmpty());
      box()?.focus();
      return;
    }
    setSay(null);
    go();
  };
  const nameFits = fits(name, GAME_NAME_MAX) && !talking;
  const nameBox = `${id}-name`;
  const ask = () => {
    setSheet({ kind: "sure" });
    void suggestName();
  };
  /** Starts under the name in the box, or asks for one; with no AI it leads to the page that connects one. */
  const startNow = () => {
    if (!nameFits) return;
    if (name.trim() || held) return void startFromIdea();
    setSay(m.gameNameNeeded());
    document.getElementById(nameBox)?.focus();
  };
  const close = () => {
    if (sheet?.kind === "sure") setSay(null);
    setSheet(null);
    requestAnimationFrame(() => box()?.focus());
  };
  const chips = (
    <FileChips
      files={files}
      onRemove={(gone) => {
        writeNewGame({ files: files.filter((one) => one.id !== gone) });
        box()?.focus();
      }}
    />
  );
  const problem = error && (
    <p role="alert" className="gm-game-error" data-game-error="">
      {error}
    </p>
  );

  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape leaves from any of its controls
    <div
      ref={root}
      className="gm-game gm-start"
      // The box has the focus, and the shell leaves a field its Escape; the words are kept here.
      onKeyDown={(event) => {
        if (focusHandled || event.key !== "Escape" || event.defaultPrevented) return;
        if (event.nativeEvent.isComposing) return;
        event.preventDefault();
        useShellStore.getState().setView("home");
      }}
      data-game-start-screen={sheet?.kind ?? "home"}
      data-drop={drop.over ? "over" : undefined}
      {...drop.handlers}
    >
      <div className="gm-game-scroll">
        {sheet === null ? (
          <div className="gm-start-hello">
            <GmPicture face="hello" />
            <h1 className="gm-start-title">{m.gameNewTitle()}</h1>
            <p className="gm-game-why">{m.gameStartWhy()}</p>
            <div className="gm-start-talk">
              {chips}
              <label htmlFor={id} className="gm-game-hidden">
                {m.gamePitchTitle()}
              </label>
              <TextBox
                id={id}
                marker="pitch"
                max={GAME_PITCH_MAX}
                hint={m.gameStartHint()}
                value={idea.text}
                autoFocus
                onChange={(text) => {
                  setSay(null);
                  writeNewGame({ idea: { text } });
                }}
                onAttach={attach}
                onSend={() => withWords(ask)}
              />
              {files.length > 0 && <p className="gm-game-small">{m.gameAttachWhy()}</p>}
              <p className="gm-game-small" role="status" data-game-say="">
                {say}
              </p>
              {problem}
            </div>
            <div className="gm-start-two">
              <Button
                size="lg"
                pending={busy}
                disabled={!fits(idea.text, GAME_PITCH_MAX) || talking}
                data-game-way="idea"
                onClick={() => withWords(ask)}
              >
                {m.gameWayIdea()}
              </Button>
              <Button
                variant="secondary"
                size="lg"
                disabled={busy}
                data-game-way="existing"
                onClick={() => setSheet({ kind: "existing" })}
              >
                {m.gameWayExisting()}
              </Button>
            </div>
            <Button
              variant="ghost"
              data-game-ideas=""
              onClick={() => setSheet({ kind: "ideas", from: 0 })}
            >
              {m.gameWayHelp()}
            </Button>
            {games && games.length > 0 && <YourGames />}
          </div>
        ) : (
          <SheetFrame key={sheet.kind} onClose={close}>
            {sheet.kind === "ideas" && (
              <Ideas
                from={sheet.from}
                onMore={(from) => setSheet({ kind: "ideas", from })}
                onPick={(one) => {
                  writeNewGame({ idea: withIdea(idea.text, one) });
                  setSay(m.gameIdeaChange());
                  close();
                }}
                onBack={close}
              />
            )}
            {sheet.kind === "sure" && (
              <>
                <GmPicture face="listen" small />
                <h1 className="gm-game-title">{m.gameSureTitle()}</h1>
                {idea.text.trim() && (
                  <blockquote className="gm-start-quote">{idea.text}</blockquote>
                )}
                {chips}
                <div className="gm-game-namer">
                  <div className="gm-game-row">
                    <label htmlFor={nameBox}>{m.gameNameLabel()}</label>
                    <span id={`${nameBox}-say`} className="gm-game-small" role="status">
                      {say ?? (name && name === suggested?.name ? m.gameNameSuggested() : null)}
                    </span>
                  </div>
                  <TextBox
                    id={nameBox}
                    describedBy={`${nameBox}-say`}
                    marker="name"
                    single
                    max={GAME_NAME_MAX}
                    hint={suggested?.name === null ? m.gameNameThinking() : m.gameNameHint()}
                    value={name}
                    onChange={(next) => {
                      setSay(null);
                      writeNewGame({ name: next });
                    }}
                    onEnter={startNow}
                  />
                </div>
                <CostNote work="first" />
                {problem}
                <div className="gm-game-foot">
                  <Button
                    size="lg"
                    pending={busy}
                    disabled={!nameFits && !busy}
                    data-game-sure="yes"
                    onClick={startNow}
                  >
                    {m.gameSureYes()}
                  </Button>
                  <Button
                    variant="secondary"
                    size="lg"
                    disabled={busy}
                    data-game-sure="talk"
                    onClick={() => void justTalk()}
                  >
                    {m.gameSureTalk()}
                  </Button>
                  <Button variant="secondary" size="lg" disabled={busy} onClick={close}>
                    {m.gameBack()}
                  </Button>
                </div>
              </>
            )}
            {sheet.kind === "existing" && (
              <>
                <h1 className="gm-game-title">{m.gameWhereTitle()}</h1>
                <p className="gm-game-why">{view ? m.gameWhereElsewhere() : m.gameWhereWhy()}</p>
                {problem}
                <div className="gm-game-foot">
                  {!view && (
                    <Button
                      size="lg"
                      pending={busy}
                      data-game-pick-folder=""
                      onClick={() =>
                        void findExisting().then(
                          (one) => one && setSheet({ kind: "found", ...one }),
                        )
                      }
                    >
                      {m.gameWherePick()}
                    </Button>
                  )}
                  <Button
                    variant="secondary"
                    size="lg"
                    data-game-clone=""
                    disabled={busy}
                    onClick={() => {
                      useGamePath.setState({ error: null });
                      setSheet({ kind: "web" });
                    }}
                  >
                    {m.gameWhereWeb()}
                  </Button>
                  <Button variant="secondary" size="lg" onClick={close}>
                    {m.gameBack()}
                  </Button>
                </div>
              </>
            )}
            {sheet.kind === "web" && (
              <OnTheWeb
                problem={problem}
                onFound={(one) => setSheet({ kind: "found", ...one })}
                onBack={() => {
                  useGamePath.setState({ error: null });
                  setSheet({ kind: "existing" });
                }}
              />
            )}
            {sheet.kind === "found" && (
              <Found {...sheet} problem={problem} onOther={() => setSheet({ kind: "existing" })} />
            )}
          </SheetFrame>
        )}
      </div>
    </div>
  );
}

/** A question over the start: focus goes to its first choice, stays in it, and Escape closes it. */
function SheetFrame({ onClose, children }: { onClose: () => void; children: ReactNode }) {
  const root = useRef<HTMLElement>(null);
  const busy = useGamePath((state) => state.busy);
  // A button that is off while the app works lets go of the keyboard, so it is given back after.
  useEffect(() => {
    if (busy || root.current?.contains(document.activeElement)) return;
    const first = (what: string) => root.current?.querySelector<HTMLElement>(what);
    // The words to correct or the choice already made comes before any button; a name can be left out.
    (
      first('.gm-game-box:not([data-game-box="name"]) .gm-game-text, input:checked') ??
      first(".gm-game-foot button:enabled, .gm-game-option")
    )?.focus();
  }, [busy]);
  return (
    // biome-ignore lint/a11y/noStaticElementInteractions: Escape goes back from any of its controls
    <section
      ref={root}
      className="gm-game-panel gm-start-sheet"
      onKeyDown={(event) => {
        if (event.key !== "Escape" || event.defaultPrevented) return;
        event.preventDefault();
        event.stopPropagation();
        onClose();
      }}
    >
      {children}
    </section>
  );
}

function Ideas({
  from,
  onMore,
  onPick,
  onBack,
}: {
  from: number;
  onMore: (from: number) => void;
  onPick: (idea: (typeof IDEAS)[number]) => void;
  onBack: () => void;
}) {
  return (
    <>
      <h1 className="gm-game-title">{m.gameIdeasTitle()}</h1>
      <div className="gm-game-options" data-columns="3">
        {[0, 1, 2].map((n) => {
          const at = (from + n) % IDEAS.length;
          const one = IDEAS[at];
          return (
            one && (
              <button
                key={at}
                type="button"
                className="gm-game-option"
                data-picture=""
                data-game-idea={one.genre}
                onClick={() => onPick(one)}
              >
                <Scene blocks={IDEA_PICTURES[at] ?? []} />
                <span className="gm-game-option-words">{one.words()}</span>
              </button>
            )
          );
        })}
      </div>
      <div className="gm-game-foot">
        <Button variant="secondary" size="lg" onClick={onBack}>
          {m.gameBack()}
        </Button>
        <span className="gm-game-grow" />
        <Button
          variant="secondary"
          size="lg"
          data-game-ideas-more=""
          onClick={() => onMore((from + 3) % IDEAS.length)}
        >
          {m.gameIdeasMore()}
        </Button>
      </div>
    </>
  );
}

/** How far a game that exists already is, and the step that puts the person at. */
const HOW_FAR: readonly { at: PathStepId; title: () => string; sub: () => string }[] = [
  { at: "prototype", title: m.gameFarBegun, sub: m.gameFarBegunSub },
  { at: "build", title: m.gameFarPlays, sub: m.gameFarPlaysSub },
  { at: "polish", title: m.gameFarNearly, sub: m.gameFarNearlySub },
];

/** The longest address the box takes; a browser's own bar holds about as much. */
const WEB_ADDRESS_MAX = 2000;
// i18n-exempt: an address looks the same in every language
const WEB_ADDRESS_LIKE = "https://github.com/you/your-game";

/** Asks where a game on the web is, and copies it here (docs/game-path.md, "The start"). */
function OnTheWeb({
  problem,
  onFound,
  onBack,
}: {
  problem: ReactNode;
  onFound: (found: NonNullable<Awaited<ReturnType<typeof fetchExisting>>>) => void;
  onBack: () => void;
}) {
  const busy = useGamePath((s) => s.busy);
  const talking = useTalking();
  const [address, setAddress] = useState("");
  const id = useId();
  const ready = address.trim() !== "" && fits(address, WEB_ADDRESS_MAX) && !talking && !busy;
  const get = () => {
    if (ready) void fetchExisting(address).then((one) => one && onFound(one));
  };
  return (
    <>
      <h1 className="gm-game-title">
        <label htmlFor={id}>{m.gameWebTitle()}</label>
      </h1>
      <p className="gm-game-why">{m.gameWebWhy()}</p>
      <TextBox
        id={id}
        marker="web"
        single
        autoFocus
        value={address}
        max={WEB_ADDRESS_MAX}
        hint={WEB_ADDRESS_LIKE}
        onChange={setAddress}
        onEnter={get}
      />
      {problem}
      <div className="gm-game-foot">
        <Button
          size="lg"
          pending={busy}
          disabled={!ready && !busy}
          data-game-web-get=""
          onClick={get}
        >
          {m.gameWebGet()}
        </Button>
        <Button variant="secondary" size="lg" disabled={busy} onClick={onBack}>
          {m.gameBack()}
        </Button>
      </div>
    </>
  );
}

function Found({
  path,
  found,
  repoId,
  problem,
  onOther,
}: {
  path: string;
  found: FoundGame;
  repoId?: string;
  problem: ReactNode;
  onOther: () => void;
}) {
  const busy = useGamePath((s) => s.busy);
  const [at, setAt] = useState<PathStepId>("build");
  const engine = found.engine && isEngineId(found.engine) ? engineNameOf(found.engine) : null;
  return (
    <>
      <GmPicture face="yes" small />
      <h1 className="gm-game-title">{m.gameFoundTitle({ name: found.name })}</h1>
      <p className="gm-game-why" data-game-found={found.engine ?? "none"}>
        {engine ? m.gameFoundEngine({ engine }) : m.gameFoundNoEngine()}
      </p>
      <fieldset className="gm-game-options" data-columns="3">
        <legend className="gm-game-subtitle">{m.gameFarTitle()}</legend>
        {HOW_FAR.map(({ at: step, title, sub }) => (
          <label key={step} className="gm-game-option">
            <input
              type="radio"
              name="how-far"
              checked={at === step}
              data-game-answer={step}
              onChange={() => setAt(step)}
            />
            <span>{title()}</span>
            <span className="gm-game-small">{sub()}</span>
          </label>
        ))}
      </fieldset>
      <p className="gm-game-small">{m.gameFoundAdds()}</p>
      {problem}
      <div className="gm-game-foot">
        <Button
          size="lg"
          pending={busy}
          data-game-open-existing=""
          onClick={() => void openExisting({ path, found, ...(repoId ? { repoId } : {}) }, at)}
        >
          {m.gameFoundOpen()}
        </Button>
        <Button variant="secondary" size="lg" disabled={busy} onClick={onOther}>
          {m.gameFoundOther()}
        </Button>
      </div>
    </>
  );
}

/** The games there are already, under the start of a new one. */
function YourGames() {
  const games = useGamePath((s) => s.games) ?? [];
  const busy = useGamePath((s) => s.busy);
  return (
    <section className="gm-start-games">
      <h2 className="gm-game-subtitle">{m.gameKeepGoing()}</h2>
      <div className="gm-game-options" data-columns="2">
        {games.map((game) => (
          <button
            key={game.repoId}
            type="button"
            className="gm-game-option"
            data-game-open={game.repoId}
            disabled={busy || game.problem !== null}
            onClick={() => void openGame(game.repoId)}
          >
            <span>{game.name}</span>
            <span className="gm-game-small">
              {game.problem === "newer"
                ? m.gameProblemNewer()
                : game.problem === "unreadable"
                  ? m.gameProblemUnreadable()
                  : game.step && STEP_WORDS[game.step]()}
            </span>
          </button>
        ))}
      </div>
      <details className="gm-game-more">
        <summary>{m.gameMemoryTitle()}</summary>
        <RememberedChoices />
      </details>
    </section>
  );
}
