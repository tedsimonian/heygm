import { promises as fs } from "node:fs";
import { extname, join } from "node:path";
import {
  BOARD_DATA_MAX_BYTES,
  BOARD_FILE_MAX_BYTES,
  BOARDS_FOLDER,
  type Board,
  type BoardData,
  type BoardListing,
  type BoardSave,
  type BoardSaved,
  type BoardView,
  boardIdSchema,
  dataProblems,
  readBoard,
} from "@shared/boards/board";
import { changeLines } from "@shared/boards/changes";
import { type BoardEdit, type Json, sameValue, valueAt, withValue } from "@shared/boards/data";
import { rewriteJson } from "@shared/boards/jsonText";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { APP_GIT_IDENTITY, git } from "../workspace/git";
import type { BoardChangedFacts } from "./boardWakes";
import { readPlainFile, replaceFile } from "./gameFiles";
import type { GameNotebook } from "./gameNotebook";

/** How long a board rests before its changes go into the game's history and to the helpers at work on it. */
export const BOARD_REST_MS = 20_000;
const PICTURE_MAX_BYTES = 2 * 1024 * 1024;
const PICTURE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

type Loaded = { file: Json; board: Board | null; data: BoardData; problems: string[] };
/** The changes of one board since it last rested: the data before the first of them. */
type Moving = { board: Board; before: BoardData; timer: ReturnType<typeof setTimeout> };

/**
 * A game's boards (docs/game-boards.md): the one reader of `.heygm/boards/`
 * for the window, and the one writer of what the person changes there. A
 * change goes into the game's own data file, checked against what the person
 * saw, and once the board rests it is told to the helpers at work on that file.
 */
export class GameBoards {
  private readonly tails = new Map<string, Promise<unknown>>();
  private readonly moving = new Map<string, Moving>();

  constructor(
    private readonly deps: {
      repos: { list(): RepoView[]; get(id: string): RepoView | undefined };
      /** Says who works on a file (docs/game-notebook.md, "Who hears of a change"). */
      notebook: Pick<GameNotebook, "tellThoseWorkingOn">;
      tell: (taskId: string, facts: BoardChangedFacts) => void;
    },
  ) {}

  async list(): Promise<BoardListing[]> {
    const games = this.deps.repos.list().filter((repo) => repo.kind === "project");
    const found = await Promise.all(
      games.map(async (repo) => {
        const ids = await this.ids(repo);
        return Promise.all(ids.map((id) => this.listing(repo, id)));
      }),
    );
    return found.flat();
  }

  async open(repoId: string, id: string): Promise<BoardView> {
    const repo = this.project(repoId);
    return this.view(repo, id, await this.load(repo, id));
  }

  /** Applies the person's edits, all or none: none when the game's files moved under them. */
  save({ repoId, id, edits }: BoardSave): Promise<BoardSaved> {
    return this.inTurn(repoId, async (repo) => {
      const was = await this.load(repo, id);
      if (!was.board) throw new Error(m.boardUnreadable());
      const { board } = was;
      const data = applied(was.data, edits);
      if (!data) return { saved: false, view: await this.view(repo, id, was) };
      const known = new Set(was.problems);
      if (dataProblems(board, data).some((problem) => !known.has(problem)))
        throw new Error(m.boardEditRefused());
      for (const [name, path] of Object.entries(board.data)) {
        const now = data[name];
        if (now === undefined || sameValue(was.data[name], now)) continue;
        const at = await this.inside(repo, path);
        const text = at && (await readPlainFile(at, BOARD_DATA_MAX_BYTES));
        // Another program wrote the file between the read above and now.
        if (!at || !text || !sameValue(parsed(text), was.data[name]))
          return { saved: false, view: await this.view(repo, id, await this.load(repo, id)) };
        await replaceFile(at, rewriteJson(text, now));
      }
      this.moved(repo, id, board, was.data);
      return { saved: true, view: await this.view(repo, id, await this.load(repo, id)) };
    });
  }

  /** The person left the board: what they changed goes into the history and to the helpers now. */
  async done(repoId: string, id: string): Promise<null> {
    await this.settle(repoId, id);
    return null;
  }

  /** A picture of the game's, for a record that names one. */
  async picture(repoId: string, path: string): Promise<string | null> {
    const type = PICTURE_TYPES[extname(path).toLowerCase()];
    if (!type) return null;
    const at = await this.inside(this.project(repoId), path);
    if (!at) return null;
    const stat = await fs.lstat(at).catch(() => null);
    if (!stat?.isFile() || stat.size > PICTURE_MAX_BYTES) return null;
    return `data:${type};base64,${(await fs.readFile(at)).toString("base64")}`;
  }

  /** The app is closing: every change still resting goes into its game's history. */
  async stop(): Promise<void> {
    await Promise.all(
      [...this.moving.keys()].map((key) => {
        const [repoId = "", id = ""] = key.split("\n");
        return this.settle(repoId, id).catch(() => {});
      }),
    );
  }

  private project(repoId: string): RepoView {
    const repo = this.deps.repos.get(repoId);
    if (repo?.kind !== "project") throw new Error(m.gameProjectGone());
    return repo;
  }

  private inTurn<T>(repoId: string, run: (repo: RepoView) => Promise<T>): Promise<T> {
    const result = (this.tails.get(repoId) ?? Promise.resolve()).then(() =>
      run(this.project(repoId)),
    );
    const settled = result.then(
      () => undefined,
      () => undefined,
    );
    this.tails.set(repoId, settled);
    void settled.then(() => {
      if (this.tails.get(repoId) === settled) this.tails.delete(repoId);
    });
    return result;
  }

  /** A path inside the game, or null when any folder on the way is a link or hidden, or is not there. */
  private async inside(repo: RepoView, path: string, hidden = false): Promise<string | null> {
    const parts = path.split("/");
    if (parts.some((part) => !part || /[\\:\0]/.test(part) || (!hidden && part.startsWith("."))))
      return null;
    if (parts.includes("..")) return null;
    let at = repo.path;
    for (const part of parts.slice(0, -1)) {
      at = join(at, part);
      if (!(await fs.lstat(at).catch(() => null))?.isDirectory()) return null;
    }
    return join(at, parts.at(-1) as string);
  }

  private async ids(repo: RepoView): Promise<string[]> {
    const folder = await this.inside(repo, `${BOARDS_FOLDER}/x`, true);
    if (!folder) return [];
    const names = await fs.readdir(join(folder, "..")).catch(() => []);
    return names
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.slice(0, -".json".length))
      .filter((id) => boardIdSchema.safeParse(id).success)
      .sort();
  }

  private async listing(repo: RepoView, id: string): Promise<BoardListing> {
    const { file, board, problems } = await this.load(repo, id);
    const title = (file as { title?: unknown } | null)?.title;
    return {
      repoId: repo.id,
      game: repo.name,
      id,
      title: board?.title ?? (typeof title === "string" && title ? title.slice(0, 60) : id),
      ...(board?.about ? { about: board.about } : {}),
      ...(problems[0] ? { problem: problems[0] } : {}),
    };
  }

  private async load(repo: RepoView, id: string): Promise<Loaded> {
    const none = (problem: string): Loaded => ({
      file: null,
      board: null,
      data: {},
      problems: [problem],
    });
    const at = await this.inside(repo, `${BOARDS_FOLDER}/${id}.json`, true);
    const text = at && (await readPlainFile(at, BOARD_FILE_MAX_BYTES).catch(() => null));
    if (!text) return none(m.boardGone());
    const file = parsed(text);
    if (file === undefined) return none(m.boardUnreadable());
    const read = readBoard(file);
    if ("problems" in read) return { file, board: null, data: {}, problems: read.problems };
    const data: BoardData = {};
    const problems: string[] = [];
    for (const [name, path] of Object.entries(read.board.data)) {
      const from = await this.inside(repo, path);
      const held = from && (await readPlainFile(from, BOARD_DATA_MAX_BYTES).catch(() => null));
      const value = held ? parsed(held) : undefined;
      if (value === undefined) problems.push(m.boardDataUnreadable({ path }));
      else data[name] = value;
    }
    if (problems.length === 0) problems.push(...dataProblems(read.board, data));
    return { file, board: read.board, data, problems };
  }

  private async view(repo: RepoView, id: string, loaded: Loaded): Promise<BoardView> {
    const paths = Object.values(loaded.board?.data ?? {});
    const changed =
      paths.length > 0
        ? await git(repo.path, ["status", "--porcelain", "--", ...paths]).catch(() => "?")
        : "";
    const { file, data, problems } = loaded;
    return { repoId: repo.id, id, file, data, problems, kept: changed === "" };
  }

  private moved(repo: RepoView, id: string, board: Board, before: BoardData): void {
    const key = `${repo.id}\n${id}`;
    const held = this.moving.get(key);
    clearTimeout(held?.timer);
    const timer = setTimeout(() => {
      void this.settle(repo.id, id).catch((error) =>
        console.warn(`[boards] could not settle ${id}`, error),
      );
    }, BOARD_REST_MS);
    timer.unref?.();
    this.moving.set(key, { board, before: held?.before ?? before, timer });
  }

  private settle(repoId: string, id: string): Promise<void> {
    const key = `${repoId}\n${id}`;
    return this.inTurn(repoId, async (repo) => {
      const held = this.moving.get(key);
      if (!held) return;
      clearTimeout(held.timer);
      this.moving.delete(key);
      const { data } = await this.load(repo, id);
      const lines = changeLines(held.board, held.before, data);
      if (lines.length === 0) return;
      const files = Object.entries(held.board.data)
        .filter(([name]) => !sameValue(held.before[name], data[name]))
        .map(([, path]) => path);
      const commit = await this.keep(repo, held.board.title, files);
      const facts: BoardChangedFacts = {
        kind: "board-changed",
        board: held.board.title,
        files,
        lines,
        commit,
      };
      await this.deps.notebook.tellThoseWorkingOn({
        repoId,
        files,
        tell: (taskId) => this.deps.tell(taskId, facts),
      });
    });
  }

  /**
   * Keeps the changed files in the history of a project the app made, so a
   * crewmate's next working copy has them. In a folder the person brought,
   * their history is theirs, and the files are only written.
   */
  private async keep(repo: RepoView, title: string, files: string[]): Promise<string | null> {
    if (repo.setupKind !== "init" || files.length === 0) return null;
    try {
      await git(repo.path, ["add", "--", ...files]);
      // i18n-exempt: a commit's subject, in English like the project's others
      const subject = `feat(game): change ${title.replace(/\s+/g, " ")} on its board`;
      await git(repo.path, [
        ...APP_GIT_IDENTITY,
        "commit",
        "--only",
        "-m",
        subject,
        "--",
        ...files,
      ]);
      return (await git(repo.path, ["rev-parse", "--short", "HEAD"])).trim();
    } catch (error) {
      console.warn(`[boards] could not commit in ${repo.path}`, error);
      return null;
    }
  }
}

function parsed(text: string): Json | undefined {
  try {
    return JSON.parse(text.replace(/^\uFEFF/, "")) as Json;
  } catch {
    return undefined;
  }
}

/** The data with every edit in, or null when one no longer finds what the person saw. */
function applied(data: BoardData, edits: readonly BoardEdit[]): BoardData | null {
  let next: Json = data;
  for (const { at, was, now } of edits) {
    if (at.length < 2 && now === undefined) return null;
    if (!sameValue(valueAt(next, at), was)) return null;
    const after = withValue(next, at, now);
    if (after === null) return null;
    next = after;
  }
  return next as BoardData;
}
