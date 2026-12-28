import { spawn } from "node:child_process";
import { stat } from "node:fs/promises";
import { basename, join } from "node:path";
import { pathToFileURL } from "node:url";
import { ENGINES } from "@shared/engines";
import { GAME_MAP_FILE, gameMapSchema } from "@shared/factory/gameMap";
import type { FoundGame } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { findProjects } from "../gameAssets/engines";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";
import { readPlainFile } from "./gameFiles";

const MAP_MAX_BYTES = 256 * 1024;
/** A game that ends sooner than this with an error never opened. */
const OPENS_WITHIN_MS = 2_500;

/** What opens a game: the command its map names, or the page of a game without an engine. */
export type Playable = { kind: "command"; folder: string; command: string } | PlayablePage;
type PlayablePage = { kind: "page"; path: string };

/**
 * Opens the game for the person who made it (docs/game-path.md, "Playing").
 * The newest working copy that holds something to play comes first, since
 * that is what waits for the person's word; then the project's own folder.
 */
export class GamePlay {
  constructor(
    private readonly host: {
      /** The working copies on this computer whose work waits for the person, newest first. */
      copies: (repoId: string) => string[];
      /** One task's own working copy; null once its work is in the project, or when it is elsewhere. */
      copyOf: (taskId: string) => string | null;
      openExternal: (url: string) => Promise<void>;
      opensWithinMs?: number;
    },
  ) {}

  async find(
    repo: Pick<RepoView, "id" | "path">,
    taskId?: string | null,
  ): Promise<Playable | null> {
    // A card asks about its own build, never about another one that also waits.
    const folders = taskId
      ? [this.host.copyOf(taskId) ?? repo.path]
      : [...this.host.copies(repo.id), repo.path];
    for (const folder of folders) {
      const found = await playableIn(folder);
      if (found) return found;
    }
    return null;
  }

  async play(repo: Pick<RepoView, "id" | "path">, taskId?: string): Promise<void> {
    const found = await this.find(repo, taskId);
    if (!found) throw new Error(m.gamePlayNothing());
    if (found.kind === "page") await this.host.openExternal(pathToFileURL(found.path).href);
    else await open(found, this.host.opensWithinMs ?? OPENS_WITHIN_MS);
  }
}

export async function playableIn(folder: string): Promise<Playable | null> {
  const text = await readPlainFile(join(folder, GAME_MAP_FILE), MAP_MAX_BYTES).catch(() => null);
  const map = text ? gameMapSchema.safeParse(json(text)) : null;
  if (map?.data?.start) return { kind: "command", folder, command: map.data.start };
  return pageIn(folder);
}

/** The page of a game that opens in a browser by itself. */
export async function pageIn(folder: string): Promise<PlayablePage | null> {
  for (const place of PAGE_PLACES) {
    const path = join(folder, place, "index.html");
    if (!(await isFile(path))) continue;
    // Beside a package.json the page is source, which a browser cannot open by itself.
    if (await isFile(join(folder, place, "package.json"))) continue;
    return { kind: "page", path };
  }
  return null;
}

/** Where a game that is a web page has it: the first version keeps it beside its notes in `game`. */
const PAGE_PLACES = [".", "game", "dist"] as const;

const isFile = (path: string) =>
  stat(path).then(
    (found) => found.isFile(),
    () => false,
  );

const json = (text: string): unknown => {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
};

/** Starts the game apart from the app, so closing HeyGM never closes it. */
function open(found: { folder: string; command: string }, within: number): Promise<void> {
  return new Promise((opened, failed) => {
    const refuse = () => failed(new Error(m.gamePlayFailed()));
    const child = spawn(found.command, [], {
      shell: true,
      cwd: found.folder,
      env: hostEnv(),
      detached: hostPlatform() !== "win32",
      windowsHide: true,
      stdio: "ignore",
    });
    const timer = setTimeout(opened, within);
    child.once("error", () => {
      clearTimeout(timer);
      refuse();
    });
    child.once("exit", (code) => {
      clearTimeout(timer);
      // Some starters hand the game over and end at once.
      if (code === 0) opened();
      else refuse();
    });
    child.unref();
  });
}

/** What the files of a folder say about the game in it. Nothing is written. */
export async function lookAtGame(path: string): Promise<FoundGame> {
  const folder = await stat(path).catch(() => null);
  if (!folder?.isDirectory()) throw new Error(m.gameLookFailed());
  const [project] = await findProjects(path);
  const engine = ENGINES.find(({ id }) => id === project?.engine);
  return { name: basename(path), engine: engine?.id ?? null };
}
