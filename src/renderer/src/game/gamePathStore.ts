import type { EngineChoice, PathAnswers } from "@shared/game/answers";
import type { GameDecision, GameNotebookView } from "@shared/game/notebook";
import type { FreshAsk, FreshChoice, FreshQuestionId } from "@shared/game/ownAnswers";
import type { GameMemory, GameMemoryChange } from "@shared/game/pastChoices";
import {
  type FoundGame,
  GAME_NAME_MAX,
  type GameListing,
  type GameStart,
  type GameView,
  gameFolderName,
  isOpenStep,
  type OpenStepId,
  type PathChange,
  type PathStepId,
  type QuestionId,
  questionsOf,
} from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { create } from "zustand";
import { mainInputHeld } from "../app/composer";
import { useShellStore } from "../app/store";
import { keepTyped, typedIn } from "../app/typedWords";
import { mainDestination } from "../attachments/destinations";
import { giveFiles } from "../attachments/intake";
import type { ImageAttachment } from "../design/core/ComposerField";
import { type AddedFile, toCopy } from "./addedFiles";
import { IDEAS } from "./gameWords";
import type { Idea } from "./IdeaBox";

/**
 * Where on the path the window stands: a step's own page, or one of its
 * questions opened from there. `asked` is the questions of this visit; after
 * the last one the page is back.
 */
export type PathPlace = {
  step: PathStepId;
  question: QuestionId | null;
  asked?: readonly QuestionId[];
};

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
  /** The game's decisions are shown in place of the step's page. */
  over: "decisions" | null;
  /** The open game's decisions, null until read. */
  notebook: GameNotebookView | null;
  /** New choices thought of for a question, by game and question, so leaving it never loses them. */
  fresh: Record<string, readonly FreshChoice[]>;
  /** The question that new choices are being thought of for. */
  thinking: string | null;
  /** Why the last ask for new choices brought none, and for which question. */
  missed: { key: string; why: string } | null;
  /** A change is on its way; the screen's buttons wait for it. */
  busy: boolean;
  error: string | null;
};

/** What the person has written on the first screen for a game not started yet. */
type NewGame = {
  idea: Idea;
  files: AddedFile[];
  name: string;
  /** The app's own name for the idea `of`: null while it is being made, and no longer shown once the person changed it. */
  suggested?: { of: string; name: string | null };
};
export const NO_NEW_GAME: NewGame = { idea: { text: "" }, files: [], name: "" };

/** The box a game's idea is typed in, before the game is there (../app/typedWords.ts). */
const IDEA_BOX = "new-game";

export const useGamePath = create<GamePathState>()(() => ({
  newGame: { ...NO_NEW_GAME, idea: { text: typedIn(IDEA_BOX) } },
  games: null,
  memory: null,
  game: null,
  place: { step: "idea", question: null },
  over: null,
  notebook: null,
  fresh: {},
  thinking: null,
  missed: null,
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

useGamePath.subscribe(({ newGame: { idea } }, previous) => {
  if (idea.text !== previous.newGame.idea.text) keepTyped(IDEA_BOX, idea.text);
});

export const writeNewGame = (change: Partial<NewGame>): void =>
  set({ newGame: { ...read().newGame, ...change } });

/** The game to go on with: the one open last here, or else the one started last. */
export function currentGame(games: readonly GameListing[], open: GameView | null) {
  const usable = games.filter((game) => game.problem === null);
  return (
    usable.find((game) => game.repoId === open?.repoId) ??
    usable.toSorted((a, b) => (b.past?.startedAt ?? "").localeCompare(a.past?.startedAt ?? ""))[0]
  );
}

/** Counts the person's own moves: to a game, to the start, or about the open game. A game that opens late never undoes one. */
let moves = 0;

/** Opens the path: at the game to go on with, or at the start when there is none. */
export function openGamePath(): void {
  const move = ++moves;
  useShellStore.getState().setView("game");
  void readGames().then(() => {
    // Whoever moved on meanwhile stays where they are; only what the game holds is read again.
    if (move !== moves) return void readGameAgain();
    const { games, game } = read();
    const last = currentGame(games ?? [], game);
    if (last) void openGame(last.repoId);
  });
}

/** The start screen for one more game; the one that is open stays as it is. */
export function startAnother(): void {
  moves++;
  leavePath();
  set({ game: null, over: null, error: null });
  useShellStore.getState().setView("game");
  void readGames();
}

export const openGameStep = (step: PathStepId): void => goTo(step, null);

export const closeOver = (): void => set({ over: null, error: null });

export function openDecisions(): void {
  moves++;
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
  moves++;
  set({ place: { step, question }, over: null, error: null });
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

/** Opens questions of a step, one after another, and then its page again. */
export function askQuestions(step: OpenStepId, asked: readonly QuestionId[]): void {
  const { game } = read();
  const first = game && questionsOf(step, game.journey.answers).find((id) => asked.includes(id));
  if (!first) return;
  moves++;
  set({ place: { step, question: first, asked }, over: null, error: null });
}

export async function openGame(repoId: string): Promise<void> {
  const move = moves;
  const game = await run(m.gameLoadFailed(), () => window.heygm.game.open(repoId));
  if (!game) return;
  if (move === moves) set({ game, over: null, place: { step: game.journey.step, question: null } });
  // Moved on inside the same game: its news shows where the person is now.
  else if (read().game?.repoId === game.repoId) set({ game });
}

/** Reads the open game again, since work on it changes what there is to play. */
export async function readGameAgain(): Promise<void> {
  const { game } = read();
  if (!game) return;
  const next = await window.heygm.game.open(game.repoId).catch(() => null);
  if (next && read().game?.repoId === next.repoId && !read().busy) set({ game: next });
}

/** A longer start of an idea is a sentence about the game, and no name for it. */
const SHORT_START = { characters: 20, words: 3 };

/**
 * A name without a model: one of our ideas has its own, and an idea that opens
 * with a few words and a stop most likely opens with its name.
 */
export function nameWithoutModel(idea: string): string {
  const start =
    idea
      .trim()
      .split(/[.,!?;:\n。、，！？]/)[0]
      ?.trim() ?? "";
  const short =
    start.length <= SHORT_START.characters && start.split(/\s+/).length <= SHORT_START.words;
  return (short && start) || m.gameNameDefault();
}

/**
 * Puts a name for the idea in the sheet's box before anything starts. Each idea
 * is asked about once, and a name the person typed is never written over.
 */
export async function suggestName(): Promise<void> {
  const { idea, name, suggested } = read().newGame;
  const of = idea.text.trim();
  // With no AI the yes leads to the page that connects one, and the idea is asked about after that.
  if (suggested?.of === of || mainInputHeld(useShellStore.getState())) return;
  if (name.trim() && name !== suggested?.name) return;
  const offered = IDEAS.find(({ words }) => words() === of)?.name();
  writeNewGame({ name: "", suggested: { of, name: null } });
  const made =
    offered ??
    (of ? await window.heygm.game.name(of).catch(() => null) : null) ??
    nameWithoutModel(of);
  const now = read().newGame;
  if (now.suggested?.of !== of || now.suggested.name !== null) return;
  writeNewGame({ suggested: { of, name: made }, ...(now.name.trim() ? {} : { name: made }) });
}

// A project made for a game whose path could not start is used by the next try.
let madeFor: { name: string; repoId: string } | null = null;

/**
 * With no AI that can answer, Home asks for one. What the person was about to
 * start would only fail there, so they go to that page and their words are kept.
 */
function connectsFirst(): boolean {
  const shell = useShellStore.getState();
  if (!mainInputHeld(shell)) return false;
  shell.setView("home");
  return true;
}

/** Starts a game from the words, files and name of the start screen, and its first helper with it. */
export async function startFromIdea(): Promise<void> {
  if (connectsFirst()) return;
  const { idea, files, name: accepted } = read().newGame;
  const name = accepted.trim();
  if (!name) return;
  const pitch = idea.text.trim();
  // An idea kept from before the window closed is its words alone.
  const genre = idea.genre ?? IDEAS.find((one) => one.words() === pitch)?.genre;
  const spec: GameStart = {
    name,
    way: pitch ? "idea" : "picture",
    ...(pitch ? { pitch } : {}),
    ...(pitch && genre ? { genre } : {}),
  };
  const game = await run(m.gameStartFailed(), async () => {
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
  set({ game, over: null, newGame: NO_NEW_GAME, place: { step: "prototype", question: null } });
  await readGames();
  if (files.length) await attachFiles(files);
  const filesProblem = read().error;
  // The idea is told, so the next step is the first room, and its helper asks the rest.
  if (await changeGame({ step: { id: "idea", to: "passed" } })) await buildFirstVersion();
  if (read().error ?? filesProblem) {
    set({ error: read().error ?? filesProblem });
    useShellStore.getState().setView("game");
  }
}

/** Lets the person choose the folder of a game they have, and says what is in it. */
export async function findExisting(): Promise<{ path: string; found: FoundGame } | null> {
  return run(m.gameLookFailed(), async () => {
    const path = await window.heygm.app.chooseFolder();
    return path ? { path, found: await window.heygm.game.look(path) } : null;
  });
}

/** Copies a game on the web to this computer, and says what is in it. */
export async function fetchExisting(origin: string): Promise<{
  path: string;
  found: FoundGame;
  repoId: string;
} | null> {
  return run(m.gameLookFailed(), async () => {
    // Git's own words name commands and codes, so the person is told what to check instead.
    const { repo } = await window.heygm.repos
      .setup({ kind: "clone", origin: origin.trim() })
      .catch(() => {
        throw new Error(m.gameWebFailed());
      });
    const found = await window.heygm.game.look(repo.path);
    return { path: repo.path, found, repoId: repo.id };
  });
}

/** Adds the folder as a project and opens its path at the step the person is in. */
export async function openExisting(
  { path, found, repoId }: { path: string; found: FoundGame; repoId?: string },
  at: PathStepId,
): Promise<void> {
  const game = await run(m.gameStartFailed(), async () => {
    const id = repoId ?? (await window.heygm.repos.setup({ kind: "adopt", path })).repo.id;
    return window.heygm.game.start(id, {
      name: found.name.slice(0, GAME_NAME_MAX),
      way: "existing",
      at,
      ...(found.engine ? { engine: { kind: "listed", id: found.engine } } : {}),
    });
  });
  if (!game) return;
  set({ game, over: null, place: { step: game.journey.step, question: null } });
  useShellStore.getState().setView("game");
  void readGames();
}

/**
 * Sends the start screen's words and files to the GM, and starts no game. The
 * message says that the person only wants to talk, because an idea alone reads
 * as an ask to build it.
 */
export async function justTalk(): Promise<void> {
  if (connectsFirst()) return;
  const { idea, files } = read().newGame;
  const shell = useShellStore.getState();
  shell.setView("home");
  const before = shell.inputText;
  shell.beginDraft(m.gameDraftTalk({ words: idea.text.trim() }).trim());
  if (files.length)
    await giveFiles(
      mainDestination(
        () => null,
        () => mainInputHeld(useShellStore.getState()),
      ),
      files.map(({ file }) => file),
      window.heygm.files,
    );
  set({ newGame: NO_NEW_GAME });
  // Words that were waiting in the message box are the person's to send.
  if (!before.trim()) useShellStore.getState().submit();
}

/** A project's game, or the build of one of its tasks. A task's own `projectId` fits here, and so does a game's `repoId`. */
export type PlayWhat = { projectId: string; taskId?: string };

/**
 * Opens a game to play it, from anywhere in the app. Playing counts for the
 * step the person is in. Answers why it did not open, or null.
 */
export async function openGameToPlay({ projectId, taskId }: PlayWhat): Promise<string | null> {
  try {
    const game = await window.heygm.game.play(projectId, taskId ? { taskId } : {});
    if (game && read().game?.repoId === game.repoId) set({ game });
    return null;
  } catch (caught) {
    return refusal(caught, m.gamePlayFailed());
  }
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

/**
 * Changes a game's name at any time, open or not, and answers why it did not,
 * or null. Its project takes the new name too, while it still has the one the
 * game gave it; the folder and the task numbers stay.
 */
export async function renameGame(repoId: string, name: string): Promise<string | null> {
  const was = read().games?.find((game) => game.repoId === repoId)?.name;
  const saved = await run(m.gameSaveFailed(), () => window.heygm.game.change(repoId, { name }));
  if (!saved) {
    const why = read().error ?? m.gameSaveFailed();
    set({ error: null });
    return why;
  }
  if (read().game?.repoId === repoId) set({ game: saved });
  await readGames();
  const projects = await window.heygm.repos.list().catch(() => []);
  const project = projects.find(({ id }) => id === repoId);
  const given = was && gameFolderName(was, []);
  if (
    project &&
    given &&
    (project.name === given || /^-\d+$/.test(project.name.replace(given, "")))
  ) {
    const taken = projects.filter(({ id }) => id !== repoId).map((other) => other.name);
    // The game has its new name; a project that kept the old one is renamed in Settings.
    await window.heygm.repos
      .configure(repoId, { name: gameFolderName(name, taken) })
      .catch(() => {});
  }
  return null;
}

export const freshKey = (game: GameView, question: QuestionId) => `${game.repoId}/${question}`;

/** New choices for a question, after the ones it already got. The rest of the screen goes on. */
export async function askFresh(question: FreshQuestionId, ask: Omit<FreshAsk, "question">) {
  const { game, thinking } = read();
  if (!game || thinking) return;
  const key = freshKey(game, question);
  set({ thinking: key, missed: null });
  try {
    const more = await window.heygm.game.freshChoices(game.repoId, { ...ask, question });
    set({ fresh: { ...read().fresh, [key]: more } });
  } catch (caught) {
    set({ missed: { key, why: refusal(caught, m.gameFreshFailed()) } });
  } finally {
    set({ thinking: null });
  }
}

/** Remembers or forgets choices for the next games. */
export async function changeMemory(change: GameMemoryChange): Promise<void> {
  const memory = await run(m.gameSaveFailed(), () => window.heygm.game.remember(change));
  if (memory) set({ memory });
}

/** The question after or before the one shown; past either end, the step's page. */
export function step(by: 1 | -1): void {
  const { game, place } = read();
  if (!game || !isOpenStep(place.step) || place.question === null) return;
  const { step, question, asked } = place;
  const questions = questionsOf(step, game.journey.answers).filter(
    (id) => id === question || !asked || asked.includes(id),
  );
  const next = questions[questions.indexOf(question) + by];
  if (next) {
    moves++;
    set({ place: { ...place, question: next }, error: null });
  } else goTo(step, null);
}

export async function finishStep(id: OpenStepId, to: "passed" | "skipped"): Promise<void> {
  if (!(await changeGame({ step: { id, to } }))) return;
  const { game } = read();
  if (game) goTo(game.journey.step, null);
}

/** Opens the game on this computer; the step's question can be answered after it. */
export async function playGame(step: PathStepId): Promise<void> {
  const { game } = read();
  if (!game) return;
  const played = await run(m.gamePlayFailed(), () => window.heygm.game.play(game.repoId, { step }));
  if (played && read().game?.repoId === played.repoId) set({ game: played });
}

/** After a demo or a release: the next round, back in Build. */
export async function buildNextPart(): Promise<void> {
  if (!(await changeGame({ again: true }))) return;
  const { game } = read();
  if (game) goTo(game.journey.step, null);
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
export async function attachFiles(files: readonly AddedFile[]): Promise<string[]> {
  const { game } = read();
  if (!game) return [];
  const before = game.journey.pictures.length;
  await run(m.gamePictureFailed(), async () => {
    for (const file of files) {
      const view = await window.heygm.game.addPicture(game.repoId, await toCopy(file), false);
      if (read().game?.repoId === view.repoId) set({ game: view });
    }
  });
  return (read().game?.journey.pictures ?? []).slice(before).map((picture) => picture.file);
}

export async function chooseEngine(engine: EngineChoice): Promise<void> {
  if (await changeGame({ set: { engine } })) step(1);
}

/** Starts the first version at once, with no message to send, and shows it on the path. */
export async function buildFirstVersion(): Promise<void> {
  await startWork((repoId) => window.heygm.game.firstVersion(repoId));
}

async function startWork(ask: (repoId: string) => Promise<{ taskId: string }>): Promise<boolean> {
  const { game, busy } = read();
  if (!game || busy || connectsFirst()) return false;
  const started = await run(m.gameStartFailed(), () => ask(game.repoId));
  if (!started) return false;
  // Its row on the step says how it goes, and the step's button opens it once it waits for the person.
  useShellStore.getState().setView("game");
  return true;
}

/** Starts the approved plan's next part, on the person's own press; its row says how it goes. */
export async function startRound(taskId: string): Promise<void> {
  if (read().busy || connectsFirst()) return;
  await run(m.gameStartFailed(), async () => {
    const started = await window.heygm.task.run(taskId, "start-task");
    if (!started.ok) throw new Error(started.text);
  });
}

/** Hands a small change to a plain model at once, and shows it on the path. False when it did not start. */
export async function makeSmallChange(words: string, answers?: PathAnswers): Promise<boolean> {
  const at = read().place.step;
  // What changes is played again before the person says how it is.
  if (
    !(await changeGame({ ...(answers ? { set: answers } : {}), played: { step: at, how: null } }))
  )
    return false;
  return startWork((repoId) => window.heygm.game.smallChange(repoId, words));
}

/** Hands a player's note to a plain model at once; its own row says how it goes. */
export async function fixNote(noteId: string): Promise<void> {
  const { game, busy } = read();
  if (!game || busy || connectsFirst()) return;
  const next = await run(m.gameStartFailed(), () => window.heygm.game.fixNote(game.repoId, noteId));
  if (next && read().game?.repoId === next.repoId) set({ game: next });
}

/** Answers the card about the last round; `addCheck` starts the helper that adds its check. */
export async function answerRound(round: number, addCheck: boolean): Promise<boolean> {
  const { game, busy } = read();
  if (!game || busy || (addCheck && connectsFirst())) return false;
  const next = await run(m.gameStartFailed(), () =>
    window.heygm.game.answerRound(game.repoId, round, addCheck),
  );
  if (next && read().game?.repoId === next.repoId) set({ game: next });
  return next !== undefined && next !== null;
}

/** Something put into a message to the GM, on lines of its own with a mark before each, so it never runs into the sentences around it. */
export const ownLines = (text: string): string =>
  `\n\n${text
    .trim()
    .split(/\r?\n/)
    .map((line) => `> ${line}`)
    .join("\n")}\n\n`;

/** Asks the GM about the game at once. Words already waiting in the message box are never sent with it. */
export function askGm(words: string, pictures: ImageAttachment[] = []): void {
  leavePath();
  const shell = useShellStore.getState();
  shell.setView("home");
  const waiting =
    shell.inputText.trim() !== "" ||
    shell.attachments.length + shell.pastes.length + shell.attachedFiles.length > 0;
  if (pictures.length > 0) shell.attachImages(pictures);
  shell.beginDraft(words);
  if (!waiting) useShellStore.getState().submit();
}

/**
 * Shows the GM a folder of the person's own art in one message: plain code
 * reads the folder, so no paid helper has to open it.
 */
export async function showArt(game: GameView, path: string): Promise<void> {
  const art = await run(m.gameLookFailed(), () => window.heygm.game.lookArt(path));
  // The answer is saved first, since asking the GM leaves this question.
  if (!art || !(await changeGame({ set: { artist: "have" } }))) return;
  const pictures = art.pictures.map(({ name, type, data }, i) => ({
    id: `art-${Date.now()}-${i}`,
    preview: `data:${type};base64,${data}`,
    name,
    mimeType: type,
    data,
  }));
  const names = [...art.names, ...(art.more ? [`… +${art.more}`] : [])].join("\n");
  askGm(
    m.gameDraftArtFolder({
      name: game.journey.name,
      path: ownLines(path),
      files: ownLines(names),
    }),
    pictures,
  );
}
