import type { EngineChoice, PathAnswers } from "@shared/game/answers";
import type { GameDecision, GameNotebookView } from "@shared/game/notebook";
import type { GameMemory, GameMemoryChange } from "@shared/game/pastChoices";
import {
  type GameListing,
  type GameStart,
  type GameView,
  gameFolderName,
  isOpenStep,
  type Journey,
  OPEN_STEPS,
  type OpenStepId,
  type PathChange,
  type PathStepId,
  type QuestionId,
  questionsOf,
  stateOf,
} from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { create } from "zustand";
import { pickProjectFolder } from "../app/projectFolder";
import { useShellStore } from "../app/store";
import { openTask } from "../plugins/point/openTask";
import type { Idea } from "./IdeaBox";

/** Where in a step the window stands: a question, or the step's end. */
export type PathPlace = { step: PathStepId; question: QuestionId | null };

export type GamePathState = {
  /** Kept until its game starts, so leaving the screen never loses an idea. */
  newGame: NewGame;
  /** The games with a path, null until read. */
  games: GameListing[] | null;
  /** What the person asked to remember; null until read, and from a home that keeps none. */
  memory: GameMemory | null;
  /** The game that is open, null on the first screen. */
  game: GameView | null;
  place: PathPlace;
  /** What is shown in place of the question: the map of all the steps, or the game's decisions. */
  over: "map" | "decisions" | null;
  /** The open game's decisions, null until read. */
  notebook: GameNotebookView | null;
  /** A change is on its way; the screen's buttons wait for it. */
  busy: boolean;
  error: string | null;
};

/** What the person has written on the first screen for a game not started yet. */
type NewGame = { idea: Idea; files: string[]; name: string };
export const NO_NEW_GAME: NewGame = { idea: { text: "" }, files: [], name: "" };

export const useGamePath = create<GamePathState>()(() => ({
  newGame: NO_NEW_GAME,
  games: null,
  memory: null,
  game: null,
  place: { step: "idea", question: null },
  over: null,
  notebook: null,
  busy: false,
  error: null,
}));

const { getState: read, setState: set } = useGamePath;

const refusal = (caught: unknown, fallback: string) =>
  caught instanceof Error && caught.message ? caught.message : fallback;

/** One request at a time: a second press while one runs does nothing. */
async function run<T>(fallback: string, ask: () => Promise<T>): Promise<T | null> {
  if (read().busy) return null;
  set({ busy: true, error: null });
  try {
    return await ask();
  } catch (caught) {
    set({ error: refusal(caught, fallback) });
    return null;
  } finally {
    set({ busy: false });
  }
}

export const writeNewGame = (change: Partial<NewGame>): void =>
  set({ newGame: { ...read().newGame, ...change } });

/** Opens the path: at the game last open here, or the first screen. */
export function openGamePath(): void {
  useShellStore.getState().setView("game");
  void readGames();
}

/** Opens one step of the open game, as the map's cartridges do. */
export function openGameStep(step: PathStepId): void {
  useShellStore.getState().setView("game");
  const { game } = read();
  if (game) goTo(step, firstQuestion(step, game));
}

/** A step with questions, or a later one the person has reached. */
export const canOpenStep = (step: PathStepId, journey: Pick<Journey, "steps">): boolean =>
  isOpenStep(step) || stateOf(journey, step) !== "not-started";

export const openMap = (): void => set({ over: "map", error: null });
export const closeOver = (): void => set({ over: null, error: null });

export function openDecisions(): void {
  set({ over: "decisions", notebook: null, error: null });
  void readDecisions();
}

async function readDecisions(): Promise<void> {
  const { game } = read();
  if (!game) return;
  try {
    const notebook = await window.heygm.game.notebook(game.repoId);
    if (read().game?.repoId === game.repoId) set({ notebook });
  } catch (caught) {
    set({ error: refusal(caught, m.gameDecisionsUnreadable()) });
  }
}

/** Changes or removes one decision; when it was not saved, the newest page is shown beside why. */
export async function decide(decision: GameDecision): Promise<boolean> {
  const { game } = read();
  if (!game) return false;
  const notebook = await run(m.gameDecisionFailed(), () =>
    window.heygm.game.decide(game.repoId, decision),
  );
  if (!notebook) {
    await readDecisions();
    return false;
  }
  if (read().game?.repoId === game.repoId) set({ notebook });
  return true;
}

export async function readGames(): Promise<void> {
  try {
    const [games, memory] = await Promise.all([
      window.heygm.game.list(),
      // Without it every question is asked as in a first game.
      window.heygm.game.memory().catch(() => null),
    ]);
    set({ games, memory });
  } catch (caught) {
    set({ games: [], error: refusal(caught, m.gameLoadFailed()) });
  }
}

export function goTo(step: PathStepId, question: QuestionId | null): void {
  set({ place: { step, question }, over: null, error: null });
}

export function showGames(): void {
  leavePath();
  set({ game: null, over: null, error: null });
  void readGames();
}

/** What is saved so far goes into the game's history as the window leaves it. */
export function leavePath(): void {
  const { game } = read();
  if (!game || game.kept) return;
  void window.heygm.game
    .change(game.repoId, { leave: true })
    .then((view) => {
      if (read().game?.repoId === view.repoId) set({ game: view });
    })
    .catch(() => {});
}

/** The first question of a step nobody has answered, or the step's end. */
function firstQuestion(step: PathStepId, { journey }: GameView): QuestionId | null {
  if (!isOpenStep(step)) return null;
  const open = questionsOf(step, journey.answers);
  if (journey.steps[step]?.state === "passed") return null;
  return open.find((id) => id !== "pictures" && journey.answers[id] === undefined) ?? null;
}

function show(game: GameView): void {
  const { step } = game.journey;
  set({ game, over: null, place: { step, question: firstQuestion(step, game) } });
}

export async function openGame(repoId: string): Promise<void> {
  const game = await run(m.gameLoadFailed(), () => window.heygm.game.open(repoId));
  if (game) show(game);
}

// A project made for a game whose path could not start is used by the next try.
let madeFor: { name: string; repoId: string } | null = null;

// The idea told on the first screen is not asked again on the way forward; Back still shows it.
let ideaTold: string | null = null;

/** Starts a game with what the first screen says; the files chosen there are copied in after it. */
export async function startGame(spec: GameStart, files: readonly string[] = []): Promise<void> {
  const { name, way } = spec;
  const game = await run(m.gameStartFailed(), async () => {
    if (way === "existing") {
      const pick = await pickProjectFolder();
      if (pick.kind === "cancelled") return null;
      if (pick.kind === "refused") throw new Error(pick.text);
      const { repo } = pick.result;
      return window.heygm.game.start(repo.id, { name: repo.name, way });
    }
    if (madeFor?.name !== name) {
      const taken = (await window.heygm.repos.list()).map((repo) => repo.name);
      const made = await window.heygm.repos.setup({
        kind: "init",
        name: gameFolderName(name, taken),
      });
      madeFor = { name, repoId: made.repo.id };
    }
    const started = await window.heygm.game.start(madeFor.repoId, spec);
    madeFor = null;
    return started;
  });
  if (!game) return;
  show(game);
  ideaTold = spec.pitch ? game.repoId : null;
  if (way === "idea") set({ newGame: NO_NEW_GAME });
  if (files.length) await attachFiles(files);
}

/** Saves a change; false when it was not saved, so the screen stays where it is. */
export async function changeGame(change: PathChange): Promise<boolean> {
  const { game } = read();
  if (!game) return false;
  const saved = await run(m.gameSaveFailed(), () => window.heygm.game.change(game.repoId, change));
  if (!saved) return false;
  if (read().game?.repoId === saved.repoId) set({ game: saved });
  return true;
}

/** Remembers or forgets choices for the next games. */
export async function changeMemory(change: GameMemoryChange): Promise<void> {
  const memory = await run(m.gameSaveFailed(), () => window.heygm.game.remember(change));
  if (memory) set({ memory });
}

/** The question after or before the one shown; the step's end after the last. */
export function step(by: 1 | -1): void {
  const { game, place } = read();
  if (!game || !isOpenStep(place.step)) return;
  const questions = questionsOf(place.step, game.journey.answers);
  const at = place.question === null ? questions.length : questions.indexOf(place.question);
  if (at + by < 0) {
    const before = previousStep(place.step);
    if (before) goTo(before, null);
    else showGames();
    return;
  }
  const told = by === 1 && questions[at + 1] === "pitch" && ideaTold === game.repoId;
  if (told) ideaTold = null;
  goTo(place.step, questions[at + (told ? 2 : by)] ?? null);
}

const previousStep = (step: OpenStepId): OpenStepId | null =>
  OPEN_STEPS[OPEN_STEPS.indexOf(step) - 1] ?? null;

export async function finishStep(id: OpenStepId, to: "passed" | "skipped"): Promise<void> {
  const before = read().game;
  if (!(await changeGame({ step: { id, to } }))) return;
  const { game } = read();
  if (!game) return;
  const { step, answers } = game.journey;
  // A step opened for the first time starts at its first question, answered in an earlier step or not.
  const fresh = isOpenStep(step) && !before?.journey.steps[step];
  goTo(step, fresh ? (questionsOf(step, answers)[0] ?? null) : firstQuestion(step, game));
}

/** After a demo or a release: the next round, back in Build. */
export async function buildNextPart(): Promise<void> {
  if (!(await changeGame({ again: true }))) return;
  const { game } = read();
  if (game) goTo(game.journey.step, firstQuestion(game.journey.step, game));
}

export async function addPicture(mine: boolean): Promise<void> {
  const { game } = read();
  if (!game) return;
  const view = await run(m.gamePictureFailed(), async () => {
    const path = await window.heygm.app.chooseFile();
    return path ? window.heygm.game.addPicture(game.repoId, path, mine) : null;
  });
  if (view && read().game?.repoId === view.repoId) set({ game: view });
}

/** Copies files into the game for the GM to look at, and answers their names there. */
export async function attachFiles(paths: readonly string[]): Promise<string[]> {
  const { game } = read();
  if (!game) return [];
  const before = game.journey.pictures.length;
  await run(m.gamePictureFailed(), async () => {
    for (const path of paths) {
      const view = await window.heygm.game.addPicture(game.repoId, path, false);
      if (read().game?.repoId === view.repoId) set({ game: view });
    }
  });
  return (read().game?.journey.pictures ?? []).slice(before).map((picture) => picture.file);
}

export async function chooseEngine(engine: EngineChoice): Promise<void> {
  if (await changeGame({ set: { engine } })) step(1);
}

/** Starts the first version at once, with no message to send, and opens its task. */
export async function buildFirstVersion(): Promise<void> {
  await startWork((repoId) => window.heygm.game.firstVersion(repoId));
}

async function startWork(ask: (repoId: string) => Promise<{ taskId: string }>): Promise<void> {
  const { game, busy } = read();
  if (!game || busy) return;
  const started = await run(m.gameStartFailed(), () => ask(game.repoId));
  if (!started) return;
  useShellStore.getState().setView("home");
  await openTask(started);
}

/** Hands a small change to a plain model at once, and opens its task. */
export async function makeSmallChange(words: string, answers?: PathAnswers): Promise<void> {
  if (answers && !(await changeGame({ set: answers }))) return;
  await startWork((repoId) => window.heygm.game.smallChange(repoId, words));
}

/** Puts a request about the game in the message box, for the person to send. */
export function askAbout(words: string): void {
  leavePath();
  const shell = useShellStore.getState();
  shell.setView("home");
  shell.beginDraft(words);
}
