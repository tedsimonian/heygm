import type { EditorListing, EditorSave, EditorSaved, EditorView } from "../editors/editor";
import type { GameRun, GameRunAsk } from "../editors/gamePage";
import type { GameWay } from "./answers";
import type { GameBills } from "./bills";
import type { GameDiary } from "./diary";
import type { GameDecision, GameNotebookView } from "./notebook";
import type { FreshAsk, FreshChoice } from "./ownAnswers";
import type { GameMemory, GameMemoryChange } from "./pastChoices";
import type {
  ArtFolder,
  FoundGame,
  GameListing,
  GameStart,
  GameView,
  PastedFile,
  PathChange,
  PathStepId,
} from "./path";
import type { PlaceAnswer, PlayerMailSetup, PlayerMailView } from "./playerPlaces";
import type { GameRounds } from "./rounds";

/** `window.heygm.game`: the path from an idea to a finished game (docs/game-path.md) and its editors. */
export type GameApi = {
  list: () => Promise<GameListing[]>;
  open: (repoId: string) => Promise<GameView>;
  start: (repoId: string, spec: GameStart) => Promise<GameView>;
  change: (repoId: string, change: PathChange) => Promise<GameView>;
  /** What the person asked to remember for their next games. */
  memory: () => Promise<GameMemory>;
  remember: (change: GameMemoryChange) => Promise<GameMemory>;
  /** What was decided about the game, and the person's change to one decision (docs/game-notebook.md). */
  notebook: (repoId: string) => Promise<GameNotebookView>;
  decide: (repoId: string, decision: GameDecision) => Promise<GameNotebookView>;
  /** Starts the helper that asks its questions and builds the first version. */
  firstVersion: (repoId: string) => Promise<{ taskId: string }>;
  /** Hands a small change to a plain model, in the person's own words. */
  smallChange: (repoId: string, words: string) => Promise<{ taskId: string }>;
  /** Hands one of the players' notes to a plain model to fix. */
  fixNote: (repoId: string, noteId: string) => Promise<GameView>;
  /** What each game's finished work really cost (docs/game-path.md, "The cost comes first"). */
  bills: () => Promise<GameBills[]>;
  /** How every round of every game went, for Usage (docs/game-path.md, "How a round went"). */
  rounds: () => Promise<GameRounds[]>;
  /** Answers the card about a round; `addCheck` hands its one thing to fix to a helper. */
  answerRound: (repoId: string, round: number, addCheck: boolean) => Promise<GameView>;
  /** What the app gathers from players, and where (docs/game-path.md, "Player messages"). */
  mail: (repoId: string) => Promise<PlayerMailView>;
  /** Saves the places and how often; null stops gathering. */
  saveMail: (repoId: string, setup: PlayerMailSetup | null) => Promise<PlayerMailView>;
  /** Reads the places now; `answer` is the person's answer to a question a place asked. */
  gatherMail: (repoId: string, answer?: PlaceAnswer) => Promise<PlayerMailView>;
  /** A game whose plan parts went on by themselves, or began to wait. */
  onBuilding: (listener: (repoId: string) => void) => () => void;
  onMail: (listener: (mail: PlayerMailView) => void) => () => void;
  /**
   * Opens the game on the computer HeyGM runs on: one task's build, or the
   * newest there is. A game with a path counts it for `step`, or for the step
   * it is in; a project without one answers null.
   */
  play: (repoId: string, of: { step?: PathStepId; taskId?: string }) => Promise<GameView | null>;
  /** Whether `play` has something to open. */
  playable: (repoId: string, taskId: string | null) => Promise<boolean>;
  /** New answers to a question, from the person's own model, when no listed one fits. */
  freshChoices: (repoId: string, ask: FreshAsk) => Promise<FreshChoice[]>;
  /** What a folder on this computer says about the game in it; nothing is written. */
  look: (path: string) => Promise<FoundGame>;
  /** What a folder of the person's own art on this computer holds; nothing is written. */
  lookArt: (path: string) => Promise<ArtFolder>;
  /** A picture of the game to show; null for another kind of file. */
  picture: (repoId: string, file: string) => Promise<{ type: string; data: string } | null>;
  /** Copies a file on this computer, or a pasted one, into the game; `mine` when it is the person's own work. */
  addPicture: (repoId: string, from: string | PastedFile, mine: boolean) => Promise<GameView>;
  /** The pictures taken while each open job builds a game (docs/game-path.md, "The picture diary"). */
  diaries: () => Promise<GameDiary[]>;
  /** One picture of a diary as a base64 PNG; null when it is gone. */
  diaryPicture: (taskId: string, id: number) => Promise<string | null>;
  /** Has a Mac ask whether HeyGM may picture a window, and opens its list. */
  allowPictures: () => Promise<null>;
  onMemory: (listener: (memory: GameMemory) => void) => () => void;
  onDiaries: (listener: (diaries: GameDiary[]) => void) => () => void;
  /** The editors of every game's own systems (docs/game-editors.md). */
  editors: () => Promise<EditorListing[]>;
  editor: (repoId: string, id: string) => Promise<EditorView>;
  /** Writes the person's edits into the game's data, all or none. */
  saveEditor: (change: EditorSave) => Promise<EditorSaved>;
  /** A picture inside the game as a data URL, or null when there is none. */
  editorPicture: (repoId: string, path: string) => Promise<string | null>;
  /** Runs the game's own page in its editor; null where it cannot. */
  runInEditor: (ask: GameRunAsk) => Promise<GameRun | null>;
  closeRun: (id: string) => Promise<{ ok: true }>;
};
