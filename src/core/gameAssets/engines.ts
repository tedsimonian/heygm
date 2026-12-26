import { readdir, readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import type { AssetKind, AssetRecord } from "./records";

/**
 * How each engine takes a finished asset (docs/game-assets.md, "Import"):
 * one row per engine, so a new engine is a new row and never a change to the
 * steps before it. An engine with no row is reached with a folder named by
 * the caller.
 */

export type EngineRow = {
  name: string;
  /** What marks its project folder: a file, or an ending such as `*.uproject`. Absent, it is only ever named. */
  marks?: readonly string[];
  /** Where the files go, from the engine's project folder. */
  to: string;
  /** A kind the engine keeps in a folder of its own, in place of `to` and the asset's folder. */
  folders?: Partial<Record<AssetKind, string>>;
  /** The endings it loads. */
  takes: readonly string[];
  /** Set when the files are only laid ready, and the editor or its own tool must add them. */
  staged?: true;
  /** What is left to do, for the assets that were copied. */
  next: (assets: readonly AssetRecord[], project: string) => Promise<string[]> | string[];
};

// i18n-exempt: every sentence below is read by a crewmate, in English

const some = (assets: readonly AssetRecord[], ending: string) =>
  assets.some((asset) => asset.file.endsWith(`.${ending}`));
const loops = (assets: readonly AssetRecord[]) =>
  assets.filter((asset) => asset.loop).map((asset) => asset.id);

export const ENGINES: Readonly<Record<string, EngineRow>> = {
  godot: {
    name: "Godot",
    marks: ["project.godot"],
    to: "assets",
    takes: ["png", "jpg", "glb", "fbx", "wav", "ogg", "mp3", "ttf", "otf", "woff2", "ogv"],
    next: (assets) => [
      "Run `godot --headless --path <project> --import`, and commit the .import files it writes",
      ...(loops(assets).length
        ? [`Turn on Loop in the import settings of: ${loops(assets).join(", ")}`]
        : []),
      "For pixel art, set the project's default texture filter to Nearest",
    ],
  },
  unity: {
    name: "Unity",
    marks: ["ProjectSettings/ProjectVersion.txt"],
    to: "Assets/Art",
    takes: ["png", "jpg", "glb", "fbx", "wav", "ogg", "mp3", "ttf", "otf", "mp4", "webm", "ogv"],
    next: async (assets, project) => {
      const packages = await readFile(join(project, "Packages/manifest.json"), "utf8").catch(
        () => "",
      );
      return [
        "Open the project so Unity writes a .meta file beside each asset, and commit those",
        ...(some(assets, "mp4")
          ? ["Unity's editor on Linux plays no .mp4: use .webm if anyone works there"]
          : []),
        ...(some(assets, "glb") && !packages.includes("com.unity.cloud.gltfast")
          ? ["Unity reads no GLB until the glTFast package (com.unity.cloud.gltfast) is added"]
          : []),
        ...(assets.some((asset) => asset.kind === "animation" && asset.file.endsWith(".glb"))
          ? ["Export animated characters as FBX: glTFast only partly supports Unity's Animator"]
          : []),
        ...(assets.some((asset) => asset.kind === "sprite" || asset.kind === "ui")
          ? ["Set Texture Type to Sprite on the pictures, and slice each sheet by its frame size"]
          : []),
      ];
    },
  },
  unreal: {
    name: "Unreal Engine",
    marks: ["*.uproject"],
    to: "ImportReady",
    takes: ["png", "jpg", "glb", "fbx", "wav", "ogg", "ttf", "otf", "mp4"],
    staged: true,
    next: () => [
      "Import the ImportReady folder in the editor or with editor Python (Interchange); never write .uasset files by hand",
    ],
  },
  gamemaker: {
    name: "GameMaker",
    marks: ["*.yyp"],
    to: "ImportReady",
    takes: ["png", "jpg", "wav", "ogg", "mp3", "ttf", "otf", "mp4"],
    staged: true,
    next: () => ["Add each file with GameMaker's editor or gm-cli; never edit .yyp or .yy files"],
  },
  rpgmaker: {
    name: "RPG Maker MZ",
    marks: ["game.rmmzproject"],
    to: "img/pictures",
    folders: {
      sprite: "img/pictures",
      ui: "img/pictures",
      texture: "img/pictures",
      sound: "audio/se",
      voice: "audio/se",
      music: "audio/bgm",
      video: "movies",
      font: "fonts",
    },
    takes: ["png", "ogg", "ttf", "otf", "woff2", "webm", "mp4"],
    next: (assets) => [
      ...(assets.some((asset) => asset.kind === "sprite")
        ? ["Move walking characters to img/characters, in RPG Maker's own sheet layout"]
        : []),
    ],
  },
  renpy: {
    name: "Ren'Py",
    marks: ["game/script.rpy", "game/options.rpy"],
    to: "game",
    folders: {
      sprite: "game/images",
      ui: "game/gui",
      texture: "game/images",
      sound: "game/audio",
      voice: "game/audio",
      music: "game/audio",
      video: "game/images",
      font: "game/fonts",
    },
    takes: ["png", "jpg", "ogg", "mp3", "wav", "ttf", "otf", "webm", "ogv"],
    next: () => [],
  },
  defold: {
    name: "Defold",
    marks: ["game.project"],
    to: "assets",
    takes: ["png", "jpg", "glb", "wav", "ogg", "ttf", "otf"],
    next: () => ["Add pictures to an atlas and sounds to a sound component before using them"],
  },
  love: {
    name: "LÖVE",
    marks: ["conf.lua"],
    to: "assets",
    takes: ["png", "jpg", "wav", "ogg", "mp3", "ttf", "otf", "ogv"],
    next: () => [],
  },
  bevy: {
    name: "Bevy",
    // A Cargo.toml alone is any Rust program; `findProjects` reads it for Bevy.
    marks: ["Cargo.toml"],
    to: "assets",
    takes: ["png", "jpg", "glb", "wav", "ogg", "mp3", "ttf", "otf"],
    next: (assets) => [
      ...(["jpg", "wav", "mp3"] as const)
        .filter((ending) => some(assets, ending))
        .map((ending) => `Turn on Bevy's cargo feature for .${ending} files`),
    ],
  },
  monogame: {
    name: "MonoGame",
    marks: ["Content/Assets", "*.mgcb", "Content/Content.mgcb"],
    to: "Content/Assets",
    takes: ["png", "jpg", "fbx", "wav", "ogg", "mp3", "ttf", "otf", "mp4"],
    next: () => [
      "Add the new files to the project's Content build, or the game will not find them",
    ],
  },
  construct: {
    name: "Construct 3",
    marks: ["project.c3proj"],
    to: "ImportReady",
    takes: ["png", "jpg", "glb", "wav", "ogg", "ttf", "otf", "woff2", "webm", "mp4"],
    staged: true,
    next: () => ["Only the person can add these: ask them to import the ImportReady folder"],
  },
  gdevelop: {
    name: "GDevelop",
    to: "assets",
    takes: ["png", "jpg", "glb", "wav", "ogg", "mp3", "ttf", "otf", "mp4", "webm"],
    staged: true,
    next: () => ["Add each file as a resource in GDevelop's editor"],
  },
  web: {
    name: "a web game (Phaser, Three.js, Babylon.js, PlayCanvas, Twine or none)",
    marks: ["package.json", "index.html"],
    to: "assets",
    takes: ["png", "jpg", "glb", "wav", "ogg", "mp3", "ttf", "otf", "woff2", "mp4", "webm"],
    next: (assets) => [
      "Load the files from assets/assets.json, which lists each one with its frame size and loop",
      ...(some(assets, "wav") ? ["Ship long sounds as Ogg or MP3: a WAV is a large download"] : []),
    ],
  },
};
export const ENGINE_IDS = Object.keys(ENGINES);

export type EngineProject = { engine: string; folder: string };

const SKIPPED = new Set([
  "art",
  "node_modules",
  "build",
  "dist",
  "target",
  "Library",
  "ImportReady",
]);

async function has(folder: string, mark: string): Promise<boolean> {
  if (!mark.startsWith("*"))
    return stat(join(folder, mark)).then(
      () => true,
      () => false,
    );
  const names = await readdir(folder).catch(() => [] as string[]);
  return names.some((name) => name.endsWith(mark.slice(1)));
}

async function engineAt(folder: string): Promise<string | undefined> {
  for (const [id, row] of Object.entries(ENGINES)) {
    for (const mark of row.marks ?? []) {
      if (!(await has(folder, mark))) continue;
      if (id === "bevy") {
        const cargo = await readFile(join(folder, mark), "utf8").catch(() => "");
        if (!/^\s*bevy\b/m.test(cargo) && !/^\s*\[dependencies\.bevy\]/m.test(cargo)) continue;
      }
      return id;
    }
  }
  return undefined;
}

/** The engine projects in the game's folder: the folder itself, else the folders right inside it. */
export async function findProjects(root: string): Promise<EngineProject[]> {
  const here = await engineAt(root);
  if (here && here !== "web") return [{ engine: here, folder: "." }];
  const found: EngineProject[] = [];
  const entries = await readdir(root, { withFileTypes: true }).catch(() => []);
  for (const entry of entries) {
    if (!entry.isDirectory() || entry.name.startsWith(".") || SKIPPED.has(entry.name)) continue;
    const engine = await engineAt(join(root, entry.name));
    if (engine) found.push({ engine, folder: entry.name });
  }
  // A package.json at the top often only holds tools for a game kept in a folder below.
  const games = found.filter((project) => project.engine !== "web");
  if (games.length > 0) return games;
  return here ? [{ engine: here, folder: "." }] : found;
}
