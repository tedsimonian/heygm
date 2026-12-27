import type { BoardListing, BoardSave, BoardSaved, BoardView } from "../boards/board";
import type { GameWay } from "./answers";
import type { GameMemory, GameMemoryChange } from "./pastChoices";
import type { GameListing, GameView, PathChange } from "./path";

/** `window.heygm.game`: the path from an idea to a finished game (docs/game-path.md) and its boards. */
export type GameApi = {
  list: () => Promise<GameListing[]>;
  open: (repoId: string) => Promise<GameView>;
  start: (repoId: string, spec: { name: string; way: GameWay }) => Promise<GameView>;
  change: (repoId: string, change: PathChange) => Promise<GameView>;
  /** What the person asked to remember for their next games. */
  memory: () => Promise<GameMemory>;
  remember: (change: GameMemoryChange) => Promise<GameMemory>;
  /** Starts the crewmate that asks its questions and builds the first version. */
  firstVersion: (repoId: string) => Promise<{ taskId: string }>;
  /** Copies a picture on this computer into the game; `mine` when it is the person's own work. */
  addPicture: (repoId: string, path: string, mine: boolean) => Promise<GameView>;
  /** The boards of every game's own systems (docs/game-boards.md). */
  boards: () => Promise<BoardListing[]>;
  board: (repoId: string, id: string) => Promise<BoardView>;
  /** Writes the person's edits into the game's data, all or none. */
  saveBoard: (change: BoardSave) => Promise<BoardSaved>;
  /** The person left the board, so the helpers at work hear what changed now. */
  boardDone: (repoId: string, id: string) => Promise<null>;
  /** A picture inside the game as a data URL, or null when there is none. */
  boardPicture: (repoId: string, path: string) => Promise<string | null>;
};
