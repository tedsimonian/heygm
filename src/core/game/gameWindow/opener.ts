import { open, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import type { EngineHere } from "@shared/engines";
import { findProjects } from "../../gameAssets/engines";
import { playableIn } from "../gamePlay";

/**
 * How a game that is no web page is opened for its picture (docs/game-path.md,
 * "The game's own window"). Every path is inside the working copy, so the same
 * answer opens HeyGM's copy of it.
 */
export type Opener = {
  /** The folder it runs in, from the top of the working copy. */
  folder: string;
  run:
    | { command: string }
    /** A program on this computer, or one in the game by its path from `folder`. */
    | { program: string; args: readonly string[]; inGame: boolean; before?: readonly string[] };
  /** Changes when the program that opens does. */
  stamp: string;
};

/** Engines that play a game's folder as it stands, by what they are told. */
// i18n-exempt: the engines' own options
const PLAYS_A_FOLDER: Partial<Record<string, { args: string[]; before?: string[] }>> = {
  // Its pictures and sounds are read in first, which a folder nobody opened yet lacks.
  godot: {
    args: ["--path", ".", "--audio-driver", "Dummy"],
    before: ["--headless", "--path", ".", "--import"],
  },
  love: { args: ["."] },
  renpy: { args: ["."] },
};

/** Such a command opens the person's own browser, which is never pictured. */
const OPENS_A_BROWSER = /^\s*start\s|\b(xdg-open|explorer(\.exe)?)\b|https?:|\.html?\b/i;
/** Where builds stand, by the folders people and engines name for them. */
const BUILD_FOLDER =
  /^(builds?|bin|dist|exports?|out|release|debug|target|game|linux|windows|win\d*|mac(os)?|net\d.*|x(86_)?64)$/i;
const BUILD_DEPTH = 4;
/** Programs an engine or a packer puts beside the game. */
const BESIDE_THE_GAME = /crash|unins|setup|install|redist|helper|\.console\.|createdump/i;

/** What opens the game: its own start command, its engine here, or the newest program built of it. */
export async function openerIn(
  copy: string,
  engines: readonly EngineHere[],
  platform: NodeJS.Platform,
): Promise<Opener | null> {
  const playable = await playableIn(copy);
  if (playable?.kind === "command" && !OPENS_A_BROWSER.test(playable.command))
    return { folder: ".", run: { command: playable.command }, stamp: playable.command };
  for (const { engine, folder } of await findProjects(copy)) {
    const plays = PLAYS_A_FOLDER[engine];
    const here = engines.find(({ id }) => id === engine);
    if (plays && here?.state === "found" && here.path)
      return { folder, run: { ...plays, program: here.path, inGame: false }, stamp: here.path };
  }
  const built = await newestProgram(copy, platform);
  return (
    built && {
      folder: built.folder,
      run: { program: built.name, args: [], inGame: true },
      stamp: `${built.folder}/${built.name} ${built.mtimeMs}`,
    }
  );
}

type Program = { folder: string; name: string; mtimeMs: number };

async function newestProgram(copy: string, platform: NodeJS.Platform): Promise<Program | null> {
  let newest: Program | null = null;
  const look = async (folder: string, name: string): Promise<void> => {
    const { mtimeMs, mode } = await stat(join(copy, folder, name));
    if (newest && newest.mtimeMs >= mtimeMs) return;
    if (platform === "win32" || (mode & 0o111 && (await isProgram(join(copy, folder, name)))))
      newest = { folder, name, mtimeMs };
  };
  const walk = async (folder: string, depth: number): Promise<void> => {
    for (const entry of await readdir(join(copy, folder), { withFileTypes: true })) {
      const { name } = entry;
      if (BESIDE_THE_GAME.test(name)) continue;
      if (entry.isDirectory()) {
        if (platform === "darwin" && name.endsWith(".app")) {
          const inside = `${folder}/${name}/Contents/MacOS`;
          for (const program of await readdir(join(copy, inside)).catch(() => []))
            await look(inside, program);
        } else if (depth < BUILD_DEPTH && BUILD_FOLDER.test(name))
          await walk(`${folder}/${name}`, depth + 1);
      } else if (entry.isFile() && (platform !== "win32" || /\.exe$/i.test(name)))
        await look(folder, name);
    }
  };
  await walk(".", 0);
  return newest;
}

/** Linux and Mac programs say so in their first bytes; a script is a tool, not a built game. */
async function isProgram(path: string): Promise<boolean> {
  const file = await open(path);
  try {
    const { buffer } = await file.read(Buffer.alloc(4), 0, 4, 0);
    // i18n-exempt: what each kind of program begins with
    return ["7f454c46", "cffaedfe", "cafebabe"].includes(buffer.toString("hex"));
  } finally {
    await file.close();
  }
}
