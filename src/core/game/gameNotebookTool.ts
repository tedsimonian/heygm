import { Type } from "typebox";
import { callWithSignal, crewmateTool, stringEnum } from "../session/tools";

/**
 * The `game_notebook` tool (docs/game-notebook.md): the one way a crewmate reads
 * and changes what its game's notebook says. It always answers from the game's
 * own folder, never from the crewmate's working copy.
 */

export const GAME_NOTEBOOK_TOOL_NAME = "game_notebook";

export type GameNotebookInput = {
  action: "read" | "write";
  areas?: string[];
  area?: string;
  revision?: number;
  facts?: { id: string; says: string; why?: string; from: "person" | "helper" }[];
  drop?: string[];
  files?: string[];
};

export type GameNotebookBinding = (input: GameNotebookInput) => Promise<string>;

/** The brief's one line in a game: its pages by name, or that there are none yet. */
export function renderBriefGameNotebook(areas: readonly string[]): string {
  // i18n-exempt: a crewmate's brief, served to a model
  const there = areas.length
    ? `This game's notebook has pages on: ${areas.join(", ")}. Before you build, read the ones your work touches with ${GAME_NOTEBOOK_TOOL_NAME}`
    : `This game's notebook is empty so far. ${GAME_NOTEBOOK_TOOL_NAME} writes it`;
  // i18n-exempt: a crewmate's brief, served to a model
  return `${there}. When the person decides something about how the game works, or you settle something the code cannot show, write it there in one plain sentence. Never edit \`.heygm/notebook/\` by hand. Name things the way players do: cooldown, range, area of effect, HP, XP, DPS, never a long phrase such as "wait before using again".`;
}

// i18n-exempt: a tool served to a model
export const GAME_NOTEBOOK_TOOL = crewmateTool({
  name: GAME_NOTEBOOK_TOOL_NAME,
  label: "Game notebook",
  description:
    "What was decided about this game, one page an area (combat, saving), always the newest. read: the pages named, or the list with none named. write: add or replace facts on one page, giving the revision you read (0 for a new page); the page gets it, and helpers working on that area are told, once your work is in the game. Keep decisions and reasons, never what the code or a data file already says.",
  parameters: Type.Object({
    action: stringEnum(["read", "write"] as const),
    areas: Type.Optional(Type.Array(Type.String(), { description: "read: the pages to open" })),
    area: Type.Optional(Type.String({ description: "write: lowercase words joined by hyphens" })),
    revision: Type.Optional(Type.Integer({ minimum: 0 })),
    facts: Type.Optional(
      Type.Array(
        Type.Object({
          id: Type.String({ description: "Short name; the same id replaces that fact" }),
          says: Type.String(),
          why: Type.Optional(Type.String()),
          from: stringEnum(["person", "helper"] as const, { description: "Who decided it" }),
        }),
      ),
    ),
    drop: Type.Optional(Type.Array(Type.String(), { description: "write: fact ids to remove" })),
    files: Type.Optional(
      Type.Array(Type.String(), {
        description: "write: the game files or folders/ this area covers, the whole list",
      }),
    ),
  }),
  bind: ({ gameNotebook }) =>
    gameNotebook &&
    (async (params, signal) => ({
      text: await callWithSignal(gameNotebook, [params as GameNotebookInput], signal),
    })),
});
