import { formatUsd } from "@shared/costLimit";
import { COMFORTS, GAME_PITCH_MAX, type PathAnswers, SAFE, STORES } from "@shared/game/answers";
import { type KeepBuildingView, stopSaid } from "@shared/game/keepBuilding";
import {
  GAME_NAME_MAX,
  type GameView,
  isOpenStep,
  type OpenStepId,
  PATH_STEPS,
  type PathStepId,
  type QuestionId,
  questionsOf,
  stateOf,
  stepStart,
  tellsStory,
} from "@shared/game/path";
import { type RoundCard, usdPerPart } from "@shared/game/rounds";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { saidLine, wordedLine } from "@shared/i18n/said";
import { type ReactNode, useEffect, useId, useState } from "react";
import { useShellStore } from "../app/store";
import { keepTyped, useTyped } from "../app/typedWords";
import { Button, Switch } from "../design";
import { HoldButton } from "../design/core/HoldButton";
import { isView } from "../devices/viewWords";
import { openTask } from "../plugins/point/openTask";
import { openStory } from "../story/openStory";
import { FileChips, gamePicture, readFiles, useFilePicker } from "./addedFiles";
import { CostNote } from "./CostNote";
import type { HeadingRef } from "./GamePath";
import { GmPicture } from "./GmPicture";
import {
  answerRound,
  askGm,
  askQuestions,
  attachFiles,
  buildFirstVersion,
  buildNextPart,
  changeGame,
  finishStep,
  openDecisions,
  ownLines,
  playGame,
  readGameAgain,
  startAnother,
  startRound,
  useGamePath,
} from "./gamePathStore";
import {
  ASKS,
  COMFORT_WORDS,
  engineWords,
  LIVE_ASKS,
  QUESTION_WORDS,
  SAFE_WORDS,
  SORT_NOTES,
  STEP_WORDS,
  saidWords,
  stateWord,
  storeWord,
} from "./gameWords";
import { type IconName, Mark, PixelIcon, type Tone } from "./Mark";
import { OwnAnswer } from "./OwnAnswer";
import { besideNotes, PlayerNotes } from "./PlayerNotes";
import { folderWords, ownBox } from "./Question";
import { SmallChange } from "./SmallChange";
import { StoreGuides } from "./StoreGuides";
import { StoreUpdates } from "./StoreUpdates";
import { FUN_PICTURES, Scene } from "./scenes";
import { fits, TextBox, useTalking } from "./TextBox";
import { type GameWork, useGameWork } from "./useGameTasks";

/** What each step is for, in one or two sentences. */
const LINES: Record<PathStepId, () => string> = {
  idea: m.gameLineIdea,
  prototype: m.gameLinePrototype,
  plan: m.gameLinePlan,
  build: m.gameLineBuild,
  demo: m.gameLineDemo,
  polish: m.gameLinePolish,
  release: m.gameLineRelease,
  live: m.gameLiveWhy,
};

/** `work` is this step's, and `all` is everything there is; null until it is read. */
type PageProps = {
  game: GameView;
  work: readonly GameWork[];
  all: readonly GameWork[] | null;
};

/**
 * One step's own page (docs/game-path.md, "A step's page"), beside the map:
 * one box with what the person decides or does now, its choices and its yellow
 * button together, and under it a small row for each other thing. A question
 * that only playing can answer waits until the person has played.
 */
export function StepPage({
  step,
  game,
  heading,
}: {
  step: PathStepId;
  game: GameView;
  heading: HeadingRef;
}) {
  const { journey } = game;
  const busy = useGamePath((s) => s.busy);
  const all = useGameWork(game.repoId);
  const here = step === journey.step;
  const state = stateOf(journey, step);
  // What there is to play changes with the work, so the game is read again after it.
  const news = all?.map(({ task, state }) => `${task.id}${state}`).join(" ");
  useEffect(() => {
    if (news !== undefined) void readGameAgain();
  }, [news]);
  useEffect(
    () =>
      window.heygm.game.onBuilding((repoId) => {
        if (repoId === game.repoId) void readGameAgain();
      }),
    [game.repoId],
  );
  const work = (all ?? []).filter(
    (one) =>
      one.state === "you" ||
      (here &&
        (step === "build"
          ? // A plan's parts were filed before this step began, so what counts is what is not over yet.
            one.state !== "finished" || (one.task.closedAt ?? 0) >= stepStart(step, journey)
          : one.state !== "next" && one.task.createdAt >= stepStart(step, journey))),
  );
  return (
    <>
      <header className="gm-step-head">
        <div>
          <h1 ref={heading} tabIndex={-1} className="gm-game-title">
            {STEP_WORDS[step]()}
          </h1>
          <p className="gm-game-why">
            {step === "build" && game.keepBuilding?.on ? m.gameKeepLine() : LINES[step]()}
          </p>
        </div>
        <GmPicture face={work.some(({ state }) => state === "working") ? "work" : "rest"} small />
      </header>
      {here && game.roundDone ? (
        <RoundDone
          repoId={game.repoId}
          card={game.roundDone}
          onAnswered={() => heading.current?.focus()}
        />
      ) : here || step === "idea" ? (
        <Page step={step} game={game} work={work.slice(-6)} all={all} />
      ) : (
        <Elsewhere step={step} state={state} />
      )}
      {isOpenStep(step) && !(here && game.roundDone) && (here || state !== "not-started") && (
        <Answers step={step} game={game} />
      )}
      {here && !game.roundDone && isOpenStep(step) && step !== "idea" && (
        <div>
          <HoldButton
            key={step}
            name="skip-step"
            asks={m.gameSkipStepAsk({ step: STEP_WORDS[step]() })}
            act={m.gameSkipStep()}
            disabled={busy}
            onDone={() => void finishStep(step, "skipped")}
          >
            {m.gameSkipStepHold()}
          </HoldButton>
        </div>
      )}
    </>
  );
}

function Page({ step, ...rest }: PageProps & { step: PathStepId }) {
  switch (step) {
    case "idea":
      return <IdeaPage {...rest} />;
    case "prototype":
      return <PrototypePage {...rest} />;
    case "plan":
      return <PlanPage {...rest} />;
    case "build":
      return <BuildPage {...rest} />;
    case "demo":
      return <DemoPage {...rest} />;
    case "polish":
      return <PolishPage {...rest} />;
    case "release":
      return <ReleasePage {...rest} />;
    case "live":
      return <LivePage {...rest} />;
  }
}

/**
 * How the round that just ended went (docs/game-path.md, "How a round went").
 * It stands alone on the page until the person answers it, so its one yellow
 * button is the only one there.
 */
function RoundDone({
  repoId,
  card: { round, parts, passedFirst, sentBack, usd, usdBefore, fix },
  onAnswered,
}: {
  repoId: string;
  card: RoundCard;
  onAnswered: () => void;
}) {
  const busy = useGamePath((s) => s.busy);
  const answer = (addCheck: boolean) =>
    void answerRound(round, addCheck).then((saved) => saved && onAnswered());
  const each = usdPerPart({ usd, parts });
  const cost = each === null ? null : formatUsd(each);
  const before = usdBefore === undefined ? undefined : formatUsd(usdBefore);
  const costWords =
    before === undefined || before === cost
      ? m.gameRoundCost()
      : (each ?? 0) < (usdBefore ?? 0)
        ? m.gameRoundCostDown({ before })
        : m.gameRoundCostUp({ before });
  const numbers: [id: string, value: string, words: string][] = [
    [
      "first",
      m.uiTaskFactsPlanCount({ done: formatNumber(passedFirst), total: formatNumber(parts) }),
      m.gameRoundFirst(),
    ],
    ["judge", formatNumber(sentBack.judge), m.gameRoundJudge()],
    ...(cost ? [["cost", cost, costWords] as [string, string, string]] : []),
  ];
  return (
    <Now
      icon="tick"
      tone="done"
      name="round-done"
      title={m.gameRoundDone({ number: formatNumber(round) })}
      foot={
        fix ? (
          <>
            <Button size="lg" pending={busy} data-game-round="add" onClick={() => answer(true)}>
              {m.gameRoundFixAdd()}
            </Button>
            <Button
              variant="secondary"
              size="lg"
              disabled={busy}
              data-game-round="no"
              onClick={() => answer(false)}
            >
              {m.gameMailCardLater()}
            </Button>
          </>
        ) : (
          <Button size="lg" pending={busy} data-game-round="no" onClick={() => answer(false)}>
            {m.gameContinue()}
          </Button>
        )
      }
    >
      <dl className="gm-round-numbers">
        {numbers.map(([id, value, words]) => (
          <div key={id} data-round-number={id}>
            <dt>{words}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
      {fix && (
        <div className="gm-round-fix" data-round-fix={fix.by}>
          <h3>{m.gameRoundFixTitle()}</h3>
          <blockquote>{fix.words}</blockquote>
          <p className="gm-game-small">
            {fix.by === "judge"
              ? m.gameRoundFixJudge({ count: fix.parts })
              : m.gameRoundFixPerson()}
          </p>
        </div>
      )}
      {fix && <CostNote repoId={repoId} />}
    </Now>
  );
}

/** A step the person is not in: how it stands, and a way to work on it. */
function Elsewhere({ step, state }: { step: PathStepId; state: ReturnType<typeof stateOf> }) {
  const before = PATH_STEPS[PATH_STEPS.indexOf(step) - 1] ?? "idea";
  const later = state === "not-started";
  const words = {
    "not-started": m.gameLaterAfter({ step: STEP_WORDS[before]() }),
    active: m.gameStateOpenWhy(),
    passed: m.gameStateDone(),
    skipped: m.gameStateSkipped(),
    "needs-a-look": m.gameLookAgain(),
    said: m.gameSaidWhy(),
  };
  const tone =
    state === "passed" || state === "said" ? "done" : state === "needs-a-look" ? "need" : "off";
  return (
    <Now
      icon={tone === "done" ? "tick" : tone === "need" ? "arrow" : "clock"}
      tone={tone}
      name="stands"
      title={later ? m.gameStateNotYet() : stateWord(state)}
      sub={<span data-game-stands={state}>{words[state]}</span>}
      foot={
        <Button
          variant="secondary"
          size="lg"
          data-game-open-step=""
          onClick={() => void changeGame({ step: { id: step, to: "active" } })}
        >
          {later ? m.gameOpenNow() : m.gameOpenAgain()}
        </Button>
      }
    />
  );
}

/**
 * What the person decides or does now: the choices and the button that settles
 * them stand in one box, so nobody scrolls from one to the other.
 */
function Now({
  icon,
  title,
  sub,
  tone = "need",
  mark,
  name,
  foot,
  children,
}: {
  icon: IconName;
  title: ReactNode;
  sub?: ReactNode;
  tone?: Tone;
  mark?: ReactNode;
  name: string;
  foot?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <section className="gm-now" data-tone={tone} data-game-now={name} data-game-row={name}>
      <header>
        <i className="gm-now-badge">
          <PixelIcon name={icon} />
        </i>
        <div>
          <h2 className="gm-game-subtitle">{title}</h2>
          {sub && <p className="gm-game-small">{sub}</p>}
        </div>
        {mark}
      </header>
      {children && <div className="gm-now-body">{children}</div>}
      {foot && <div className="gm-now-foot">{foot}</div>}
    </section>
  );
}
const YourTurn = () => <Mark tone="need">{m.gameWorkYou()}</Mark>;

/** The box while helpers are at it and nothing waits for the person. */
function Helpers({
  work,
  wait,
  foot,
}: {
  work: readonly GameWork[];
  wait?: string;
  foot?: ReactNode;
}) {
  return (
    <Now
      icon="clock"
      tone="work"
      name="helpers"
      title={m.gameHelpersBusy()}
      sub={m.gameHelpersBusyWhy()}
      foot={foot}
    >
      <ul className="gm-game-list">
        <WorkRows work={work.filter(isWorking)} wait={wait} />
      </ul>
    </Now>
  );
}

/** The box for the piece of work that waits for the person. */
function Waiting({ work, foot }: { work: GameWork; foot?: ReactNode }) {
  return (
    <Now
      icon="people"
      name="waiting"
      title={work.task.title}
      mark={<YourTurn />}
      foot={
        <>
          <AnswerWork work={work} />
          {foot}
        </>
      }
    />
  );
}
const isWorking = ({ state }: GameWork) => state === "working";

function Row({
  tone,
  icon,
  title,
  sub,
  end,
  name,
}: {
  tone: Tone;
  icon: IconName;
  title: ReactNode;
  sub?: ReactNode;
  end?: ReactNode;
  name?: string;
}) {
  return (
    <li className="gm-game-todo" data-tone={tone} data-game-row={name}>
      <i className="gm-now-badge">
        <PixelIcon name={icon} />
      </i>
      <span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      <span className="gm-game-todo-end">{end}</span>
    </li>
  );
}

const TONES = { you: "need", working: "work", finished: "done", next: "off" } as const;
const STATE_WORDS = {
  you: m.gameWorkYou,
  working: m.gameWorkNow,
  finished: m.gameStateDone,
  next: m.gameWorkNext,
};

/**
 * The real work on the game, each piece opened by its own button. `wait` says what a running one
 * does, and `next` what a part does that waits for no yes.
 */
function WorkRows({
  work,
  wait,
  next,
}: {
  work: readonly GameWork[];
  wait?: string;
  next?: string;
}) {
  return work.map(({ task, state, apart }) => (
    <li
      key={task.id}
      className="gm-game-todo"
      data-tone={apart ? "off" : TONES[state]}
      data-game-work={state}
      data-game-apart={apart}
    >
      <i className="gm-now-badge">
        <PixelIcon name="brick" />
      </i>
      <span>
        <b>{task.title}</b>
        {state === "working" && wait && <small>{wait}</small>}
      </span>
      <span className="gm-game-todo-end">
        <Mark tone={apart ? "off" : TONES[state]}>
          {apart === "left"
            ? m.shellWorkLeftOut()
            : apart
              ? m.shellWorkNotJoined()
              : (state === "next" && next) || STATE_WORDS[state]()}
        </Mark>
        <Button
          variant="secondary"
          size="sm"
          aria-label={m.gameWorkOpenLabel({ title: task.title })}
          onClick={() => open(task.id)}
        >
          {m.gameWorkOpen()}
        </Button>
      </span>
    </li>
  ));
}
const open = (taskId: string) => {
  useShellStore.getState().setView("home");
  void openTask({ taskId });
};

/** The piece of work that waits for the person and has nothing to play yet, such as open questions. */
const waitingOne = (work: readonly GameWork[]) => work.find(({ state }) => state === "you");

/** The row that says whether the step's game was played, the buttons that play it, and the box that asks for it. */
function usePlay(step: PathStepId, game: GameView, work: readonly GameWork[]) {
  const busy = useGamePath((s) => s.busy);
  // The game opens on the computer HeyGM runs on, so a window onto another one cannot start it.
  const view = useShellStore((s) => isView(s.thisMac));
  const played = game.journey.played[step];
  const can = game.playable === true && !view;
  const playedWords =
    played?.how === "elsewhere" ? m.gamePlayedElsewhere() : played ? m.gamePlayedHere() : null;
  const changing = can && !played && work.some(({ state }) => state === "working");
  const sub = played
    ? undefined
    : view
      ? m.gamePlayOther()
      : changing
        ? m.gamePlayBefore()
        : !can
          ? m.gamePlayNothing()
          : step === "build" && game.journey.round > 1
            ? m.gamePlayWhole()
            : undefined;
  const row = (
    <Row
      name="play"
      icon="play"
      tone={played ? "done" : "off"}
      title={m.gamePlayRow()}
      sub={sub}
      end={
        <Mark key={played ? "played" : "not-yet"} tone={played ? "done" : "off"}>
          {playedWords ?? m.gameStateLater()}
        </Mark>
      }
    />
  );
  const play = (main: boolean) =>
    can && (
      <Button
        variant={main ? "primary" : "secondary"}
        size="lg"
        pending={busy}
        data-game-play=""
        onClick={() => void playGame(step)}
      >
        {played ? m.gamePlayAgain() : m.gamePlay()}
      </Button>
    );
  const elsewhere = !played && (
    <Button
      variant="secondary"
      size="lg"
      disabled={busy}
      data-game-played-elsewhere=""
      onClick={() => void changeGame({ played: { step, how: "elsewhere" } })}
    >
      {m.gamePlayedSay()}
    </Button>
  );
  const now = (
    <Now
      icon="play"
      name="play"
      title={m.gamePlayRow()}
      sub={sub}
      mark={<YourTurn />}
      foot={
        <>
          {play(true)}
          {elsewhere}
        </>
      }
    />
  );
  return { played: played !== undefined, can, row, now, play, elsewhere };
}

/** Opens the helper's questions or its finished work, when it waits for the person. */
function AnswerWork({ work }: { work: GameWork }) {
  return (
    <Button size="lg" data-game-answer-work="" onClick={() => open(work.task.id)}>
      {m.gameWorkAnswer()}
    </Button>
  );
}

function StoryNote({ game }: { game: GameView }) {
  if (!tellsStory(game.journey.answers)) return null;
  return (
    <div className="gm-game-row">
      <p className="gm-game-why">{m.gameStoryWhy()}</p>
      <Button variant="secondary" data-game-story="" onClick={() => openStory(game.repoId)}>
        {m.gameStoryOpen()}
      </Button>
    </div>
  );
}

/** A game for several players grows on their connection, so it comes before the plan's other parts. */
function ConnectFirst({ game }: { game: GameView }) {
  return game.journey.answers.features?.includes("multiplayer") ? (
    <p className="gm-game-note" data-game-connect="">
      {m.gameConnectFirst()}
    </p>
  ) : null;
}

function IdeaPage({ game }: PageProps) {
  const { journey } = game;
  const busy = useGamePath((s) => s.busy);
  const waits = journey.step === "idea";
  const told = journey.answers.pitch !== undefined || journey.pictures.length > 0;
  return (
    <>
      <Now
        icon="pen"
        name="idea"
        tone={waits ? "need" : "done"}
        title={told ? m.gameIdeaTold() : m.gamePitchTitle()}
        mark={waits ? <YourTurn /> : <Mark tone="done">{stateWord(stateOf(journey, "idea"))}</Mark>}
        foot={
          <>
            {waits && (
              <Button
                size="lg"
                pending={busy}
                data-game-ask="roughGame"
                onClick={() =>
                  told
                    ? void changeGame({ step: { id: "idea", to: "passed" } }).then((saved) =>
                        saved ? buildFirstVersion() : undefined,
                      )
                    : askQuestions("idea", ["pitch"])
                }
              >
                {told ? m.gameRoughBuild() : m.gameTellIdea()}
              </Button>
            )}
            <Button variant="secondary" size="lg" data-game-decisions="" onClick={openDecisions}>
              {m.gameDecisionsShow()}
            </Button>
          </>
        }
      >
        {journey.answers.pitch && (
          <blockquote className="gm-start-quote">{journey.answers.pitch}</blockquote>
        )}
        {waits && told && <CostNote repoId={game.repoId} work="first" />}
      </Now>
      <GameName key={journey.name} name={journey.name} />
      <GameFiles game={game} />
    </>
  );
}

function GameName({ name }: { name: string }) {
  const id = useId();
  const [text, setText] = useState(name);
  const talking = useTalking();
  const next = text.trim();
  const ready = next !== "" && next !== name && fits(text, GAME_NAME_MAX) && !talking;
  return (
    <form
      className="gm-game-form gm-game-namer"
      onSubmit={(event) => {
        event.preventDefault();
        if (ready) void changeGame({ name: next });
      }}
    >
      <label htmlFor={id}>{m.gameNameLabel()}</label>
      <TextBox id={id} marker="name" single max={GAME_NAME_MAX} value={text} onChange={setText} />
      <Button type="submit" variant="secondary" disabled={!ready} data-game-rename="">
        {m.gameNameSave()}
      </Button>
    </form>
  );
}

/** The files of the game to look at, each with its picture and a way out. */
function GameFiles({ game }: { game: GameView }) {
  const { pictures } = game.journey;
  const view = useShellStore((s) => isView(s.thisMac));
  const [shown, setShown] = useState<Record<string, string>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const names = pictures.map(({ file }) => file).join("\n");
  useEffect(() => {
    let left = false;
    for (const file of names ? names.split("\n") : [])
      void gamePicture(game.repoId, file).then((picture) => {
        if (picture && !left) setShown((now) => ({ ...now, [file]: picture }));
      });
    return () => {
      left = true;
    };
  }, [game.repoId, names]);
  const picker = useFilePicker((files) => {
    setProblem(null);
    void readFiles(files).then(({ added, problem }) => {
      setProblem(problem);
      if (added.length) void attachFiles(added);
    });
  });
  return (
    <section className="gm-game-memory">
      <h2 className="gm-game-subtitle">{m.gameFilesTitle()}</h2>
      <FileChips
        files={pictures.map(({ file, mine }) => ({
          id: file,
          name: file,
          picture: shown[file],
          ...(mine ? { note: m.gamePictureMine() } : {}),
        }))}
        hold
        onRemove={(file) => void changeGame({ removePicture: file })}
      />
      <p className="gm-game-small">{view ? m.gamePicturesElsewhere() : m.gameAttachWhy()}</p>
      {!view && (
        <div>
          {picker.input}
          <Button variant="secondary" data-game-attach="" onClick={picker.open}>
            {m.gameAttach()}
          </Button>
        </div>
      )}
      {problem && (
        <p role="alert" className="gm-game-error">
          {problem}
        </p>
      )}
    </section>
  );
}

function PrototypePage({ game, work }: PageProps) {
  const { answers } = game.journey;
  const busy = useGamePath((s) => s.busy);
  const play = usePlay("prototype", game, work);
  const [fun, setFun] = useState<"yes" | "change" | "no" | null>(null);
  const waiting = waitingOne(work);
  const working = work.some(isWorking);
  const wait = game.playable ? undefined : m.gameFirstWait();
  // One box at a time: is it fun, play it, answer the helper, wait for it, or start it.
  const at = play.played
    ? "fun"
    : play.can
      ? "play"
      : waiting
        ? "waiting"
        : working
          ? "helpers"
          : "first";
  return (
    <>
      {at === "fun" && (
        <Now
          icon="star"
          name="fun"
          title={m.gameFunTitle()}
          mark={<YourTurn />}
          foot={
            <>
              {fun !== "change" && fun !== "no" && (
                <Button
                  size="lg"
                  pending={busy}
                  disabled={fun === null}
                  data-game-fun-go=""
                  onClick={() =>
                    void changeGame({ set: { roughGame: "yes" } }).then((saved) =>
                      saved ? finishStep("prototype", "passed") : undefined,
                    )
                  }
                >
                  {fun === null ? m.gameFunPick() : m.gameFunGo()}
                </Button>
              )}
              {play.play(false)}
            </>
          }
        >
          <Fun value={fun} onPick={setFun} />
          {fun === "change" && <SmallChange answers={{ roughGame: "change" }} />}
          {fun === "no" && <NotFun game={game} />}
        </Now>
      )}
      {at === "play" && play.now}
      {at === "waiting" && waiting && <Waiting work={waiting} foot={play.elsewhere} />}
      {at === "helpers" && <Helpers work={work} wait={wait} foot={play.elsewhere} />}
      {at === "first" && (
        <Now
          icon="brick"
          name="first"
          title={m.gameFirstTitle()}
          mark={<YourTurn />}
          foot={
            <>
              <Button
                size="lg"
                pending={busy}
                data-game-ask="roughGame"
                onClick={() => void buildFirstVersion()}
              >
                {m.gameRoughBuild()}
              </Button>
              {play.elsewhere}
            </>
          }
        >
          <CostNote repoId={game.repoId} work="first" />
        </Now>
      )}
      <StoryNote game={game} />
      <ul className="gm-game-list">
        <Row
          name="engine"
          icon="gear"
          tone={answers.engine ? "done" : "off"}
          title={m.gameEngineRow()}
          sub={answers.engine ? engineWords(answers.engine) : m.gameEngineOpen()}
          end={
            <Button
              variant="secondary"
              size="sm"
              data-game-pick-engine=""
              onClick={() => askQuestions("prototype", ["engine", "engineReady"])}
            >
              {answers.engine ? m.gameDecisionChange() : m.gameEngineChoose()}
            </Button>
          }
        />
        <WorkRows
          work={work.filter((one) =>
            at === "helpers" ? !isWorking(one) : at !== "waiting" || one !== waiting,
          )}
          wait={wait}
        />
        {at !== "play" && play.row}
        {at !== "fun" && (
          <Row
            name="fun"
            icon="star"
            tone="off"
            title={m.gameFunRow()}
            sub={m.gameFunFirst()}
            end={<Mark tone="off">{m.gameStateLater()}</Mark>}
          />
        )}
      </ul>
    </>
  );
}

function Fun({
  value,
  onPick,
}: {
  value: "yes" | "change" | "no" | null;
  onPick: (fun: "yes" | "change" | "no") => void;
}) {
  const words = { yes: m.gameFunYes, change: m.gameFunAlmost, no: m.gameFunNo };
  return (
    <fieldset className="gm-game-options gm-game-fun" data-columns="3">
      <legend className="gm-game-hidden">{m.gameFunTitle()}</legend>
      {(["yes", "change", "no"] as const).map((id) => (
        <label key={id} className="gm-game-option" data-picture="">
          <input
            type="radio"
            name="fun"
            checked={value === id}
            data-game-answer={id}
            onChange={() => onPick(id)}
          />
          <Scene blocks={FUN_PICTURES[id]} />
          <span className="gm-game-option-words">{words[id]()}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** A game that bored the person: they say what happened, and the GM finds why and shows ways out. */
function NotFun({ game }: { game: GameView }) {
  const id = useId();
  const box = `not-fun:${game.repoId}`;
  const [words, setWords] = useTyped(box);
  const talking = useTalking();
  return (
    <div className="gm-game-field">
      <label htmlFor={id}>{m.gameNotFunLabel()}</label>
      <TextBox
        id={id}
        marker="not-fun"
        rows={3}
        max={GAME_PITCH_MAX}
        hint={m.gameNotFunHint()}
        value={words}
        onChange={setWords}
        onAttach={(files) => void attachFiles(files)}
      />
      <div>
        <Button
          size="lg"
          disabled={talking || !fits(words, GAME_PITCH_MAX)}
          data-game-not-fun=""
          onClick={() =>
            void changeGame({ set: { roughGame: "change" } }).then((saved) => {
              if (!saved) return;
              keepTyped(box, "");
              askGm(
                m.gameDraftNotFun({
                  name: game.journey.name,
                  folder: folderWords(game),
                  words: words.trim() || m.gameNotFunNothing(),
                }),
              );
            })
          }
        >
          {m.gameNotFunAsk()}
        </Button>
      </div>
    </div>
  );
}

const askFor = (question: keyof typeof ASKS, game: GameView) =>
  askGm(ASKS[question].draft({ name: game.journey.name, folder: folderWords(game) }));

function AskButton({
  question,
  game,
  main,
}: {
  question: keyof typeof ASKS;
  game: GameView;
  main: boolean;
}) {
  return (
    <Button
      variant={main ? "primary" : "secondary"}
      size="lg"
      data-game-ask={question}
      onClick={() => askFor(question, game)}
    >
      {ASKS[question].button()}
    </Button>
  );
}

/** Saves an answer and ends the step. */
const settle = (step: OpenStepId, set: PathAnswers) =>
  void changeGame({ set }).then((saved) => (saved ? finishStep(step, "passed") : undefined));

function PlanPage({ game, work }: PageProps) {
  const busy = useGamePath((s) => s.busy);
  const waiting = waitingOne(work);
  const working = work.some(isWorking);
  const asked = work.length > 0;
  const ready = asked && !waiting && !working;
  const ask = <AskButton question="gamePlan" game={game} main={!asked} />;
  const settled = (
    <Button
      variant={ready ? "primary" : "secondary"}
      size="lg"
      pending={busy}
      data-game-settle="gamePlan"
      onClick={() => settle("plan", { gamePlan: "yes" })}
    >
      {m.gamePlanGo()}
    </Button>
  );
  return (
    <>
      {waiting ? (
        <Waiting work={waiting} foot={settled} />
      ) : working ? (
        <Helpers
          work={work}
          foot={
            <>
              {settled}
              {ask}
            </>
          }
        />
      ) : (
        <Now
          icon="list"
          name="plan"
          title={ready ? m.gamePlanTitle() : m.gamePlanMake()}
          sub={ready ? undefined : m.gamePlanWhy()}
          mark={<YourTurn />}
          foot={
            ready ? (
              <>
                {settled}
                {ask}
              </>
            ) : (
              <>
                {ask}
                {settled}
              </>
            )
          }
        />
      )}
      <StoryNote game={game} />
      <ConnectFirst game={game} />
      <ul className="gm-game-list">
        <WorkRows work={work.filter((one) => (waiting ? one !== waiting : !isWorking(one)))} />
      </ul>
    </>
  );
}

/** Whether the plan's parts follow each other, and why they wait now (docs/game-path.md, "Keep building"). */
function KeepBuilding({ view: { on, stop } }: { view: KeepBuildingView }) {
  const busy = useGamePath((s) => s.busy);
  const name = useId();
  const why = stop && wordedLine(saidLine(stopSaid(stop)));
  return (
    <ul className="gm-game-list">
      <Row
        name="keep-building"
        icon={why ? "arrow" : "brick"}
        tone={why ? "need" : on ? "work" : "off"}
        title={<span id={name}>{m.planPaceKeep()}</span>}
        sub={
          <span role="status" data-game-keep-why={stop?.why}>
            {why ?? m.gameKeepNote()}
          </span>
        }
        end={
          <Switch
            checked={on}
            disabled={busy}
            aria-labelledby={name}
            onChange={(keepBuilding) => void changeGame({ keepBuilding })}
          />
        }
      />
    </ul>
  );
}

function BuildPage({ game, work, all }: PageProps) {
  const busy = useGamePath((s) => s.busy);
  const play = usePlay("build", game, work);
  const waiting = waitingOne(work);
  const working = work.some(isWorking);
  const asked = work.some(({ state }) => state !== "next");
  const keeps = game.keepBuilding?.on === true;
  // The approved plan's next part, once the work it is built on is in the game.
  const next = work.find(({ state, task }) => state === "next" && task.blockedBy.length === 0);
  const round = next && (
    <Button
      size="lg"
      pending={busy}
      data-game-next-round=""
      onClick={() => void startRound(next.task.id)}
    >
      {m.gameRoundGo()}
    </Button>
  );
  // A game that was playable before the round is played after its part is built.
  // While the parts follow each other nothing asks for the person, until one of them does.
  const stop = game.keepBuilding?.stop;
  const at =
    keeps && stop && waiting
      ? "waiting"
      : keeps && (working || (next && !stop))
        ? "helpers"
        : play.played
          ? "show"
          : asked && play.can
            ? "play"
            : waiting
              ? "waiting"
              : working
                ? "helpers"
                : asked && !round
                  ? "nothing"
                  : "part";
  return (
    <>
      {at === "show" && (
        <Now
          icon="star"
          name="show"
          title={m.gameBuildTitle()}
          mark={<YourTurn />}
          foot={
            <>
              <Button
                size="lg"
                pending={busy}
                data-game-settle="gamePart"
                onClick={() => settle("build", { gamePart: "yes" })}
              >
                {m.gamePartKeep()}
              </Button>
              {play.play(false)}
              <AskButton question="gamePart" game={game} main={false} />
            </>
          }
        >
          <SmallChange />
        </Now>
      )}
      {at === "play" && play.now}
      {at === "waiting" && waiting && <Waiting work={waiting} foot={play.elsewhere} />}
      {at === "helpers" && (
        <Helpers
          work={work}
          foot={
            <>
              {keeps && (
                <Button
                  variant="secondary"
                  size="lg"
                  pending={busy}
                  data-game-keep-stop=""
                  onClick={() => void changeGame({ keepBuilding: false })}
                >
                  {m.gameKeepStopNow()}
                </Button>
              )}
              {keeps ? play.play(false) : play.elsewhere}
            </>
          }
        />
      )}
      {at === "part" && (
        <Now
          icon="brick"
          name="part"
          title={m.gameNextPart()}
          sub={next?.task.title}
          mark={<YourTurn />}
          foot={
            <>
              {round || <AskButton question="gamePart" game={game} main />}
              {!asked && play.play(false)}
              {play.elsewhere}
            </>
          }
        >
          {round && <CostNote repoId={game.repoId} work="part" />}
        </Now>
      )}
      {/* Only a plan's parts follow each other, and they stand under their plan. */}
      {game.keepBuilding && (keeps || work.some(({ task }) => task.parentId !== null)) && (
        <KeepBuilding view={game.keepBuilding} />
      )}
      {/* What was put off for this round is asked where the round is built. */}
      <PlayerNotes game={game} work={all} adding="none" onOpen={open} />
      <ul className="gm-game-list">
        <WorkRows
          work={besideNotes(work, game).filter((one) =>
            at === "helpers" ? !isWorking(one) : at !== "waiting" || one !== waiting,
          )}
          next={keeps && !game.keepBuilding?.stop ? m.gameKeepNext() : undefined}
        />
        {at !== "play" && play.row}
      </ul>
      {at === "nothing" && <div className="gm-game-foot">{play.elsewhere}</div>}
    </>
  );
}

const AFTER_WORDS = {
  part: { title: m.gameNextPart, sub: m.gameAfterPartSub },
  whole: { title: m.gameAfterWhole, sub: m.gameAfterWholeSub },
  rethink: { title: m.gameAfterRethink, sub: m.gameAfterRethinkSub },
};

function DemoPage({ game, work, all }: PageProps) {
  const { answers, round } = game.journey;
  const busy = useGamePath((s) => s.busy);
  const talking = useTalking();
  const id = useId();
  const notesBox = `demo:${game.repoId}`;
  const [notes, setNotes] = useTyped(notesBox);
  const [after, setAfter] = useState<"part" | "whole" | "rethink">("part");
  const shown = answers.demoGame === "yes" || answers.demoGame === "change";
  return (
    <>
      {shown ? (
        <Now
          icon="loop"
          name="after"
          title={m.gameAfterTitle()}
          mark={<YourTurn />}
          foot={
            <Button
              size="lg"
              pending={busy}
              data-game-next-part={after}
              onClick={() =>
                after === "rethink"
                  ? askGm(
                      m.gameDraftRethink({
                        name: game.journey.name,
                        folder: folderWords(game),
                        words: ownLines(answers.demoNotes ?? ""),
                      }),
                    )
                  : void (after === "part" ? buildNextPart() : finishStep("demo", "passed"))
              }
            >
              {after === "part"
                ? m.gameRoundStart({ number: formatNumber(round + 1) })
                : after === "rethink"
                  ? m.gameAfterRethinkGo()
                  : m.gameGoOn({ step: STEP_WORDS.polish() })}
            </Button>
          }
        >
          <fieldset className="gm-game-options" data-columns={round === 1 ? 3 : 2}>
            <legend className="gm-game-hidden">{m.gameAfterTitle()}</legend>
            {/* The first demo is the cheapest moment to find out that a game is not worth making. */}
            {(["part", "whole", ...(round === 1 ? (["rethink"] as const) : [])] as const).map(
              (next) => (
                <label key={next} className="gm-game-option">
                  <input
                    type="radio"
                    name="after"
                    checked={after === next}
                    data-game-answer={next}
                    onChange={() => setAfter(next)}
                  />
                  <span>{AFTER_WORDS[next].title()}</span>
                  <span className="gm-game-small">{AFTER_WORDS[next].sub()}</span>
                </label>
              ),
            )}
          </fieldset>
        </Now>
      ) : (
        <Now
          icon="people"
          name="people"
          title={<label htmlFor={id}>{m.gameDemoPeople()}</label>}
          mark={<YourTurn />}
          foot={
            <Button
              size="lg"
              pending={busy}
              disabled={!notes.trim() || !fits(notes, GAME_PITCH_MAX) || talking}
              data-game-save-demo=""
              onClick={() =>
                void changeGame({
                  set: { demoGame: "yes", demoNotes: notes.trim() },
                  // A home without the notes keeps the words as before.
                  ...(game.players ? { players: { add: notes } } : {}),
                }).then((saved) => saved && keepTyped(notesBox, ""))
              }
            >
              {m.gameDemoSave()}
            </Button>
          }
        >
          <TextBox
            id={id}
            marker="demo"
            rows={3}
            max={GAME_PITCH_MAX}
            hint={m.gameDemoHint()}
            value={notes}
            onChange={setNotes}
            onAttach={(files) => void attachFiles(files)}
          />
          {game.players && <p className="gm-game-small">{m.gameNotesHint()}</p>}
        </Now>
      )}
      <PlayerNotes game={game} work={all} adding={shown ? "folded" : "none"} onOpen={open} />
      <ul className="gm-game-list">
        <Row
          name="copy"
          icon="box"
          tone="off"
          title={m.gameDemoCopy()}
          sub={m.gameDemoCopySub()}
          end={
            <Button
              variant="secondary"
              size="sm"
              data-game-ask="demoGame"
              onClick={() => askFor("demoGame", game)}
            >
              {m.gameDemoPrepare()}
            </Button>
          }
        />
        <WorkRows work={besideNotes(work, game)} />
        {shown && !game.players?.length && (
          <Row
            name="people"
            icon="people"
            tone="done"
            title={m.gameDemoPeople()}
            sub={answers.demoNotes}
            end={<Mark tone="done">{m.gameDemoSaved()}</Mark>}
          />
        )}
      </ul>
    </>
  );
}

/** The person's own words beside a page's switches, kept when they say so. */
function OwnRow({ id, game }: { id: "comfort" | "stores"; game: GameView }) {
  const saved = game.journey.own[id] ?? "";
  const box = ownBox(game, id);
  const [words, setWords] = useTyped(box, saved);
  const busy = useGamePath((s) => s.busy);
  const changed = words.trim() !== saved;
  return (
    <>
      <OwnAnswer
        value={words}
        max={GAME_PITCH_MAX}
        onChange={setWords}
        onAttach={(files) => void attachFiles(files)}
      />
      {changed && (
        <div>
          <Button
            variant="secondary"
            pending={busy}
            disabled={!fits(words, GAME_PITCH_MAX)}
            data-own-save=""
            onClick={() =>
              void changeGame({ own: { [id]: words.trim() || null } }).then(
                (saved) => saved && keepTyped(box, ""),
              )
            }
          >
            {m.gameOwnSave()}
          </Button>
        </div>
      )}
    </>
  );
}

function PolishPage({ game, work }: PageProps) {
  const comfort = game.journey.answers.comfort ?? [];
  const busy = useGamePath((s) => s.busy);
  const play = usePlay("polish", game, work);
  return (
    <>
      {play.played && (
        <Now
          icon="star"
          name="whole"
          title={m.gamePolishTitle()}
          mark={<YourTurn />}
          foot={
            <>
              <Button
                size="lg"
                pending={busy}
                data-game-settle="wholeGame"
                onClick={() => settle("polish", { wholeGame: "yes" })}
              >
                {m.gamePolishGo()}
              </Button>
              {play.play(false)}
              <AskButton question="wholeGame" game={game} main={false} />
            </>
          }
        >
          <SmallChange />
        </Now>
      )}
      <Now
        icon="people"
        name="comfort"
        tone={play.played ? "off" : "need"}
        title={m.gameComfortTitle()}
        mark={!play.played && <YourTurn />}
        foot={
          !play.played && (
            <>
              {play.play(true)}
              <AskButton question="wholeGame" game={game} main={!play.can} />
              {play.elsewhere}
            </>
          )
        }
      >
        <ul className="gm-now-switches">
          {COMFORTS.map((id) => (
            <li key={id}>
              <Switch
                checked={comfort.includes(id)}
                disabled={busy}
                label={COMFORT_WORDS[id]()}
                onChange={(on) =>
                  void changeGame({
                    set: {
                      comfort: COMFORTS.filter((one) => (one === id ? on : comfort.includes(one))),
                    },
                  })
                }
              />
            </li>
          ))}
        </ul>
        <OwnRow id="comfort" game={game} />
      </Now>
      <ul className="gm-game-list">
        <WorkRows work={work} />
        {(play.played || !play.can) && play.row}
      </ul>
    </>
  );
}

function ReleasePage({ game, work }: PageProps) {
  const { answers } = game.journey;
  const busy = useGamePath((s) => s.busy);
  const stores = answers.stores ?? [];
  const safe = answers.safe ?? [];
  const left = SAFE.length - safe.length;
  return (
    <>
      <Now
        icon="tag"
        name="stores"
        title={m.gameStoresTitle()}
        sub={m.gameYouPublish()}
        mark={<YourTurn />}
        foot={
          <>
            <AskButton question="released" game={game} main />
            <Button
              variant="secondary"
              size="lg"
              pending={busy}
              data-game-settle="released"
              onClick={() => settle("release", { released: "yes" })}
            >
              {m.gameReleasedSay()}
            </Button>
          </>
        }
      >
        <fieldset className="gm-game-options" data-columns="3" aria-label={m.gameStoresTitle()}>
          {STORES.map((id) => (
            <label key={id} className="gm-game-option" data-low="">
              <input
                type="checkbox"
                checked={stores.includes(id)}
                disabled={busy}
                data-game-answer={id}
                onChange={() =>
                  void changeGame({
                    set: { stores: STORES.filter((one) => (one === id) !== stores.includes(one)) },
                  })
                }
              />
              <span>{storeWord(id)}</span>
            </label>
          ))}
        </fieldset>
        <OwnRow id="stores" game={game} />
      </Now>
      <StoreGuides game={game} />
      <Now
        icon="list"
        name="safe"
        tone={left > 0 ? "off" : "done"}
        title={m.gameReadyFirst()}
        sub={left > 0 && m.gameSafeLeft({ count: formatNumber(left) })}
        foot={left > 0 && <AskButton question="safe" game={game} main={false} />}
      >
        <ul className="gm-now-switches">
          {SAFE.map((id) => (
            <li key={id}>
              <Switch
                checked={safe.includes(id)}
                disabled={busy}
                label={SAFE_WORDS[id]()}
                onChange={(on) =>
                  void changeGame({
                    set: { safe: SAFE.filter((one) => (one === id ? on : safe.includes(one))) },
                  })
                }
              />
            </li>
          ))}
        </ul>
      </Now>
      <ul className="gm-game-list">
        <WorkRows work={work} />
      </ul>
    </>
  );
}

function LivePage({ game, work, all }: PageProps) {
  const { folder, journey, ownPages, kept } = game;
  const busy = useGamePath((s) => s.busy);
  return (
    <>
      <Now
        icon="people"
        name="live"
        title={m.gameLiveTitle()}
        mark={<YourTurn />}
        foot={
          <>
            <Button
              size="lg"
              pending={busy}
              data-game-next-part="part"
              onClick={() => void buildNextPart()}
            >
              {m.gameLiveNewPart()}
            </Button>
            <Button variant="secondary" size="lg" data-game-another="" onClick={startAnother}>
              {m.gameAnother()}
            </Button>
          </>
        }
      >
        <div className="gm-game-options" data-columns="2">
          {LIVE_ASKS.map(({ id, button, draft }) => (
            <button
              key={id}
              type="button"
              className="gm-game-option"
              data-game-ask={id}
              onClick={() => askGm(draft({ name: journey.name, folder: folderWords(game) }))}
            >
              {button()}
            </button>
          ))}
        </div>
        <SmallChange />
      </Now>
      <PlayerNotes game={game} work={all} adding="open" gathers onOpen={open}>
        <div>
          <Button
            variant="secondary"
            data-game-ask={SORT_NOTES.id}
            onClick={() =>
              askGm(SORT_NOTES.draft({ name: journey.name, folder: folderWords(game) }))
            }
          >
            {SORT_NOTES.button()}
          </Button>
        </div>
      </PlayerNotes>
      <StoreUpdates game={game} />
      <ul className="gm-game-list">
        <WorkRows work={besideNotes(work, game)} />
      </ul>
      <details className="gm-game-more">
        <summary>{m.gameFilesWhere()}</summary>
        <p className="gm-game-small">{m.gameFilesAt({ folder })}</p>
        {ownPages.length > 0 && (
          <p className="gm-game-small">{m.gameOwnPages({ pages: ownPages.join(", ") })}</p>
        )}
        {!kept && <p className="gm-game-small">{m.gameNotKept()}</p>}
      </details>
    </>
  );
}

/** Questions the step's page asks in its own way. */
const ON_PAGE: readonly QuestionId[] = [
  "pictures",
  "roughGame",
  "gamePlan",
  "gamePart",
  "demoGame",
  "wholeGame",
  "comfort",
  "stores",
  "safe",
  "released",
];

/** The engine has a row of its own on the Prototype step. */
const ENGINE: readonly QuestionId[] = ["engine", "engineReady"];

/**
 * What was chosen on this step, open on its page: each answer with its
 * Change, and under them what the GM decides until the person does
 * (docs/game-path.md, "Your choices stand open").
 */
function Answers({ step, game }: { step: OpenStepId; game: GameView }) {
  const { answers } = game.journey;
  const questions = questionsOf(step, answers).filter(
    (id) => !ON_PAGE.includes(id) && !(step === "prototype" && ENGINE.includes(id)),
  );
  const said = (id: QuestionId) => saidWords(id, game.journey);
  const open = questions.filter((id) => said(id) === null);
  const rows = [
    ...(step !== "idea" && answers.pitch
      ? [
          {
            id: "pitch" as const,
            words: answers.pitch,
            change: () => askQuestions("idea", ["pitch"]),
          },
        ]
      : []),
    ...questions.flatMap((id) => {
      const words = said(id);
      return words === null ? [] : [{ id, words, change: () => askQuestions(step, [id]) }];
    }),
  ];
  if (rows.length + open.length === 0) return null;
  return (
    <section className="gm-game-answers" aria-label={m.gameAnswersTitle()} data-game-answers="">
      {rows.length > 0 && (
        <ul className="gm-game-list">
          {rows.map(({ id, words, change }) => {
            const title = titleOf(id, answers);
            return (
              <li key={id} className="gm-game-answer" data-game-said={id}>
                <span>
                  <small>{title}</small>
                  <b>{words}</b>
                </span>
                <Button
                  variant="secondary"
                  size="sm"
                  aria-label={m.gameDecisionChangeLabel({ decision: title })}
                  onClick={change}
                >
                  {m.gameDecisionChange()}
                </Button>
              </li>
            );
          })}
        </ul>
      )}
      {open.length > 0 && (
        <div className="gm-game-open" data-game-open-questions="">
          <p className="gm-game-small">{m.gameAnswersOpen()}</p>
          <div>
            {open.map((id) => (
              <Button
                key={id}
                variant="secondary"
                size="sm"
                data-game-decide={id}
                onClick={() => askQuestions(step, [id])}
              >
                {titleOf(id, answers)}
              </Button>
            ))}
          </div>
          {open.length > 1 && (
            <div>
              <Button
                variant="ghost"
                size="sm"
                data-game-more-questions=""
                onClick={() => askQuestions(step, open)}
              >
                {m.gameAnswersAll()}
              </Button>
            </div>
          )}
        </div>
      )}
    </section>
  );
}

const titleOf = (id: QuestionId, { engine }: PathAnswers) =>
  id === "engineReady" && engine
    ? m.gameReadyTitle({ engine: engineWords(engine) })
    : QUESTION_WORDS[id].title();
