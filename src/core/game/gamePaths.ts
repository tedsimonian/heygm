import { createHash, randomUUID } from "node:crypto";
import { constants, promises as fs } from "node:fs";
import { basename, extname, join } from "node:path";
import { picksOf } from "@shared/game/answers";
import type { GameBills } from "@shared/game/bills";
import {
  applyChange,
  GAME_FILE_MAX_BYTES,
  GAME_PICTURES_MAX,
  type GameListing,
  type GameStart,
  type GameView,
  JOURNEY_VERSION,
  type Journey,
  newJourney,
  type PastedFile,
  type PathChange,
  readJourney,
  stepStart,
} from "@shared/game/path";
import {
  askAgain,
  changeNotes,
  PLAYER_NOTES_MAX,
  PLAYERS_VERSION,
  type PlayerNote,
  type PlayerNoteView,
  type PlayersFile,
  playersFileSchema,
} from "@shared/game/players";
import type { GameRounds, RoundFix } from "@shared/game/rounds";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { APP_GIT_IDENTITY, git } from "../workspace/git";
import { readPlainFile, replaceFile } from "./gameFiles";
import { keepWholeGame } from "./gameHistory";
import { gamePages } from "./gamePages";
import type { KeepBuilding } from "./keepBuilding";
import type { RoundsKept } from "./roundsKept";

const GAME_FOLDER = "game";
const JOURNEY_FILE = "journey.json";
const JOURNEY_MAX_BYTES = 1024 * 1024;
const PLAYERS_FILE = "players.json";
const PLAYERS_MAX_BYTES = 16 * 1024 * 1024;
/** What a window can show of a file, by its ending. */
const SHOWN: Partial<Record<string, string>> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
};
const SHOWN_MAX_BYTES = 8 * 1024 * 1024;

type Read =
  | { kind: "none" }
  | { kind: "unreadable" | "newer" }
  | { kind: "journey"; journey: Journey };

/**
 * The one writer of a game's path (docs/game-path.md, "The files"): the
 * `game/` folder in the game's own project. Each change reads the file
 * again first, one at a time for each game, and a file it cannot read is
 * never written over.
 */
export class GamePaths {
  private readonly tails = new Map<string, Promise<unknown>>();

  constructor(
    private readonly deps: {
      repos: { list(): RepoView[]; get(id: string): RepoView | undefined };
      now?: () => Date;
      /** Whether there is something of this game to play now (`gamePlay.ts`). */
      playable?: (repo: RepoView) => Promise<boolean>;
      /** Told after a game's folder is written or found, so its notebook knows the project is a game. */
      written?: (repoId: string) => Promise<void>;
      /** How the work on a player's note ended, from its task; nothing while it goes on. */
      ended?: (taskId: string) => PlayerNoteView["ended"];
      /** Whether the plan's parts follow each other, which stays with this computer. */
      keepBuilding?: Pick<KeepBuilding, "view" | "choose" | "saved">;
      /** How each round of building went, which stays with this computer. */
      rounds?: Pick<RoundsKept, "ready" | "ended" | "card" | "answer" | "rounds">;
      /** What each game's finished work cost, from this computer's usage record. */
      bills?: () => GameBills[];
    },
  ) {}

  async list(): Promise<GameListing[]> {
    const read = await Promise.all(
      this.projects().map(async (repo): Promise<GameListing | null> => {
        const found = await this.read(repo);
        if (found.kind === "none") return null;
        if (found.kind !== "journey")
          return {
            repoId: repo.id,
            name: repo.name,
            step: null,
            engine: null,
            problem: found.kind,
          };
        const { name, step, answers, startedAt } = found.journey;
        const engine = answers.engine?.kind === "listed" ? answers.engine.id : null;
        const past = { startedAt, picks: picksOf(answers) };
        const playable = await this.playable(repo);
        return { repoId: repo.id, name, step, engine, past, ...playable, problem: null };
      }),
    );
    return read.filter((game) => game !== null);
  }

  async open(repoId: string): Promise<GameView> {
    const repo = this.project(repoId);
    return this.view(repo, this.journeyOf(await this.read(repo)));
  }

  /** Starts a path in a project; one that has a path already is opened as it is. */
  start(repoId: string, spec: GameStart): Promise<GameView> {
    return this.inTurn(repoId, async (repo) => {
      const found = await this.read(repo);
      if (found.kind !== "none") {
        await this.deps.written?.(repo.id);
        return this.view(repo, this.journeyOf(found));
      }
      const journey = newJourney(spec, this.now());
      return this.write(repo, journey, true);
    });
  }

  change(repoId: string, change: PathChange): Promise<GameView> {
    return this.inTurn(repoId, async (repo) => {
      const before = this.journeyOf(await this.read(repo));
      const after = applyChange(before, change, this.now());
      if (change.keepBuilding !== undefined) {
        this.deps.keepBuilding?.choose(repoId, change.keepBuilding);
        await this.deps.keepBuilding?.saved();
      }
      // First, so notes that cannot be kept leave the answers as they were.
      await this.changePlayers(repo, change, before.round);
      const gone = before.pictures.find((picture) => picture.file === change.removePicture);
      // Only the copy in the game goes; the person's own file stays where it is.
      if (gone)
        await fs.rm(join(await this.folder(repo, "art"), basename(gone.file)), { force: true });
      if (change.step?.id === "build" && change.step.to !== "active")
        // Numbers nobody could count never hold the step.
        await this.deps.rounds
          ?.ended(repoId, before.round, stepStart("build", before))
          .catch((error) => console.warn(`[game] could not count a round of ${repo.path}`, error));
      // A change of the game starts with nothing played, and its helper needs what is there now.
      const changing = change.played?.how === null;
      const keep = change.step !== undefined || change.leave === true || changing;
      return this.write(repo, after, keep);
    });
  }

  /**
   * Starts the work on one of the players' notes and keeps which task it is.
   * It holds the game's turn, so two presses never start the same work twice.
   */
  fixNote(
    repoId: string,
    noteId: string,
    start: (text: string, gathered?: PlayerNote) => Promise<{ taskId: string }>,
  ): Promise<GameView> {
    return this.inTurn(repoId, async (repo) => {
      const journey = this.journeyOf(await this.read(repo));
      const notes = await this.players(repo);
      const note = notes.find(({ id }) => id === noteId);
      if (!note) throw new Error(m.gameNoteGone());
      if (note.taskId) return this.view(repo, journey);
      // Its helper works in a copy made from the last save.
      await this.keep(repo);
      const { taskId } = await (note.kind ? start(note.text, note) : start(note.text));
      await this.writePlayers(
        repo,
        notes.map((one) => (one.id === noteId ? { ...one, to: "open", taskId } : one)),
      );
      return this.view(repo, journey);
    });
  }

  /**
   * The person's answer to the card about their last round; `start` begins
   * the work on the check they said yes to. It holds the game's turn, so two
   * presses never start the same work twice.
   */
  answerRound(
    repoId: string,
    round: number,
    start?: (fix: RoundFix) => Promise<{ taskId: string }>,
  ): Promise<GameView> {
    return this.inTurn(repoId, async (repo) => {
      const journey = this.journeyOf(await this.read(repo));
      // Its helper works in a copy made from the last save.
      if (start) await this.keep(repo);
      await this.deps.rounds?.answer(repoId, round, start);
      return this.view(repo, journey);
    });
  }

  /** What the next work is likely to cost, as real bills of the work before it. */
  bills(): GameBills[] {
    return this.deps.bills?.() ?? [];
  }

  /** How every round of every game went, for Usage. A game with no round yet is left out. */
  async rounds(): Promise<GameRounds[]> {
    const games = await Promise.all(
      (await this.list()).map(async ({ repoId, name }) => ({
        repoId,
        name,
        rounds: (await this.deps.rounds?.rounds(repoId)) ?? [],
      })),
    );
    return games.filter(({ rounds }) => rounds.length > 0);
  }

  /** The notes as their file holds them, for what gathers more. */
  notes(repoId: string): Promise<PlayerNoteView[]> {
    return this.inTurn(repoId, async (repo) => {
      this.journeyOf(await this.read(repo));
      return (await this.players(repo)).map((note) => this.withEnd(note));
    });
  }

  /**
   * Puts what the app gathered from players into the notes (`playerSort.ts`),
   * in the game's turn, so a choice the person made meanwhile stands.
   */
  gatherNotes(
    repoId: string,
    join: (notes: readonly PlayerNoteView[], round: number) => PlayerNote[],
  ): Promise<void> {
    return this.inTurn(repoId, async (repo) => {
      const { round } = this.journeyOf(await this.read(repo));
      const before = await this.players(repo);
      const after = join(
        before.map((note) => this.withEnd(note)),
        round,
      ).map(({ ended: _, ...note }: PlayerNoteView) => note);
      if (JSON.stringify(after) !== JSON.stringify(before)) await this.writePlayers(repo, after);
    });
  }

  /** An approved plan ends the Plan step, whichever screen the yes was given on. */
  async planApproved(repoId: string): Promise<void> {
    const games = await this.list();
    if (games.find((game) => game.repoId === repoId)?.step !== "plan") return;
    await this.change(repoId, { set: { gamePlan: "yes" }, step: { id: "plan", to: "passed" } });
  }

  /**
   * Commits what the path wrote since the last step, before a task's work is
   * merged into the folder at `path`: an answer or a play not committed yet
   * would otherwise refuse the merge.
   */
  async keepBeforeLanding(path: string): Promise<void> {
    const repo = this.projects().find((one) => one.path === path);
    if (!repo || (await this.read(repo)).kind !== "journey") return;
    await this.inTurn(repo.id, (now) => this.keep(now));
  }

  /** Copies a picture or any other file on this computer, or a pasted one, into the game's `art` folder. */
  addPicture(repoId: string, from: string | PastedFile, mine: boolean): Promise<GameView> {
    return this.inTurn(repoId, async (repo) => {
      const journey = this.journeyOf(await this.read(repo));
      const path = typeof from === "string" ? from : from.name;
      const kind = /^\.[a-z0-9]{1,10}$/.exec(extname(path).toLowerCase())?.[0] ?? "";
      if (journey.pictures.length >= GAME_PICTURES_MAX) throw new Error(m.gamePicturesFull());
      if (typeof from === "string") {
        const stat = await fs.stat(path).catch(() => null);
        if (!stat?.isFile()) throw new Error(m.gamePictureGone());
        if (stat.size > GAME_FILE_MAX_BYTES) throw new Error(m.gamePictureTooLarge());
      }
      const folder = await this.folder(repo, "art");
      const base =
        basename(path, extname(path))
          .normalize("NFKD")
          .replace(/[^\w-]+/g, "-")
          .replace(/^-+|-+$/g, "")
          .slice(0, 60) || "file";
      const file = await copyUnderFreeName(from, folder, base, kind);
      const picture = { file, mine, at: this.now() };
      return this.write(repo, { ...journey, pictures: [...journey.pictures, picture] }, false);
    });
  }

  /** A picture of the game to show, or null for another kind of file or one too big to show. */
  async picture(repoId: string, file: string): Promise<{ type: string; data: string } | null> {
    const repo = this.project(repoId);
    const { pictures } = this.journeyOf(await this.read(repo));
    const type = SHOWN[extname(file).toLowerCase()];
    if (!type || !pictures.some((picture) => picture.file === file)) return null;
    const path = join(await this.folder(repo, "art"), basename(file));
    const stat = await fs.lstat(path).catch(() => null);
    if (!stat?.isFile() || stat.size > SHOWN_MAX_BYTES) return null;
    return { type, data: (await fs.readFile(path)).toString("base64") };
  }

  private now(): string {
    return (this.deps.now?.() ?? new Date()).toISOString();
  }

  private projects(): RepoView[] {
    return this.deps.repos.list().filter((repo) => repo.kind === "project");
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

  /** The game's folder, made when absent. A link in its place could lead anywhere, so it is refused. */
  private async folder(repo: RepoView, ...inside: string[]): Promise<string> {
    let path = repo.path;
    for (const part of [GAME_FOLDER, ...inside]) {
      path = join(path, part);
      await fs.mkdir(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "EEXIST") throw error;
      });
      if (!(await fs.lstat(path)).isDirectory()) throw new Error(m.gameFolderRefused({ path }));
    }
    return path;
  }

  private async read(repo: RepoView): Promise<Read> {
    const folder = join(repo.path, GAME_FOLDER);
    const text = await (async () => {
      const at = await fs.lstat(folder).catch(() => null);
      if (!at) return null;
      if (!at.isDirectory()) return null;
      return readPlainFile(join(folder, JOURNEY_FILE), JOURNEY_MAX_BYTES);
    })().catch(() => undefined);
    if (text === null) return { kind: "none" };
    if (text === undefined) return { kind: "unreadable" };
    let raw: unknown;
    try {
      raw = JSON.parse(text);
    } catch {
      return { kind: "unreadable" };
    }
    const version = (raw as { version?: unknown } | null)?.version;
    if (typeof version === "number" && version > JOURNEY_VERSION) return { kind: "newer" };
    const journey = readJourney(raw);
    return journey ? { kind: "journey", journey } : { kind: "unreadable" };
  }

  /** What players said, oldest first. A file that cannot be read throws and is never written over. */
  private async players(repo: RepoView): Promise<PlayerNote[]> {
    try {
      const text = await readPlainFile(
        join(await this.folder(repo), PLAYERS_FILE),
        PLAYERS_MAX_BYTES,
      );
      return text === null ? [] : playersFileSchema.parse(JSON.parse(text)).notes;
    } catch {
      throw new Error(m.gameNotesUnreadable());
    }
  }

  private async writePlayers(repo: RepoView, notes: PlayerNote[]): Promise<void> {
    const file: PlayersFile = { version: PLAYERS_VERSION, notes };
    await replaceFile(
      join(await this.folder(repo), PLAYERS_FILE),
      `${JSON.stringify(file, null, 2)}\n`,
    );
  }

  private async changePlayers(
    repo: RepoView,
    { players, again }: PathChange,
    round: number,
  ): Promise<void> {
    if (!players && !again) return;
    // A round begins all the same when the notes cannot be read.
    const before = await this.players(repo).catch((error) => {
      if (players) throw error;
      return null;
    });
    if (!before) return;
    const now = {
      at: this.now(),
      round,
      id: () => randomUUID().slice(0, 8),
      ended: (taskId: string) => this.deps.ended?.(taskId),
    };
    const changed = players ? changeNotes(before, players, now) : before;
    const after = again ? askAgain(changed) : changed;
    if (after.length > PLAYER_NOTES_MAX) throw new Error(m.gameNotesFull());
    if (JSON.stringify(after) !== JSON.stringify(before)) await this.writePlayers(repo, after);
  }

  private journeyOf(read: Read): Journey {
    if (read.kind === "journey") return read.journey;
    if (read.kind === "none") throw new Error(m.gamePathMissing());
    throw new Error(read.kind === "newer" ? m.gamePathNewer() : m.gamePathUnreadable());
  }

  private async write(repo: RepoView, journey: Journey, keep: boolean): Promise<GameView> {
    const folder = await this.folder(repo);
    const pages = { ...journey.pages };
    for (const [name, text] of Object.entries(gamePages(journey))) {
      const path = join(folder, name);
      const there = await readPlainFile(path, JOURNEY_MAX_BYTES).catch(() => undefined);
      // A page changed by hand, or one that was there before the path, is the person's.
      if (there !== null && (there === undefined || digest(there) !== pages[name])) continue;
      if (there !== text) await replaceFile(path, text);
      pages[name] = digest(text);
    }
    const next = { ...journey, pages };
    await replaceFile(join(folder, JOURNEY_FILE), `${JSON.stringify(next, null, 2)}\n`);
    if (keep) await this.keep(repo);
    await this.deps.written?.(repo.id);
    return this.view(repo, next);
  }

  private async view(repo: RepoView, journey: Journey): Promise<GameView> {
    const folder = join(repo.path, GAME_FOLDER);
    const ownPages: string[] = [];
    for (const [name] of Object.entries(gamePages(journey))) {
      const there = await readPlainFile(join(folder, name), JOURNEY_MAX_BYTES).catch(
        () => undefined,
      );
      if (there !== null && (there === undefined || digest(there) !== journey.pages[name]))
        ownPages.push(name);
    }
    const changed = await git(repo.path, ["status", "--porcelain", "--", GAME_FOLDER]).catch(
      () => "?",
    );
    await this.deps.rounds?.ready;
    const roundDone = this.deps.rounds?.card(repo.id);
    return {
      repoId: repo.id,
      folder,
      journey,
      ownPages,
      kept: changed === "",
      players: await this.players(repo).then(
        (notes) => notes.map((note) => this.withEnd(note)),
        () => null,
      ),
      ...(await this.playable(repo)),
      ...(this.deps.keepBuilding ? { keepBuilding: this.deps.keepBuilding.view(repo.id) } : {}),
      ...(roundDone ? { roundDone } : {}),
    };
  }

  private withEnd(note: PlayerNote): PlayerNoteView {
    const ended = note.taskId ? this.deps.ended?.(note.taskId) : undefined;
    return ended ? { ...note, ended } : note;
  }

  private async playable(repo: RepoView): Promise<{ playable?: boolean }> {
    const playable = await this.deps.playable?.(repo).catch(() => false);
    return playable === undefined ? {} : { playable };
  }

  /**
   * Keeps the `game/` folder in the history of a project the app made, so a
   * helper's working copy has it. In a folder the person brought, their
   * own history is theirs, and the files are only written; one that came
   * without a history gets the whole game kept (`gameHistory.ts`). A project
   * in the middle of a merge keeps it at the next step.
   */
  private async keep(repo: RepoView): Promise<void> {
    if (repo.setupKind !== "init" && repo.setupKind !== "adopt") return;
    try {
      if (repo.setupKind === "adopt") return await keepWholeGame(repo.path);
      await git(repo.path, ["add", "--", GAME_FOLDER]);
      if (!(await git(repo.path, ["status", "--porcelain", "--", GAME_FOLDER]))) return;
      // i18n-exempt: a commit's subject, in English like the project's others
      await git(repo.path, [
        ...APP_GIT_IDENTITY,
        "commit",
        "--only",
        "-m",
        "docs(game): save the game's plan",
        "--",
        GAME_FOLDER,
      ]);
    } catch (error) {
      console.warn(`[game] could not commit the plan in ${repo.path}`, error);
    }
  }
}

const digest = (text: string) => createHash("sha256").update(text).digest("hex");

async function copyUnderFreeName(
  from: string | PastedFile,
  folder: string,
  base: string,
  kind: string,
) {
  for (let n = 1; ; n++) {
    const name = n === 1 ? `${base}${kind}` : `${base}-${n}${kind}`;
    try {
      if (typeof from === "string")
        await fs.copyFile(from, join(folder, name), constants.COPYFILE_EXCL);
      else await fs.writeFile(join(folder, name), Buffer.from(from.data, "base64"), { flag: "wx" });
      return name;
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== "EEXIST" || n >= 1000) throw error;
    }
  }
}
