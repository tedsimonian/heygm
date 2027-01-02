import {
  ARTISTS,
  COMFORTS,
  CROWDS,
  DEVICES,
  FEATURES,
  FEELINGS,
  GAME_LANGUAGES,
  GAME_PITCH_MAX,
  GENRES,
  HOURS,
  isPickedAgain,
  LANGUAGES_KNOWN,
  MORE_GAME_LANGUAGES,
  PALETTES,
  type PathAnswers,
  PLATFORMS,
  PLAYED,
  PURPOSES,
  READY,
  SAFE,
  SIZES,
  SKILL_LEVELS,
  SKILLS,
  STORES,
  WORK_WAYS,
} from "@shared/game/answers";
import { isBeginner } from "@shared/game/engineRules";
import { freshWords, isFreshQuestion, isOwnAnswer, takesPlace } from "@shared/game/ownAnswers";
import { pastChoice } from "@shared/game/pastChoices";
import { type GameView, looksFor, type QuestionId, stylesFor, tellsStory } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import type React from "react";
import { useId, useState } from "react";
import { useShellStore } from "../app/store";
import { keepTyped, typedIn, useTyped } from "../app/typedWords";
import { Button } from "../design";
import { isView } from "../devices/viewWords";
import { openStory } from "../story/openStory";
import type { AddedFile } from "./addedFiles";
import { CostNote } from "./CostNote";
import { EngineQuestion } from "./EngineQuestion";
import { EngineReady } from "./EngineReady";
import type { HeadingRef } from "./GamePath";
import {
  addPicture,
  askFresh,
  askGm,
  attachFiles,
  buildFirstVersion,
  changeGame,
  freshKey,
  showArt,
  step as stepBy,
  useGamePath,
} from "./gamePathStore";
import {
  ARTIST_WORDS,
  ASKS,
  COMFORT_WORDS,
  CROWD_WORDS,
  DEVICE_WORDS,
  FEATURE_WORDS,
  FEELING_WORDS,
  GENRE_WORDS,
  HOURS_WORDS,
  LEVEL_WORDS,
  LOOK_WORDS,
  languageWord,
  ownLanguageName,
  PALETTE_WORDS,
  PLATFORM_WORDS,
  PLAYED_WORDS,
  PURPOSE_WORDS,
  QUESTION_WORDS,
  READY_WORDS,
  SAFE_WORDS,
  SIZE_WORDS,
  SKILL_WORDS,
  STYLE_WORDS,
  storeWord,
  WORK_WORDS,
} from "./gameWords";
import { IdeaBox } from "./IdeaBox";
import { OwnAnswer } from "./OwnAnswer";
import { PastChoiceLine } from "./PastChoices";
import { SmallChange } from "./SmallChange";
import { PaletteSwatch, StyleSwatch } from "./StyleSwatch";
import { fits, TextBox, useTalking } from "./TextBox";

export type QuestionProps = {
  question: QuestionId;
  game: GameView;
  heading: HeadingRef;
};

/** What a screen has ready to save when the person moves on; null while there is no answer. */
type Ready = PathAnswers | null;

export function Question({ question, game, heading }: QuestionProps) {
  if (question === "engine") return <EngineQuestion game={game} heading={heading} />;
  if (question === "engineReady") return <EngineReady game={game} heading={heading} />;
  return <PlainQuestion question={question} game={game} heading={heading} />;
}

/** Where an answer in words alone waits until it is saved (../app/typedWords.ts). */
const answerBox = (game: GameView, question: QuestionId) => `answer:${game.repoId}/${question}`;
/** The same for the person's own words beside the choices, as a page's own row keeps them. */
export const ownBox = (game: GameView, question: string) => `own:${game.repoId}/${question}`;

function PlainQuestion({
  question,
  game,
  heading,
}: {
  question: Exclude<QuestionId, "engine" | "engineReady">;
  game: GameView;
  heading: HeadingRef;
}) {
  const answers = game.journey.answers;
  const games = useGamePath((s) => s.games);
  const memory = useGamePath((s) => s.memory);
  const past = isPickedAgain(question)
    ? pastChoice(question, { repoId: game.repoId, answers }, games ?? [], memory)
    : null;
  const ownId = isOwnAnswer(question) ? question : null;
  const savedOwn = (ownId && game.journey.own[ownId]) ?? "";
  const [own, setOwn] = useTyped(ownBox(game, question), savedOwn);
  // A remembered answer is picked but not saved: the person still presses Continue.
  const [ready, setReady] = useState<Ready>(() => {
    // Words typed before the window closed are still the answer.
    const typed = typedIn(answerBox(game, question));
    if (typed) return written(typed) ? { [question]: typed } : null;
    if (ownId && takesPlace(ownId) && typedIn(ownBox(game, question))) return null;
    return question !== "pictures" && answers[question] !== undefined
      ? { [question]: answers[question] }
      : (past?.remembered ?? null);
  });
  const busy = useGamePath((s) => s.busy);
  const talking = useTalking();
  const words = QUESTION_WORDS[question];
  // Words typed so far are kept on the way back too.
  const leave = async (by: 1 | -1) => {
    const change = {
      ...(ready ? { set: ready } : {}),
      ...(ownId && own.trim() !== savedOwn ? { own: { [ownId]: own.trim() || null } } : {}),
    };
    if (Object.keys(change).length > 0 && !(await changeGame(change))) return;
    keepTyped(answerBox(game, question), "");
    keepTyped(ownBox(game, question), "");
    stepBy(by);
  };
  const onlyWords = ownId !== null && takesPlace(ownId) && own.trim() !== "";
  // One question, one answer: a pick ends the words, and words end the pick.
  const pick = (next: Ready) => {
    setReady(next);
    if (next && ownId && takesPlace(ownId)) setOwn("");
  };
  const say = (words: string) => {
    setOwn(words);
    if (ownId && takesPlace(ownId) && words.trim()) setReady(null);
  };
  const value = { ...answers, ...ready };
  if (onlyWords) delete value[ownId];
  const answered =
    question === "pictures"
      ? game.journey.pictures.length > 0
      : ready !== null || own.trim() !== "";
  const right = fits(own, GAME_PITCH_MAX);
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        if (answered && right && !talking) void leave(1);
      }}
    >
      <QuestionHead title={words.title()} why={words.why()} heading={heading} />
      {past && isPickedAgain(question) && (
        <PastChoiceLine id={question} past={past} ready={ready} onUse={pick} />
      )}
      <Body question={question} game={game} value={value} onReady={pick} />
      <More
        question={question}
        game={game}
        title={words.title()}
        own={ownId ? own : (value.retry ?? "")}
        onOwn={ownId ? say : (text) => pick({ retry: text })}
      />
      <div className="gm-game-foot">
        <Button type="button" variant="secondary" size="lg" onClick={() => void leave(-1)}>
          {m.gameBack()}
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          onClick={() => askGm(helpDraft(game, words.title()))}
        >
          {m.gameAskHelp()}
        </Button>
        <span className="gm-game-grow" />
        {!answered && (
          <Button
            type="button"
            variant="secondary"
            size="lg"
            data-game-skip=""
            onClick={() => stepBy(1)}
          >
            {m.gameSkip()}
          </Button>
        )}
        <Button
          type="submit"
          size="lg"
          disabled={!answered || !right || talking}
          pending={busy}
          data-game-continue=""
        >
          {m.gameContinue()}
        </Button>
      </div>
    </form>
  );
}

/** Where the game's pages are, as a message says it: the project and its folder, never this computer's own path. */
export const folderWords = (game: Pick<GameView, "folder">) =>
  game.folder.split(/[\\/]/).slice(-2).join("/");

export const helpDraft = (game: GameView, question: string) =>
  m.gameDraftHelp({ name: game.journey.name, question, folder: folderWords(game) });

export function QuestionHead({
  title,
  why,
  heading,
}: {
  title: string;
  why: string;
  heading: HeadingRef;
}) {
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="gm-game-title">
        {title}
      </h1>
      {why && <p className="gm-game-why">{why}</p>}
    </>
  );
}

/** The work comes before the answer, so its ask to the GM comes first. */
function AskFirst({
  question,
  game,
  done,
}: {
  question: keyof typeof ASKS;
  game: GameView;
  done: boolean;
}) {
  if (done) return null;
  const { button, draft } = ASKS[question];
  const { journey } = game;
  return (
    <div>
      <Button
        type="button"
        size="lg"
        data-game-ask={question}
        onClick={() => askGm(draft({ name: journey.name, folder: folderWords(game) }))}
      >
        {button()}
      </Button>
    </div>
  );
}

/** Once it was played, what to change goes to the GM in the person's own words. */
function BuildFirst({ game, played }: { game: GameView; played: PathAnswers["roughGame"] }) {
  const busy = useGamePath((state) => state.busy);
  if (played === "yes" || played === "change") return null;
  return (
    <>
      <CostNote repoId={game.repoId} work="first" />
      <div>
        <Button
          type="button"
          size="lg"
          pending={busy}
          data-game-ask="roughGame"
          onClick={() => void buildFirstVersion()}
        >
          {m.gameRoughBuild()}
        </Button>
      </div>
    </>
  );
}

/** Helpers follow the approved story only, so a game that tells one is offered its pages before the work. */
function StoryFirst({ game, done }: { game: GameView; done: boolean }) {
  if (done || !tellsStory(game.journey.answers)) return null;
  return (
    <>
      <p className="gm-game-note">{m.gameStoryWhy()}</p>
      <div>
        <Button
          type="button"
          variant="secondary"
          size="lg"
          data-game-story=""
          onClick={() => openStory(game.repoId)}
        >
          {m.gameStoryOpen()}
        </Button>
      </div>
    </>
  );
}

/** What stands under the answers of a question: the new choices, and the person's own words. */
function More({
  question,
  game,
  title,
  own,
  onOwn,
}: {
  question: BodyProps["question"];
  game: GameView;
  title: string;
  own: string;
  onOwn: (words: string) => void;
}) {
  const key = freshKey(game, question);
  const fresh = useGamePath((s) => s.fresh[key]);
  const thinking = useGamePath((s) => s.thinking);
  const missed = useGamePath((s) => (s.missed?.key === key ? s.missed.why : null));
  const listed = LISTED[question];
  const ask = isFreshQuestion(question)
    ? () =>
        void askFresh(question, {
          asked: title,
          seen: [
            ...(listed?.(game.journey.answers) ?? []),
            ...(fresh ?? []).map((choice) => choice.title),
          ],
          words: own.slice(0, GAME_PITCH_MAX),
        })
    : undefined;
  if (!ask && !isOwnAnswer(question)) return null;
  return (
    <>
      <div role="status" aria-live="polite">
        {thinking === key && <p className="gm-game-small">{m.gameFreshThinking()}</p>}
        {missed && (
          <p className="gm-game-error" data-game-missed="">
            {missed}
          </p>
        )}
      </div>
      {fresh && (
        <fieldset
          className="gm-game-options"
          data-columns={fresh.some((choice) => choice.picture) ? 4 : 2}
          data-game-fresh=""
        >
          <legend className="gm-game-small">{m.gameFreshTitle()}</legend>
          {fresh.map((choice, at) => (
            <Option
              key={choice.title}
              type="radio"
              name={question}
              id={`fresh-${at + 1}`}
              checked={own === freshWords(choice)}
              picture={
                choice.picture && (
                  <img
                    className="gm-game-fresh-picture"
                    src={`data:image/svg+xml,${encodeURIComponent(choice.picture)}`}
                    alt=""
                  />
                )
              }
              onChange={() => onOwn(freshWords(choice))}
            >
              <b>{choice.title}</b>
              <small>{choice.about}</small>
            </Option>
          ))}
        </fieldset>
      )}
      {isOwnAnswer(question) ? (
        <OwnAnswer
          value={own}
          max={GAME_PITCH_MAX}
          onChange={onOwn}
          onNewOptions={ask}
          onAttach={attach}
          busy={thinking === key}
        />
      ) : (
        <div>
          <Button
            type="button"
            variant="secondary"
            pending={thinking === key}
            data-own-new=""
            onClick={ask}
          >
            {m.gameFreshIdeas()}
          </Button>
        </div>
      )}
    </>
  );
}

/** What a question lists, in the person's language, so new choices are never those. */
const LISTED: Partial<Record<QuestionId, (answers: PathAnswers) => string[]>> = {
  genre: () => GENRES.map((id) => GENRE_WORDS[id]()),
  feelings: () => FEELINGS.map((id) => FEELING_WORDS[id]()),
  features: () => FEATURES.map((id) => FEATURE_WORDS[id]()),
  size: () => SIZES.map((id) => SIZE_WORDS[id]()),
  look: (answers) => looksFor(answers).map((id) => LOOK_WORDS[id]()),
  style: (answers) => stylesFor(answers).map((id) => STYLE_WORDS[id]()),
  palette: () => PALETTES.map((id) => PALETTE_WORDS[id]()),
};

type BodyProps = {
  question: Exclude<QuestionId, "engine" | "engineReady">;
  game: GameView;
  /** The saved answers with this screen's own over them. */
  value: PathAnswers;
  onReady: (ready: Ready) => void;
};

function Body({ question, game, value, onReady }: BodyProps) {
  const one = <K extends keyof PathAnswers>(id: K, answer: PathAnswers[K]) =>
    onReady({ [id]: answer });
  switch (question) {
    case "levels":
      return <Levels value={value.levels} onReady={onReady} />;
    case "purpose":
      return (
        <Choices
          name={question}
          options={PURPOSES}
          value={value.purpose}
          words={(id) => PURPOSE_WORDS[id]()}
          onPick={(id) => one("purpose", id)}
        />
      );
    case "hours":
      return (
        <Choices
          name={question}
          options={HOURS}
          value={value.hours}
          words={(id) => HOURS_WORDS[id]()}
          onPick={(id) => one("hours", id)}
        />
      );
    case "platforms":
      return (
        <>
          <Many
            name={question}
            options={PLATFORMS}
            value={value.platforms}
            words={(id) => PLATFORM_WORDS[id]()}
            none={m.gameNotSure()}
            onPick={(ids) => one("platforms", ids)}
          />
          {value.platforms?.includes("android") && (
            <p className="gm-game-note">{m.gameAndroidNote()}</p>
          )}
          {value.platforms?.includes("console") && (
            <p className="gm-game-note">{m.gameConsoleNote()}</p>
          )}
        </>
      );
    case "gameLanguages":
      return (
        <GameLanguages value={value.gameLanguages} onPick={(tags) => one("gameLanguages", tags)} />
      );
    case "pitch":
      return <Pitch game={game} value={value} onReady={onReady} />;
    case "genre":
      return (
        <Choices
          name={question}
          columns={3}
          options={GENRES}
          value={value.genre}
          words={(id) => GENRE_WORDS[id]()}
          onPick={(id) => one("genre", id)}
        />
      );
    case "feelings":
      return (
        <Many
          name={question}
          columns={3}
          options={FEELINGS}
          value={value.feelings}
          words={(id) => FEELING_WORDS[id]()}
          onPick={(ids) => one("feelings", ids)}
        />
      );
    case "features":
      return (
        <>
          <Many
            name={question}
            columns={3}
            options={FEATURES}
            value={value.features}
            words={(id) => FEATURE_WORDS[id]()}
            none={m.gameFeaturesNone()}
            onPick={(ids) => one("features", ids)}
          />
          {value.features?.includes("multiplayer") && isBeginner(value) && (
            <p className="gm-game-note">{m.gameMultiplayerNote()}</p>
          )}
        </>
      );
    case "retry":
    case "promises":
      return (
        <Written
          key={question}
          game={game}
          question={question}
          value={value[question] ?? ""}
          onReady={onReady}
        />
      );
    case "weakest":
      return (
        <Choices
          name={question}
          columns={3}
          options={DEVICES}
          value={value.weakest}
          words={(id) => DEVICE_WORDS[id]()}
          onPick={(id) => one("weakest", id)}
        />
      );
    case "busiest":
      return (
        <Choices
          name={question}
          options={CROWDS}
          value={value.busiest}
          words={(id) => CROWD_WORDS[id]()}
          onPick={(id) => one("busiest", id)}
        />
      );
    case "size":
      return (
        <Choices
          name={question}
          options={SIZES}
          value={value.size}
          pick={
            value.hours && ({ few: "tiny", some: "small", many: "medium" } as const)[value.hours]
          }
          words={(id) => SIZE_WORDS[id]()}
          onPick={(id) => one("size", id)}
        />
      );
    case "pictures":
      return <Pictures game={game} />;
    case "look":
      return (
        <Choices
          name={question}
          columns={3}
          options={looksFor(value)}
          value={value.look}
          words={(id) => LOOK_WORDS[id]()}
          onPick={(id) => one("look", id)}
        />
      );
    case "roughGame":
    case "demoGame":
    case "wholeGame":
      return (
        <>
          {question === "roughGame" ? (
            <>
              <StoryFirst
                game={game}
                done={value.roughGame === "yes" || value.roughGame === "change"}
              />
              <BuildFirst game={game} played={value.roughGame} />
            </>
          ) : (
            <AskFirst question={question} game={game} done={value[question] === "yes"} />
          )}
          <Choices
            name={question}
            columns={3}
            options={PLAYED}
            value={value[question]}
            words={(id) => PLAYED_WORDS[id]()}
            onPick={(id) => one(question, id)}
          />
          {value[question] === "change" && <SmallChange answers={{ [question]: "change" }} />}
        </>
      );
    case "gamePlan":
    case "gamePart":
    case "released":
      return (
        <>
          {question === "gamePlan" && <StoryFirst game={game} done={value.gamePlan === "yes"} />}
          <AskFirst question={question} game={game} done={value[question] === "yes"} />
          <Choices
            name={question}
            options={READY}
            value={value[question]}
            words={(id) => READY_WORDS[id]()}
            onPick={(id) => one(question, id)}
          />
        </>
      );
    case "comfort":
      return (
        <Many
          name={question}
          options={COMFORTS}
          value={value.comfort}
          words={(id) => COMFORT_WORDS[id]()}
          none={m.gameComfortNone()}
          onPick={(ids) => one("comfort", ids)}
        />
      );
    case "stores":
      return (
        <Many
          name={question}
          columns={3}
          options={STORES}
          value={value.stores}
          words={storeWord}
          none={m.gameNotSure()}
          onPick={(ids) => one("stores", ids)}
        />
      );
    case "safe":
      return (
        <>
          <AskFirst question={question} game={game} done={value.safe?.length === SAFE.length} />
          <Many
            name={question}
            options={SAFE}
            value={value.safe}
            words={(id) => SAFE_WORDS[id]()}
            none={m.gameDoneMissing()}
            onPick={(ids) => one("safe", ids)}
          />
        </>
      );
    case "style": {
      const styles = stylesFor(value);
      const newToArt = value.levels?.art === "never" || value.levels?.art === "little";
      return (
        <Choices
          name={question}
          options={styles}
          value={value.style}
          // Simple shapes are the quickest to finish well.
          pick={newToArt && value.look !== "realistic3d" ? styles[0] : undefined}
          words={(id) => STYLE_WORDS[id]()}
          picture={(id) => <StyleSwatch style={id} palette={value.palette} />}
          onPick={(id) => one("style", id)}
        />
      );
    }
    case "palette":
      return (
        <Choices
          name={question}
          options={PALETTES}
          value={value.palette}
          words={(id) => PALETTE_WORDS[id]()}
          picture={(id) =>
            value.style ? (
              <StyleSwatch style={value.style} palette={id} />
            ) : (
              <PaletteSwatch palette={id} />
            )
          }
          onPick={(id) => one("palette", id)}
        />
      );
    case "artist":
      return (
        <>
          <Choices
            name={question}
            options={ARTISTS}
            value={value.artist}
            words={(id) => ARTIST_WORDS[id]()}
            onPick={(id) => one("artist", id)}
          />
          {value.artist === "have" && <OwnArt game={game} />}
        </>
      );
    case "work":
      return (
        <Choices
          name={question}
          columns={3}
          options={WORK_WAYS}
          value={value.work}
          pick={isBeginner(value) ? "agent" : undefined}
          words={(id) => WORK_WORDS[id]()}
          onPick={(id) => one("work", id)}
        />
      );
    case "language":
      return (
        <Choices
          name={question}
          options={LANGUAGES_KNOWN}
          value={value.language}
          words={languageWord}
          onPick={(id) => one("language", id)}
        />
      );
  }
}

type OptionProps = {
  type: "radio" | "checkbox";
  name: string;
  id: string;
  checked: boolean;
  picked?: boolean;
  picture?: React.ReactNode;
  onChange: () => void;
  children: React.ReactNode;
};

/** A native radio or checkbox drawn as a tile, so its keys and its words work as they do anywhere. */
function Option({ type, name, id, checked, picked, picture, onChange, children }: OptionProps) {
  return (
    <label className="gm-game-option" data-picture={picture ? "" : undefined}>
      <input
        type={type}
        name={name}
        value={id}
        checked={checked}
        data-game-answer={id}
        onChange={onChange}
      />
      {picture}
      <span className="gm-game-option-words">{children}</span>
      {picked && <span className="gm-game-pick">{m.gameMyPick()}</span>}
    </label>
  );
}

function Choices<T extends string>({
  name,
  options,
  value,
  words,
  picture,
  pick,
  columns = 2,
  onPick,
}: {
  name: string;
  options: readonly T[];
  value: T | undefined;
  words: (id: T) => string;
  picture?: (id: T) => React.ReactNode;
  /** The one HeyGM would choose; it is marked, never chosen. */
  pick?: T | undefined;
  columns?: 2 | 3;
  onPick: (id: T) => void;
}) {
  return (
    <fieldset className="gm-game-options" data-columns={picture ? 4 : columns}>
      {options.map((id) => (
        <Option
          key={id}
          type="radio"
          name={name}
          id={id}
          checked={value === id}
          picked={pick === id}
          picture={picture?.(id)}
          onChange={() => onPick(id)}
        >
          {words(id)}
        </Option>
      ))}
    </fieldset>
  );
}

function Many<T extends string>({
  name,
  options,
  value,
  words,
  none,
  columns = 2,
  onPick,
}: {
  name: string;
  options: readonly T[];
  value: readonly T[] | undefined;
  words: (id: T) => string;
  /** An answer that picks nothing, said on its own tile. */
  none?: string;
  columns?: 2 | 3;
  onPick: (ids: T[]) => void;
}) {
  const picked = value ?? [];
  return (
    <>
      <p className="gm-game-small">{m.gamePickMany()}</p>
      <fieldset className="gm-game-options" data-columns={columns}>
        {options.map((id) => (
          <Option
            key={id}
            type="checkbox"
            name={name}
            id={id}
            checked={picked.includes(id)}
            onChange={() =>
              onPick(options.filter((other) => (other === id) !== picked.includes(other)))
            }
          >
            {words(id)}
          </Option>
        ))}
        {none !== undefined && (
          <Option
            type="checkbox"
            name={name}
            id="none"
            checked={value?.length === 0}
            onChange={() => onPick([])}
          >
            {none}
          </Option>
        )}
      </fieldset>
    </>
  );
}

/** The languages of the game's own words, in the order picked: the first is the one it is written in. */
function GameLanguages({
  value,
  onPick,
}: {
  value: readonly string[] | undefined;
  onPick: (tags: string[]) => void;
}) {
  const picked = value ?? [];
  const id = useId();
  const extra = picked.filter((tag) => !(GAME_LANGUAGES as readonly string[]).includes(tag));
  const [first] = picked;
  return (
    <>
      <fieldset className="gm-game-options" data-columns={4}>
        {[...GAME_LANGUAGES, ...extra].map((tag) => (
          <Option
            key={tag}
            type="checkbox"
            name="gameLanguages"
            id={tag}
            checked={picked.includes(tag)}
            onChange={() =>
              onPick(
                picked.includes(tag) ? picked.filter((other) => other !== tag) : [...picked, tag],
              )
            }
          >
            <span lang={tag}>{ownLanguageName(tag)}</span>
          </Option>
        ))}
        <Option
          type="checkbox"
          name="gameLanguages"
          id="none"
          checked={value?.length === 0}
          onChange={() => onPick([])}
        >
          {m.gameNotSure()}
        </Option>
      </fieldset>
      <div className="gm-game-row">
        <label htmlFor={id}>{m.gameSpeaksMore()}</label>
        <select
          id={id}
          className="gm-game-select"
          value=""
          data-game-more-languages=""
          onChange={(event) => onPick([...picked, event.target.value])}
        >
          <option value="" disabled>
            {m.gameSpeaksPick()}
          </option>
          {MORE_GAME_LANGUAGES.filter((tag) => !picked.includes(tag)).map((tag) => (
            <option key={tag} value={tag} lang={tag}>
              {ownLanguageName(tag)}
            </option>
          ))}
        </select>
      </div>
      {first && (
        <p className="gm-game-note" role="status">
          {m.gameSpeaksFirst({ language: ownLanguageName(first) })}
        </p>
      )}
    </>
  );
}

function Levels({
  value,
  onReady,
}: {
  value: PathAnswers["levels"];
  onReady: (ready: Ready) => void;
}) {
  const [levels, setLevels] = useState<Partial<NonNullable<PathAnswers["levels"]>>>(value ?? {});
  // A past answer used again fills it from outside.
  const [from, setFrom] = useState(value);
  if (from !== value) {
    setFrom(value);
    if (value) setLevels(value);
  }
  const change = (next: typeof levels) => {
    setLevels(next);
    const { design, code, art, release } = next;
    onReady(design && code && art && release ? { levels: { design, code, art, release } } : null);
  };
  return (
    <>
      <div className="gm-game-levels">
        {SKILLS.map((skill) => (
          <fieldset key={skill} className="gm-game-level">
            <legend>{SKILL_WORDS[skill]()}</legend>
            {SKILL_LEVELS.map((level) => (
              <label key={level}>
                <input
                  type="radio"
                  name={`level-${skill}`}
                  value={level}
                  checked={levels[skill] === level}
                  data-game-level={`${skill}:${level}`}
                  onChange={() => change({ ...levels, [skill]: level })}
                />
                <span>{LEVEL_WORDS[level]()}</span>
              </label>
            ))}
          </fieldset>
        ))}
      </div>
      <Button
        type="button"
        variant="secondary"
        data-game-all-new=""
        onClick={() => change({ design: "never", code: "never", art: "never", release: "never" })}
      >
        {m.gameLevelsAllNew()}
      </Button>
    </>
  );
}

/** The files added to the game so far, beside the box they were added at. */
function AddedFiles({ game }: { game: GameView }) {
  const { pictures } = game.journey;
  if (!pictures.length) return null;
  return (
    <ul className="gm-game-files">
      {pictures.map((picture) => (
        <li key={picture.file} data-game-file={picture.file}>
          <span>{picture.file}</span>
          <span className="gm-game-small">
            {picture.mine ? m.gamePictureMine() : m.gamePictureOther()}
          </span>
        </li>
      ))}
    </ul>
  );
}

const attach = (files: AddedFile[]) => void attachFiles(files);
const written = (text: string) => text.trim() !== "" && fits(text, GAME_PITCH_MAX);

/** Art the person has already: the GM is shown its folder, which never goes into the game's own files. */
function OwnArt({ game }: { game: GameView }) {
  const view = useShellStore((s) => isView(s.thisMac));
  const show = async () => {
    const path = await window.heygm.app.chooseFolder();
    if (path) await showArt(game, path);
  };
  return (
    <>
      <p className="gm-game-note">{m.gameArtistHaveWhy()}</p>
      {/* A folder on another computer cannot be picked from this one. */}
      {view ? (
        <p className="gm-game-small">{m.gameArtistHaveOther()}</p>
      ) : (
        <div>
          <Button
            type="button"
            variant="secondary"
            data-game-art-folder=""
            onClick={() => void show()}
          >
            {m.gameArtistHaveFolder()}
          </Button>
        </div>
      )}
    </>
  );
}

const WRITTEN = {
  retry: { title: m.gameRetryTitle, hint: m.gameRetryHint },
  promises: { title: m.gamePromisesTitle, hint: m.gamePromisesHint },
};

/** A question answered in the person's own words alone. */
function Written({
  game,
  question,
  value,
  onReady,
}: {
  game: GameView;
  question: keyof typeof WRITTEN;
  value: string;
  onReady: (ready: Ready) => void;
}) {
  const id = useId();
  const [text, setText] = useTyped(answerBox(game, question), game.journey.answers[question] ?? "");
  // A new idea picked below fills the box from outside.
  const [from, setFrom] = useState(value);
  if (from !== value) {
    setFrom(value);
    if (value) setText(value);
  }
  return (
    <>
      <label htmlFor={id} className="gm-game-hidden">
        {WRITTEN[question].title()}
      </label>
      <TextBox
        id={id}
        marker={question}
        rows={3}
        max={GAME_PITCH_MAX}
        hint={WRITTEN[question].hint()}
        value={text}
        onChange={(next) => {
          setText(next);
          onReady(written(next) ? { [question]: next } : null);
        }}
        onAttach={attach}
      />
      <AddedFiles game={game} />
    </>
  );
}

function Pitch({
  game,
  value,
  onReady,
}: {
  game: GameView;
  value: PathAnswers;
  onReady: (ready: Ready) => void;
}) {
  const id = useId();
  const [text, setText] = useTyped(answerBox(game, "pitch"), game.journey.answers.pitch ?? "");
  return (
    <>
      <label htmlFor={id} className="gm-game-hidden">
        {m.gamePitchTitle()}
      </label>
      <IdeaBox
        id={id}
        idea={text}
        showIdeas={value.way === "help"}
        onIdea={(idea) => {
          setText(idea.text);
          onReady(
            written(idea.text)
              ? { pitch: idea.text, ...(idea.genre ? { genre: idea.genre } : {}) }
              : null,
          );
        }}
        onAttach={attach}
      />
      <AddedFiles game={game} />
    </>
  );
}

function Pictures({ game }: { game: GameView }) {
  const busy = useGamePath((s) => s.busy);
  const view = useShellStore((s) => isView(s.thisMac));
  return (
    <>
      <AddedFiles game={game} />
      {view ? (
        <p className="gm-game-note">{m.gamePicturesElsewhere()}</p>
      ) : (
        <div className="gm-game-row">
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={busy}
            onClick={() => void addPicture(true)}
          >
            {m.gamePicturesAddMine()}
          </Button>
          <Button
            type="button"
            variant="secondary"
            size="lg"
            disabled={busy}
            onClick={() => void addPicture(false)}
          >
            {m.gamePicturesAddOther()}
          </Button>
        </div>
      )}
    </>
  );
}
