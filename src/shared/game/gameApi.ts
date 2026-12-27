import type { EditorListing, EditorSave, EditorSaved, EditorView } from "../editors/editor";
import type { GameWay } from "./answers";
import type { GameDecision, GameNotebookView } from "./notebook";
import type { GameMemory, GameMemoryChange } from "./pastChoices";
import type { GameListing, GameStart, GameView, PathChange } from "./path";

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
  /** Starts the crewmate that asks its questions and builds the first version. */
  firstVersion: (repoId: string) => Promise<{ taskId: string }>;
  /** Hands a small change to a plain model, in the person's own words. */
  smallChange: (repoId: string, words: string) => Promise<{ taskId: string }>;
  /** Copies a picture on this computer into the game; `mine` when it is the person's own work. */
  addPicture: (repoId: string, path: string, mine: boolean) => Promise<GameView>;
  /** The editors of every game's own systems (docs/game-editors.md). */
  editors: () => Promise<EditorListing[]>;
  editor: (repoId: string, id: string) => Promise<EditorView>;
  /** Writes the person's edits into the game's data, all or none. */
  saveEditor: (change: EditorSave) => Promise<EditorSaved>;
  /** A picture inside the game as a data URL, or null when there is none. */
  editorPicture: (repoId: string, path: string) => Promise<string | null>;
};
