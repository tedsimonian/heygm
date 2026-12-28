import { COMFORTS, GAME_PITCH_MAX, type PathAnswers, SAFE, STORES } from "@shared/game/answers";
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
  tellsStory,
} from "@shared/game/path";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useEffect, useId, useState } from "react";
import { useShellStore } from "../app/store";
import { Button, Switch } from "../design";
import { isView } from "../devices/viewWords";
import { openTask } from "../plugins/point/openTask";
import { openStory } from "../story/openStory";
import { FileChips, gamePicture, readFiles, useFilePicker } from "./addedFiles";
import type { HeadingRef } from "./GamePath";
import {
  askGm,
  askQuestions,
  attachFiles,
  buildFirstVersion,
  buildNextPart,
  changeGame,
  finishStep,
  openDecisions,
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
  STEP_WORDS,
  saidWords,
  storeWord,
} from "./gameWords";
import { OwnAnswer } from "./OwnAnswer";
import { folderWords } from "./Question";
import { SmallChange } from "./SmallChange";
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

type PageProps = { game: GameView; work: readonly GameWork[] };

/**
 * One step's own page (docs/game-path.md, "A step's page"): what it is for,
 * the real work in it, and one yellow button for the next thing. A question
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
  const all = useGameWork(game.repoId);
  const here = step === journey.step;
  const state = stateOf(journey, step);
  // What there is to play changes with the work, so the game is read again after it.
  const news = all?.map(({ task, state }) => `${task.id}${state}`).join(" ");
  useEffect(() => {
    if (news !== undefined) void readGameAgain();
  }, [news]);
  const work = (all ?? []).filter(
    (one) =>
      one.state === "you" ||
      (here &&
        (step === "build"
          ? // A plan's parts were filed before this step began, so what counts is what is not over yet.
            one.state !== "finished" || (one.task.closedAt ?? 0) >= startOf(step, game)
          : one.state !== "next" && one.task.createdAt >= startOf(step, game))),
  );
  return (
    <>
      <h1 ref={heading} tabIndex={-1} className="fm-game-title">
        {STEP_WORDS[step]()}
      </h1>
      <p className="fm-game-why">{LINES[step]()}</p>
      {here || step === "idea" ? (
        <Page step={step} game={game} work={work.slice(-6)} />
      ) : (
        <Elsewhere step={step} state={state} />
      )}
      {isOpenStep(step) && (here || state !== "not-started") && (
        <Answers step={step} game={game} open={step === "idea"} />
      )}
      {here && isOpenStep(step) && step !== "idea" && (
        <div>
          <Button
            variant="ghost"
            data-game-skip-step=""
            onClick={() => void finishStep(step, "skipped")}
          >
            {m.gameSkipStep()}
          </Button>
        </div>
      )}
    </>
  );
}

/** When the person came to a step: the last time another one was finished, or its own new round began. */
function startOf(step: PathStepId, { journey }: GameView): number {
  const ends = Object.entries(journey.steps).flatMap(([id, record]) =>
    record?.at && (id !== step || record.state === "active") ? [Date.parse(record.at)] : [],
  );
  return Math.max(0, ...ends);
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

/** A step the person is not in: how it stands, and a way to work on it. */
function Elsewhere({ step, state }: { step: PathStepId; state: ReturnType<typeof stateOf> }) {
  const before = PATH_STEPS[PATH_STEPS.indexOf(step) - 1] ?? "idea";
  const later = state === "not-started";
  const words = {
    "not-started": m.gameLaterAfter({ step: STEP_WORDS[before]() }),
    active: m.gameStateOpen(),
    passed: m.gameStateDone(),
    skipped: m.gameStateSkipped(),
    "needs-a-look": m.gameLookAgain(),
    said: m.gameSaidWhy(),
  };
  return (
    <>
      <p className="fm-game-line" data-game-stands={state}>
        <Lamp tone={state === "passed" ? "done" : state === "needs-a-look" ? "need" : "off"} />
        {words[state]}
      </p>
      <div>
        <Button
          variant="secondary"
          data-game-open-step=""
          onClick={() => void changeGame({ step: { id: step, to: "active" } })}
        >
          {later ? m.gameOpenNow() : m.gameOpenAgain()}
        </Button>
      </div>
    </>
  );
}

type Tone = "done" | "need" | "work" | "off";
const Lamp = ({ tone }: { tone: Tone }) => <i className="fm-game-lamp" data-tone={tone} />;

function Row({
  tone,
  title,
  sub,
  end,
  name,
}: {
  tone: Tone;
  title: ReactNode;
  sub?: ReactNode;
  end?: ReactNode;
  name?: string;
}) {
  return (
    <li className="fm-game-todo" data-tone={tone} data-game-row={name}>
      <Lamp tone={tone} />
      <span>
        <b>{title}</b>
        {sub && <small>{sub}</small>}
      </span>
      <span className="fm-game-todo-end">{end}</span>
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

/** The real work on the game, each piece opened by its own button. `wait` says what a running one does. */
function WorkRows({ work, wait }: { work: readonly GameWork[]; wait?: string }) {
  return work.map(({ task, state, apart }) => (
    <li
      key={task.id}
      className="fm-game-todo"
      data-tone={apart ? "off" : TONES[state]}
      data-game-work={state}
      data-game-apart={apart}
    >
      <Lamp tone={apart ? "off" : TONES[state]} />
      <span>
        <b>{task.title}</b>
        {state === "working" && wait && <small>{wait}</small>}
      </span>
      <span className="fm-game-todo-end">
        {apart === "left"
          ? m.shellWorkLeftOut()
          : apart
            ? m.shellWorkNotJoined()
            : STATE_WORDS[state]()}
        <Button
          variant="ghost"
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

/** The row that says whether the step's game was played, and the buttons that play it. */
function usePlay(step: PathStepId, game: GameView, work: readonly GameWork[]) {
  const busy = useGamePath((s) => s.busy);
  // The game opens on the computer HeyGM runs on, so a window onto another one cannot start it.
  const view = useShellStore((s) => isView(s.thisMac));
  const played = game.journey.played[step];
  const can = game.playable === true && !view;
  const playedWords =
    played?.how === "elsewhere" ? m.gamePlayedElsewhere() : played ? m.gamePlayedHere() : null;
  const changing = can && !played && work.some(({ state }) => state === "working");
  const row = (
    <Row
      name="play"
      tone={played ? "done" : can && !changing ? "need" : "off"}
      title={m.gamePlayRow()}
      sub={
        played
          ? undefined
          : view
            ? m.gamePlayOther()
            : changing
              ? m.gamePlayBefore()
              : can
                ? undefined
                : m.gamePlayNothing()
      }
      end={playedWords ?? (changing ? undefined : can ? m.gameWorkYou() : m.gameStateLater())}
    />
  );
  const play = (main: boolean) =>
    can && (
      <Button
        variant={main ? "primary" : "ghost"}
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
      variant="ghost"
      size="lg"
      disabled={busy}
      data-game-played-elsewhere=""
      onClick={() => void changeGame({ played: { step, how: "elsewhere" } })}
    >
      {m.gamePlayedSay()}
    </Button>
  );
  return { played: played !== undefined, can, row, play, elsewhere };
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
    <div className="fm-game-row">
      <p className="fm-game-why">{m.gameStoryWhy()}</p>
      <Button variant="secondary" data-game-story="" onClick={() => openStory(game.repoId)}>
        {m.gameStoryOpen()}
      </Button>
    </div>
  );
}

function IdeaPage({ game }: PageProps) {
  const { journey } = game;
  const busy = useGamePath((s) => s.busy);
  const waits = journey.step === "idea";
  return (
    <>
      <GameName key={journey.name} name={journey.name} />
      {journey.answers.pitch && (
        <blockquote className="fm-start-quote">{journey.answers.pitch}</blockquote>
      )}
      <GameFiles game={game} />
      <div className="fm-game-foot">
        {waits && (
          <Button
            size="lg"
            pending={busy}
            data-game-ask="roughGame"
            onClick={() =>
              journey.answers.pitch || journey.pictures.length > 0
                ? void changeGame({ step: { id: "idea", to: "passed" } }).then((saved) =>
                    saved ? buildFirstVersion() : undefined,
                  )
                : askQuestions("idea", ["pitch"])
            }
          >
            {journey.answers.pitch || journey.pictures.length > 0
              ? m.gameRoughBuild()
              : m.gameTellIdea()}
          </Button>
        )}
        <Button variant="secondary" size="lg" data-game-decisions="" onClick={openDecisions}>
          {m.gameDecisionsShow()}
        </Button>
      </div>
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
      className="fm-game-form fm-game-namer"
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
    <section className="fm-game-memory">
      <h2 className="fm-game-subtitle">{m.gameFilesTitle()}</h2>
      <FileChips
        files={pictures.map(({ file, mine }) => ({
          id: file,
          name: file,
          picture: shown[file],
          ...(mine ? { note: m.gamePictureMine() } : {}),
        }))}
        onRemove={(file) => void changeGame({ removePicture: file })}
      />
      <p className="fm-game-small">{view ? m.gamePicturesElsewhere() : m.gameAttachWhy()}</p>
      {!view && (
        <div>
          {picker.input}
          <Button variant="secondary" data-game-attach="" onClick={picker.open}>
            {m.gameAttach()}
          </Button>
        </div>
      )}
      {problem && (
        <p role="alert" className="fm-game-error">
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
  return (
    <>
      <StoryNote game={game} />
      <ul className="fm-game-list">
        <Row
          name="engine"
          tone={answers.engine ? "done" : "off"}
          title={m.gameEngineRow()}
          sub={answers.engine ? engineWords(answers.engine) : m.gameEngineOpen()}
          end={
            <Button
              variant="secondary"
              data-game-pick-engine=""
              onClick={() => askQuestions("prototype", ["engine", "engineReady"])}
            >
              {answers.engine ? m.gameDecisionChange() : m.gameEngineChoose()}
            </Button>
          }
        />
        <WorkRows work={work} wait={game.playable ? undefined : m.gameFirstWait()} />
        {play.row}
        <Row
          name="fun"
          tone={play.played ? "need" : "off"}
          title={m.gameFunRow()}
          sub={play.played ? undefined : m.gameFunFirst()}
          end={play.played ? m.gameWorkYou() : m.gameStateLater()}
        />
      </ul>
      {play.played ? (
        <>
          <Fun value={fun} onPick={setFun} />
          {fun === "change" && <SmallChange answers={{ roughGame: "change" }} />}
          {fun === "no" && <NotFun game={game} />}
          <div className="fm-game-foot">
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
          </div>
        </>
      ) : (
        <div className="fm-game-foot">
          {play.play(true) ||
            (waiting ? (
              <AnswerWork work={waiting} />
            ) : (
              work.every(({ state }) => state === "finished") && (
                <Button
                  size="lg"
                  pending={busy}
                  data-game-ask="roughGame"
                  onClick={() => void buildFirstVersion()}
                >
                  {m.gameRoughBuild()}
                </Button>
              )
            ))}
          {play.elsewhere}
        </div>
      )}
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
    <fieldset className="fm-game-options fm-game-fun" data-columns="3">
      <legend className="fm-game-subtitle">{m.gameFunTitle()}</legend>
      {(["yes", "change", "no"] as const).map((id) => (
        <label key={id} className="fm-game-option" data-picture="">
          <input
            type="radio"
            name="fun"
            checked={value === id}
            data-game-answer={id}
            onChange={() => onPick(id)}
          />
          <Scene blocks={FUN_PICTURES[id]} />
          <span className="fm-game-option-words">{words[id]()}</span>
        </label>
      ))}
    </fieldset>
  );
}

/** A game that bored the person: they say what happened, and the GM finds why and shows ways out. */
function NotFun({ game }: { game: GameView }) {
  const id = useId();
  const [words, setWords] = useState("");
  const talking = useTalking();
  return (
    <div className="fm-game-field">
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
              if (saved)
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
  const asked = work.length > 0;
  return (
    <>
      <StoryNote game={game} />
      {asked && (
        <ul className="fm-game-list">
          <WorkRows work={work} />
        </ul>
      )}
      <div className="fm-game-foot">
        {waiting ? (
          <AnswerWork work={waiting} />
        ) : (
          <AskButton question="gamePlan" game={game} main={!asked} />
        )}
        <Button
          variant={asked && !waiting ? "primary" : "secondary"}
          size="lg"
          pending={busy}
          data-game-settle="gamePlan"
          onClick={() => settle("plan", { gamePlan: "yes" })}
        >
          {m.gamePlanGo()}
        </Button>
      </div>
    </>
  );
}

function BuildPage({ game, work }: PageProps) {
  const busy = useGamePath((s) => s.busy);
  const play = usePlay("build", game, work);
  const waiting = waitingOne(work);
  const asked = work.some(({ state }) => state !== "next");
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
  return (
    <>
      <ul className="fm-game-list">
        <WorkRows work={work} />
        {play.row}
      </ul>
      {play.played ? (
        <>
          <div className="fm-game-foot">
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
          </div>
          <SmallChange />
        </>
      ) : (
        <div className="fm-game-foot">
          {/* A game that was playable before the round is played after its part is built. */}
          {asked ? (
            play.play(true) ||
            (waiting && <AnswerWork work={waiting} />) ||
            (!work.some(({ state }) => state === "working") && round)
          ) : (
            <>
              {round || <AskButton question="gamePart" game={game} main />}
              {play.play(false)}
            </>
          )}
          {play.elsewhere}
        </div>
      )}
    </>
  );
}

function DemoPage({ game, work }: PageProps) {
  const { answers, round } = game.journey;
  const busy = useGamePath((s) => s.busy);
  const talking = useTalking();
  const id = useId();
  const [notes, setNotes] = useState("");
  const [after, setAfter] = useState<"part" | "whole">("part");
  const shown = answers.demoGame === "yes" || answers.demoGame === "change";
  return (
    <>
      <ul className="fm-game-list">
        <Row
          name="copy"
          tone="off"
          title={m.gameDemoCopy()}
          sub={m.gameDemoCopySub()}
          end={
            <Button
              variant="secondary"
              data-game-ask="demoGame"
              onClick={() => askFor("demoGame", game)}
            >
              {m.gameDemoPrepare()}
            </Button>
          }
        />
        <WorkRows work={work} />
        <Row
          name="people"
          tone={shown ? "done" : "need"}
          title={m.gameDemoPeople()}
          sub={shown ? answers.demoNotes : undefined}
          end={shown ? m.gameDemoSaved() : m.gameWorkYou()}
        />
      </ul>
      {shown ? (
        <>
          <fieldset className="fm-game-options" data-columns="2">
            <legend className="fm-game-subtitle">{m.gameAfterTitle()}</legend>
            {(["part", "whole"] as const).map((next) => (
              <label key={next} className="fm-game-option">
                <input
                  type="radio"
                  name="after"
                  checked={after === next}
                  data-game-answer={next}
                  onChange={() => setAfter(next)}
                />
                <span>{next === "part" ? m.gameNextPart() : m.gameAfterWhole()}</span>
                <span className="fm-game-small">
                  {next === "part" ? m.gameAfterPartSub() : m.gameAfterWholeSub()}
                </span>
              </label>
            ))}
          </fieldset>
          <div className="fm-game-foot">
            <Button
              size="lg"
              pending={busy}
              data-game-next-part={after}
              onClick={() =>
                void (after === "part" ? buildNextPart() : finishStep("demo", "passed"))
              }
            >
              {after === "part"
                ? m.gameRoundStart({ number: formatNumber(round + 1) })
                : m.gameGoOn({ step: STEP_WORDS.polish() })}
            </Button>
          </div>
        </>
      ) : (
        <div className="fm-game-field">
          <label htmlFor={id}>{m.gameDemoPeople()}</label>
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
          <div>
            <Button
              size="lg"
              pending={busy}
              disabled={!notes.trim() || !fits(notes, GAME_PITCH_MAX) || talking}
              data-game-save-demo=""
              onClick={() => void changeGame({ set: { demoGame: "yes", demoNotes: notes.trim() } })}
            >
              {m.gameDemoSave()}
            </Button>
          </div>
        </div>
      )}
    </>
  );
}

/** The person's own words beside a page's switches, kept when they say so. */
function OwnRow({ id, game }: { id: "comfort" | "stores"; game: GameView }) {
  const saved = game.journey.own[id] ?? "";
  const [words, setWords] = useState(saved);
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
            onClick={() => void changeGame({ own: { [id]: words.trim() || null } })}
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
      <h2 className="fm-game-subtitle">{m.gameComfortTitle()}</h2>
      <ul className="fm-game-list">
        {COMFORTS.map((id) => (
          <li key={id} className="fm-game-switch">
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
      <ul className="fm-game-list">
        <WorkRows work={work} />
        {play.row}
      </ul>
      <div className="fm-game-foot">
        {play.played ? (
          <Button
            size="lg"
            pending={busy}
            data-game-settle="wholeGame"
            onClick={() => settle("polish", { wholeGame: "yes" })}
          >
            {m.gamePolishGo()}
          </Button>
        ) : (
          play.play(true)
        )}
        <AskButton question="wholeGame" game={game} main={!play.can && !play.played} />
        {play.played && play.play(false)}
        {play.elsewhere}
      </div>
      {play.played && <SmallChange />}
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
      <h2 className="fm-game-subtitle">{m.gameStoresTitle()}</h2>
      <fieldset className="fm-game-options" data-columns="3" aria-label={m.gameStoresTitle()}>
        {STORES.map((id) => (
          <label key={id} className="fm-game-option" data-low="">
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
      <h2 className="fm-game-subtitle">{m.gameReadyFirst()}</h2>
      <ul className="fm-game-list">
        {SAFE.map((id) => (
          <li key={id} className="fm-game-switch">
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
        <WorkRows work={work} />
      </ul>
      {left > 0 && <p className="fm-game-small">{m.gameSafeLeft({ count: formatNumber(left) })}</p>}
      <div className="fm-game-foot">
        <AskButton question="released" game={game} main />
        {left > 0 && <AskButton question="safe" game={game} main={false} />}
        <Button
          variant="secondary"
          size="lg"
          pending={busy}
          data-game-settle="released"
          onClick={() => settle("release", { released: "yes" })}
        >
          {m.gameReleasedSay()}
        </Button>
      </div>
      <p className="fm-game-small">{m.gameYouPublish()}</p>
    </>
  );
}

function LivePage({ game, work }: PageProps) {
  const { folder, journey, ownPages, kept } = game;
  const busy = useGamePath((s) => s.busy);
  return (
    <>
      {work.length > 0 && (
        <ul className="fm-game-list">
          <WorkRows work={work} />
        </ul>
      )}
      <div className="fm-game-options" data-columns="3">
        {LIVE_ASKS.map(({ id, button, draft }) => (
          <button
            key={id}
            type="button"
            className="fm-game-option"
            data-game-ask={id}
            onClick={() => askGm(draft({ name: journey.name, folder: folderWords(game) }))}
          >
            {button()}
          </button>
        ))}
      </div>
      <SmallChange />
      <div className="fm-game-foot">
        <Button
          size="lg"
          pending={busy}
          data-game-next-part="part"
          onClick={() => void buildNextPart()}
        >
          {m.gameLiveNewPart()}
        </Button>
        <Button variant="ghost" size="lg" data-game-another="" onClick={startAnother}>
          {m.gameAnother()}
        </Button>
      </div>
      <details className="fm-game-more">
        <summary>{m.gameFilesWhere()}</summary>
        <p className="fm-game-small">{m.gameFilesAt({ folder })}</p>
        {ownPages.length > 0 && (
          <p className="fm-game-small">{m.gameOwnPages({ pages: ownPages.join(", ") })}</p>
        )}
        {!kept && <p className="fm-game-small">{m.gameNotKept()}</p>}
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

/** Every other question of the step, with its answer and a way to change it. */
function Answers({ step, game, open }: { step: OpenStepId; game: GameView; open: boolean }) {
  const { answers } = game.journey;
  const questions = questionsOf(step, answers).filter((id) => !ON_PAGE.includes(id));
  if (questions.length === 0) return null;
  const said = (id: QuestionId) => saidWords(id, game.journey);
  const unsaid = questions.filter((id) => said(id) === null);
  return (
    <details className="fm-game-more" open={open} data-game-answers="">
      <summary>{m.gameAnswersTitle()}</summary>
      <ul className="fm-game-list">
        {step !== "idea" && answers.pitch && (
          <li className="fm-game-answer" data-game-said="pitch">
            <span>
              <small>{titleOf("pitch", answers)}</small>
              <b>{answers.pitch}</b>
            </span>
            <Button
              variant="ghost"
              size="sm"
              aria-label={m.gameDecisionChangeLabel({ decision: titleOf("pitch", answers) })}
              onClick={() => askQuestions("idea", ["pitch"])}
            >
              {m.gameDecisionChange()}
            </Button>
          </li>
        )}
        {questions
          .filter((id) => said(id) !== null)
          .map((id) => {
            const title = titleOf(id, answers);
            return (
              <li key={id} className="fm-game-answer" data-game-said={id}>
                <span>
                  <small>{title}</small>
                  <b>{said(id)}</b>
                </span>
                <Button
                  variant="ghost"
                  size="sm"
                  aria-label={m.gameDecisionChangeLabel({ decision: title })}
                  onClick={() => askQuestions(step, [id])}
                >
                  {m.gameDecisionChange()}
                </Button>
              </li>
            );
          })}
      </ul>
      {unsaid.length > 0 && (
        <div>
          <Button
            variant="secondary"
            data-game-more-questions=""
            onClick={() => askQuestions(step, unsaid)}
          >
            {m.gameAnswersMore({ count: formatNumber(unsaid.length) })}
          </Button>
        </div>
      )}
    </details>
  );
}

const titleOf = (id: QuestionId, { engine }: PathAnswers) =>
  id === "engineReady" && engine
    ? m.gameReadyTitle({ engine: engineWords(engine) })
    : QUESTION_WORDS[id].title();
