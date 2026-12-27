import { z } from "zod";

/**
 * The game engines the app knows by name (docs/playtest.md, "The engine
 * check"). The ids are the engine skills' folder names without `engine-`.
 * Any other engine works too: a plan only names the built game.
 *
 * `needs` says what a person must install: a program of the engine's own, a
 * developer tool the engine is a library for, or nothing but a browser.
 */
// i18n-exempt: the engines' own names
export const ENGINES = [
  { id: "godot", name: "Godot", needs: "program", page: "https://godotengine.org/download" },
  { id: "unity", name: "Unity", needs: "program", page: "https://unity.com/download" },
  {
    id: "unreal",
    name: "Unreal Engine",
    needs: "program",
    page: "https://www.unrealengine.com/download",
  },
  { id: "gamemaker", name: "GameMaker", needs: "program", page: "https://gamemaker.io/download" },
  { id: "defold", name: "Defold", needs: "program", page: "https://defold.com/download/" },
  { id: "gdevelop", name: "GDevelop", needs: "program", page: "https://gdevelop.io/download" },
  { id: "construct", name: "Construct 3", needs: "browser", page: "https://www.construct.net" },
  {
    id: "rpgmaker",
    name: "RPG Maker MZ",
    needs: "program",
    page: "https://www.rpgmakerweb.com/products/rpg-maker-mz",
  },
  { id: "renpy", name: "Ren'Py", needs: "program", page: "https://www.renpy.org/latest.html" },
  { id: "twine", name: "Twine", needs: "browser", page: "https://twinery.org" },
  {
    id: "phaser",
    name: "Phaser",
    needs: "tool",
    tool: "Node.js",
    page: "https://nodejs.org/en/download",
  },
  {
    id: "babylonjs",
    name: "Babylon.js",
    needs: "tool",
    tool: "Node.js",
    page: "https://nodejs.org/en/download",
  },
  {
    id: "playcanvas",
    name: "PlayCanvas",
    needs: "tool",
    tool: "Node.js",
    page: "https://nodejs.org/en/download",
  },
  {
    id: "monogame",
    name: "MonoGame",
    needs: "tool",
    tool: ".NET",
    page: "https://dotnet.microsoft.com/download",
  },
  { id: "love", name: "LÖVE", needs: "program", page: "https://love2d.org" },
  {
    id: "bevy",
    name: "Bevy",
    needs: "tool",
    tool: "Rust",
    page: "https://www.rust-lang.org/tools/install",
  },
] as const satisfies readonly {
  id: string;
  name: string;
  needs: "program" | "tool" | "browser";
  /** The developer tool's own name, for an engine that is a library. */
  tool?: string;
  page: string;
}[];

export type EngineId = (typeof ENGINES)[number]["id"];
export const ENGINE_IDS = ENGINES.map((engine) => engine.id) as [EngineId, ...EngineId[]];
const listed = (id: string): { name: string; tool?: string } | undefined =>
  ENGINES.find((engine) => engine.id === id);
export const isEngineId = (id: string): id is EngineId => listed(id) !== undefined;
export const engineNameOf = (id: EngineId): string => listed(id)?.name ?? id;
export const engineToolOf = (id: EngineId): string | undefined => listed(id)?.tool;
export const engineIdSchema = z.enum(ENGINE_IDS);

/** "not-checked" until the person lets the app look; "browser" needs nothing installed. */
export const engineStateSchema = z.enum(["found", "missing", "browser", "not-checked"]);

export const engineHereSchema = z.strictObject({
  id: engineIdSchema,
  name: z.string().max(100),
  state: engineStateSchema,
  /** The program, by its full path; the newest when several are installed. */
  path: z.string().max(4_096).nullable(),
  version: z.string().max(100).nullable(),
  page: z.string().max(300),
  /** The person pointed the app to this one. */
  pointed: z.boolean(),
});
export type EngineHere = z.infer<typeof engineHereSchema>;
