import { promises as fs } from "node:fs";
import { join } from "node:path";
import {
  coversFile,
  GAME_NOTEBOOK_FOLDER,
  GAME_NOTEBOOK_LIMITS,
  type GameDecision,
  type GameFact,
  type GameNotebookPage,
  type GameNotebookView,
  gameAreaSchema,
  gameFactSchema,
  gameNotebookPageSchema,
} from "@shared/game/notebook";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import type { TaskRecord } from "../storage/taskRecords";
import { APP_GIT_IDENTITY, git } from "../workspace/git";
import { readPlainFile, replaceFile } from "./gameFiles";
import type { GameNotebookReads } from "./gameNotebookReads";
import type { GameNotebookInput } from "./gameNotebookTool";
import {
  type GameNotebookWaiting,
  landWaiting,
  type WaitingPage,
  waitingFrom,
  withWaiting,
} from "./gameNotebookWaiting";
import type { GameNotebookChangedFacts } from "./gameNotebookWakes";
import { landedChange, whereWords } from "./newestChanges";

const PAGE_MAX_BYTES = 256 * 1024;

// i18n-exempt: a file in the project, in English like its commits; helpers read it too
const README = `# This folder belongs to HeyGM

HeyGM keeps what was decided about this game here, one file for each part of the game.
Every AI helper reads it, so nobody forgets what the game is meant to be.

- HeyGM is the only writer. Ask it to change something instead of editing a file, so everyone working on that part is told.
- The newest version is the one in the project's own folder. A copy on a branch may be old.
- The game itself never needs this folder to run.
`;

type LiveTask = {
  id: string;
  key: string;
  worktreeDir?: string | null;
  activity?: TaskRecord["activity"];
};

/** A job whose work is in the game, and the versions around that work where a local merge recorded them. */
type LandedJob = { repoId: string; key: string; from?: string; to?: string };
type BroughtIn = { by: string; where: string; paths: string[] };

/**
 * A game's notebook (docs/game-notebook.md): the one reader and writer of
 * `.heygm/notebook/` in the game's own folder. A change names the revision it
 * was made from, and those at work on that area hear of it.
 */
export class GameNotebook {
  private readonly games = new Set<string>();
  private readonly tails = new Map<string, Promise<unknown>>();
  /** The jobs with words waiting, so a change of any other task costs no read. */
  private readonly waitingTasks: Set<string>;

  constructor(
    private readonly deps: {
      repos: { get(id: string): RepoView | undefined };
      reads: Pick<GameNotebookReads, "note" | "readers">;
      /** The started tasks of a project, one waiting on the person included. */
      atWork: (repoId: string) => LiveTask[];
      /** What jobs wrote whose own work is not in the game yet. */
      waiting: Pick<GameNotebookWaiting, "save" | "of" | "tasks" | "end">;
      /** Whether a job closed with its work in the game. */
      inGame: (taskId: string) => boolean;
      landed: (taskId: string) => LandedJob | undefined;
      tell: (taskId: string, facts: GameNotebookChangedFacts) => void;
      now: () => number;
    },
  ) {
    this.waitingTasks = new Set(deps.waiting.tasks());
  }

  /** Whether a project was a game when it was last looked at (`look`). */
  isGame(repoId: string): boolean {
    return this.games.has(repoId);
  }

  /** Whether a project is a game right now. */
  async lookAt(repoId: string): Promise<boolean> {
    await this.look([repoId]);
    return this.isGame(repoId);
  }

  /** Looks whether each project is a game: it has a path, a first version or a notebook. */
  async look(repoIds: readonly string[]): Promise<void> {
    await Promise.all(
      repoIds.map(async (id) => {
        const repo = this.deps.repos.get(id);
        if (repo?.kind !== "project") return;
        const marks = ["game/journey.json", "game/vision.md", GAME_NOTEBOOK_FOLDER];
        const there = await Promise.all(marks.map((mark) => isThere(join(repo.path, mark))));
        if (there.some(Boolean)) this.games.add(id);
        else this.games.delete(id);
      }),
    );
  }

  /** The areas a game's notebook has pages on. */
  async areas(repoId: string): Promise<string[]> {
    const repo = this.deps.repos.get(repoId);
    if (!repo) return [];
    const names = await fs.readdir(join(repo.path, GAME_NOTEBOOK_FOLDER)).catch(() => []);
    return names
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.slice(0, -".json".length))
      .filter((area) => gameAreaSchema.safeParse(area).success)
      .sort();
  }

  /** Every page, for the person to look through. */
  async open(repoId: string): Promise<GameNotebookView> {
    const repo = this.project(repoId);
    return this.pages(repo, await this.areas(repo.id));
  }

  /** The person's own change on the game's page; it makes the fact theirs. */
  decide(
    repoId: string,
    { area, revision, id, says, why }: GameDecision,
  ): Promise<GameNotebookView> {
    return this.inTurn(repoId, async () => {
      const repo = this.project(repoId);
      const [found] = await this.pages(repo, [area]);
      const was = found?.page;
      const old = was?.facts.find((fact) => fact.id === id);
      if (was?.revision !== revision || !old) throw new Error(m.gameDecisionMoved());
      if (says === old.says && why === old.why && old.from === "person") return this.open(repoId);
      const at = new Date(this.deps.now()).toISOString();
      const facts = says
        ? was.facts.map((fact) =>
            fact === old
              ? { id, says, ...(why ? { why } : {}), from: "person" as const, task: "", at }
              : fact,
          )
        : was.facts.filter((fact) => fact !== old);
      const lines = [says ? changedLine(id, says, old) : removedLine(old)];
      await this.save(repo, area, { ...was, revision: revision + 1, facts }, lines, {
        // i18n-exempt: a wake's line, served to a model
        name: "the person, on the game's page",
      });
      return this.open(repoId);
    });
  }

  /**
   * Writes what a job kept waiting once its work is in the game: of the tasks
   * named, or of all. A job dropped or left out writes nothing, and its words
   * stay with it in case the person opens it again.
   */
  async settle(taskIds: Iterable<string> = [...this.waitingTasks]): Promise<void> {
    for (const taskId of taskIds)
      if (this.waitingTasks.has(taskId) && this.deps.inGame(taskId))
        await this.landWords(taskId, await this.broughtIn(taskId));
  }

  /**
   * A job's work just came into the game: its words are written, and each
   * helper at work is told once what changed and where. One the words do not
   * reach hears of it only while it runs and its own copy changed a file that
   * came in, since each notice costs an answer.
   */
  async cameIn(repoId: string, taskId: string): Promise<void> {
    if (!this.deps.inGame(taskId)) return;
    const brought = await this.broughtIn(taskId);
    const told = this.waitingTasks.has(taskId) ? await this.landWords(taskId, brought) : [];
    if (!brought || !this.isGame(repoId)) return;
    const repo = this.project(repoId);
    for (const task of this.deps.atWork(repoId)) {
      if (task.id === taskId || told.includes(task.id) || task.activity !== "running") continue;
      const own = await changedFiles(repo.path, task.worktreeDir);
      if (!own.some((path) => brought.paths.includes(path))) continue;
      this.deps.tell(task.id, {
        kind: "game-notebook-changed",
        by: brought.by,
        lines: [],
        where: brought.where,
      });
    }
  }

  /** What a landed job changed, from git; nothing when its merge named no versions. */
  private async broughtIn(taskId: string): Promise<BroughtIn | undefined> {
    const job = this.deps.landed(taskId);
    const repo = job ? this.deps.repos.get(job.repoId) : undefined;
    if (!job?.from || !job.to || !repo) return undefined;
    const change = await landedChange(repo.path, job.from, job.to).catch(() => undefined);
    return change?.paths.length
      ? { by: job.key, where: whereWords(change), paths: change.paths }
      : undefined;
  }

  /** Writes a landed job's waiting words; answers who was told. */
  private async landWords(taskId: string, brought: BroughtIn | undefined): Promise<string[]> {
    this.waitingTasks.delete(taskId);
    const told: string[] = [];
    for (const { projectId, area } of this.deps.waiting.of(taskId))
      await this.inTurn(projectId, () => this.land(projectId, taskId, area, brought))
        .then((ids) => told.push(...ids))
        .catch((error) => {
          // Kept for the next start.
          console.warn(`[game] could not write ${taskId}'s words on ${area}`, error);
        });
    return told;
  }

  private async land(
    repoId: string,
    taskId: string,
    area: string,
    brought: BroughtIn | undefined,
  ): Promise<string[]> {
    const kept = this.deps.waiting.of(taskId).find((each) => each.area === area);
    if (!kept) return [];
    const repo = this.project(repoId);
    const there = (await this.areas(repo.id)).includes(area);
    const [found] = there ? await this.pages(repo, [area]) : [];
    if (found && !found.page) throw new Error("its page cannot be read");
    const was = found?.page ?? null;
    const { files, facts, changed } = landWaiting(was, kept.page);
    const lines = changed.flatMap(({ id, old }) => {
      const fact = facts.find((each) => each.id === id);
      return fact ? [changedLine(id, fact.says, old)] : old ? [removedLine(old)] : [];
    });
    let told: string[] = [];
    if (lines.length > 0 || JSON.stringify(files) !== JSON.stringify(was?.files ?? [])) {
      const page = gameNotebookPageSchema.parse({
        version: 1,
        revision: (was?.revision ?? 0) + 1,
        files,
        facts,
      });
      const name = this.deps.landed(taskId)?.key ?? taskId;
      told = await this.save(repo, area, page, lines, { taskId, name, where: brought?.where });
    }
    this.deps.waiting.end(taskId, area);
    return told;
  }

  /** One `game_notebook` call, answered in the words the model reads. */
  answer(reader: { repoId: string; taskId: string }, input: GameNotebookInput): Promise<string> {
    return input.action === "write" ? this.write(reader, input) : this.read(reader, input);
  }

  /**
   * Tells everyone at work on some files of a game, and nobody else: those
   * who read a page covering one of them, and those whose working copy
   * changed one of them.
   */
  async tellThoseWorkingOn(change: {
    repoId: string;
    files: readonly string[];
    /** The page that changed, when it is a page. */
    area?: string;
    exceptTaskId?: string;
    tell: (taskId: string) => void;
  }): Promise<string[]> {
    const repo = this.project(change.repoId);
    const areas = new Set(change.area ? [change.area] : []);
    if (!change.area)
      for (const { area, page } of await this.pages(repo, await this.areas(repo.id)))
        if (page && change.files.some((file) => coversFile(page.files, file))) areas.add(area);
    const readers = new Set([...areas].flatMap((area) => this.deps.reads.readers(repo.id, area)));
    const told: string[] = [];
    for (const task of this.deps.atWork(repo.id)) {
      if (task.id === change.exceptTaskId) continue;
      const works =
        readers.has(task.id) ||
        (change.files.length > 0 &&
          (await changedFiles(repo.path, task.worktreeDir)).some((path) =>
            coversFile(change.files, path),
          ));
      if (!works) continue;
      change.tell(task.id);
      told.push(task.id);
    }
    return told;
  }

  private async read(
    reader: { repoId: string; taskId: string },
    input: GameNotebookInput,
  ): Promise<string> {
    const repo = this.project(reader.repoId);
    const there = await this.areas(repo.id);
    const waiting = this.waitingOn(repo.id);
    if (!input.areas?.length) {
      const pages = await this.pages(repo, there);
      const extra = [...waiting.keys()].filter((area) => !there.includes(area)).sort();
      // i18n-exempt: a tool answer served to a model
      if (pages.length + extra.length === 0)
        return "No pages yet. Write the first with revision 0.";
      return [
        ...pages.map(({ area, page }) =>
          // i18n-exempt: a tool answer served to a model
          page ? `${area}: ${page.facts.map((fact) => fact.id).join(", ")}` : `${area}: unreadable`,
        ),
        // i18n-exempt: a tool answer served to a model
        ...extra.map((area) => `${area}: no page yet, only words of a job under way`),
      ].join("\n");
    }
    const missing = input.areas.filter((area) => !there.includes(area) && !waiting.has(area));
    const pages = await this.pages(
      repo,
      input.areas.filter((area) => there.includes(area)),
    );
    for (const { area, page } of pages)
      if (page) this.deps.reads.note(repo.id, area, reader.taskId, page.revision, this.deps.now());
    const underWay = input.areas.flatMap((area) => {
      const lines = (waiting.get(area) ?? []).flatMap(({ task, page }) =>
        page.changes.map(({ id, fact }) => waitingLine(id, fact, task.id === reader.taskId, task)),
      );
      return lines.length
        ? [`${underWayWords(area, there.includes(area))}\n${lines.join("\n")}`]
        : [];
    });
    return [
      ...pages.map(({ area, page }) => (page ? pageWords(area, page) : unreadable(area))),
      ...underWay,
      // i18n-exempt: a tool answer served to a model
      ...(missing.length
        ? [`No page: ${missing.join(", ")}. Pages: ${there.join(", ") || "none"}.`]
        : []),
    ].join("\n\n");
  }

  /** What jobs still under way wrote, by area. */
  private waitingOn(repoId: string): Map<string, { task: LiveTask; page: WaitingPage }[]> {
    const areas = new Map<string, { task: LiveTask; page: WaitingPage }[]>();
    for (const task of this.deps.atWork(repoId)) {
      if (!this.waitingTasks.has(task.id)) continue;
      for (const { area, page } of this.deps.waiting.of(task.id))
        areas.set(area, [...(areas.get(area) ?? []), { task, page }]);
    }
    return areas;
  }

  private write(
    writer: { repoId: string; taskId: string },
    input: GameNotebookInput,
  ): Promise<string> {
    return this.inTurn(writer.repoId, async () => {
      const repo = this.project(writer.repoId);
      const area = gameAreaSchema.safeParse(input.area);
      if (!area.success)
        // i18n-exempt: a tool answer served to a model
        return "Nothing written. Name area in lowercase words joined by hyphens, such as boss-fights.";
      const there = await this.areas(repo.id);
      const [found] = there.includes(area.data) ? await this.pages(repo, [area.data]) : [];
      if (found && !found.page) return unreadable(area.data);
      const was = found?.page ?? null;
      if ((input.revision ?? -1) !== (was?.revision ?? 0)) {
        if (was)
          this.deps.reads.note(repo.id, area.data, writer.taskId, was.revision, this.deps.now());
        // i18n-exempt: a tool answer served to a model
        return `Nothing written: you did not work from the newest page. ${was ? `Here it is; write again from it.\n\n${pageWords(area.data, was)}` : "There is no page yet; write it with revision 0."}`;
      }
      if (!was && there.length >= GAME_NOTEBOOK_LIMITS.areas)
        // i18n-exempt: a tool answer served to a model
        return `Nothing written: a game keeps at most ${GAME_NOTEBOOK_LIMITS.areas} pages. Put it on one that is there.`;

      const task = this.deps.atWork(repo.id).find(({ id }) => id === writer.taskId);
      // Work in a copy of its own is not in the game yet, so its words wait for it.
      const waits = Boolean(task?.worktreeDir && task.worktreeDir !== repo.path);
      const before = waits
        ? this.deps.waiting.of(writer.taskId).find((each) => each.area === area.data)?.page
        : undefined;
      const seen = withWaiting(was, before);
      const facts = new Map(seen.facts.map((fact) => [fact.id, fact]));
      const lines: string[] = [];
      for (const id of input.drop ?? []) {
        const old = facts.get(id);
        if (!old) continue;
        if (old.from === "person") return personsOwn(old);
        facts.delete(id);
        lines.push(removedLine(old));
      }
      for (const given of input.facts ?? []) {
        const old = facts.get(given.id);
        if (old && old.says === given.says && old.why === given.why && old.from === given.from)
          continue;
        if (old?.from === "person" && given.from !== "person") return personsOwn(old);
        const fact = gameFactSchema.safeParse({
          ...given,
          task: task?.key ?? writer.taskId,
          at: new Date(this.deps.now()).toISOString(),
        });
        if (!fact.success)
          // i18n-exempt: a tool answer served to a model
          return `Nothing written: each fact needs an id in lowercase words joined by hyphens, and says and why of at most ${GAME_NOTEBOOK_LIMITS.says} characters. Refused: ${given.id}.`;
        facts.set(fact.data.id, fact.data);
        lines.push(changedLine(fact.data.id, fact.data.says, old));
      }
      const files = input.files ?? seen.files;
      if (lines.length === 0 && JSON.stringify(files) === JSON.stringify(seen.files))
        // i18n-exempt: a tool answer served to a model
        return "Nothing to write: the page says that already.";
      const next = gameNotebookPageSchema.safeParse({
        version: 1,
        revision: (was?.revision ?? 0) + 1,
        files,
        facts: [...facts.values()],
      });
      if (!next.success)
        // i18n-exempt: a tool answer served to a model
        return `Nothing written: a page holds at most ${GAME_NOTEBOOK_LIMITS.facts} facts and names at most ${GAME_NOTEBOOK_LIMITS.files} files. Merge facts that say one thing, or start another area.`;

      if (waits) {
        this.deps.waiting.save(
          repo.id,
          writer.taskId,
          area.data,
          waitingFrom(was, next.data, before),
        );
        this.waitingTasks.add(writer.taskId);
        this.deps.reads.note(
          repo.id,
          area.data,
          writer.taskId,
          was?.revision ?? 0,
          this.deps.now(),
        );
        // i18n-exempt: a tool answer served to a model
        return `Kept with your work: ${area.data} gets it when your work is in the game, and nobody does if it is discarded. The page stays at revision ${was?.revision ?? 0}.`;
      }
      const { length: told } = await this.save(repo, area.data, next.data, lines, {
        taskId: writer.taskId,
        name: task?.key ?? writer.taskId,
      });
      // i18n-exempt: a tool answer served to a model
      return `Written: ${area.data}, revision ${next.data.revision}. ${told ? `Told ${told} other ${told === 1 ? "helper" : "helpers"} at work on it.` : "Nobody else is at work on it."}`;
    });
  }

  /** Writes a checked page and tells those at work on it; answers who was told. */
  private async save(
    repo: RepoView,
    area: string,
    page: GameNotebookPage,
    lines: string[],
    by: { taskId?: string; name: string; where?: string },
  ): Promise<string[]> {
    const folder = await this.folder(repo);
    await replaceFile(join(folder, `${area}.json`), `${JSON.stringify(page, null, 2)}\n`);
    await this.keep(repo);
    const note = (taskId: string) =>
      this.deps.reads.note(repo.id, area, taskId, page.revision, this.deps.now());
    if (by.taskId) note(by.taskId);
    if (lines.length === 0) return [];
    return this.tellThoseWorkingOn({
      repoId: repo.id,
      files: page.files,
      area,
      ...(by.taskId ? { exceptTaskId: by.taskId } : {}),
      tell: (taskId) => {
        this.deps.tell(taskId, {
          kind: "game-notebook-changed",
          area,
          by: by.name,
          lines,
          ...(by.where ? { where: by.where } : {}),
        });
        note(taskId);
      },
    });
  }

  private project(repoId: string): RepoView {
    const repo = this.deps.repos.get(repoId);
    if (repo?.kind !== "project") throw new Error(`No game project ${repoId}`);
    return repo;
  }

  private pages(repo: RepoView, areas: readonly string[]): Promise<GameNotebookView> {
    return Promise.all(
      areas.map(async (area) => {
        const text = await readPlainFile(
          join(repo.path, GAME_NOTEBOOK_FOLDER, `${area}.json`),
          PAGE_MAX_BYTES,
        ).catch(() => null);
        try {
          const page = gameNotebookPageSchema.safeParse(JSON.parse(text ?? ""));
          return { area, page: page.success ? page.data : null };
        } catch {
          return { area, page: null };
        }
      }),
    );
  }

  /** The notebook's folder, made with its note when absent; a link on the way could lead anywhere. */
  private async folder(repo: RepoView): Promise<string> {
    let path = repo.path;
    for (const part of GAME_NOTEBOOK_FOLDER.split("/")) {
      path = join(path, part);
      await fs.mkdir(path).catch((error: NodeJS.ErrnoException) => {
        if (error.code !== "EEXIST") throw error;
      });
      if (!(await fs.lstat(path)).isDirectory()) throw new Error(`${path} is not a folder`);
    }
    const readme = join(path, "README.md");
    if (!(await isThere(readme))) await replaceFile(readme, README);
    return path;
  }

  /** Keeps the notebook in the history of a project the app made; in a folder the person brought, their history is theirs. */
  private async keep(repo: RepoView): Promise<void> {
    if (repo.setupKind !== "init") return;
    try {
      await git(repo.path, ["add", "--", GAME_NOTEBOOK_FOLDER]);
      await git(repo.path, [
        ...APP_GIT_IDENTITY,
        "commit",
        "--only",
        "-m",
        // i18n-exempt: a commit's subject, in English like the project's others
        "docs(game): keep the game's notebook",
        "--",
        GAME_NOTEBOOK_FOLDER,
      ]);
    } catch (error) {
      console.warn(`[game] could not commit the notebook in ${repo.path}`, error);
    }
  }

  private inTurn<T>(repoId: string, run: () => Promise<T>): Promise<T> {
    const result = (this.tails.get(repoId) ?? Promise.resolve()).then(run);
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
}

const isThere = (path: string) =>
  fs.lstat(path).then(
    () => true,
    () => false,
  );

// i18n-exempt: a wake's line, served to a model
const removedLine = (old: GameFact) => `${old.id}: removed (was: ${old.says})`;
const changedLine = (id: string, says: string, old: GameFact | undefined) =>
  // i18n-exempt: a wake's line, served to a model
  `${id}: ${says}${old ? ` (was: ${old.says})` : ""}`;

// i18n-exempt: a tool answer served to a model
const underWayWords = (area: string, page: boolean) =>
  // i18n-exempt: a tool answer served to a model
  `${area}${page ? "" : ", no page yet (write it with revision 0)"}, written by jobs whose work is not in the game yet and may never be:`;
const waitingLine = (id: string, fact: GameFact | null, own: boolean, task: LiveTask) =>
  // i18n-exempt: a tool answer served to a model
  `- ${id}: ${fact ? fact.says : "removed"} (${own ? "yours" : task.key})`;

function pageWords(area: string, page: GameNotebookPage): string {
  // i18n-exempt: a tool answer served to a model
  const files = page.files.length ? `\nFiles: ${page.files.join(", ")}` : "";
  // i18n-exempt: a tool answer served to a model
  return `${area}, revision ${page.revision}${files}\n${page.facts
    .map(
      (fact) =>
        `- ${fact.id}: ${fact.says}${fact.why ? ` Why: ${fact.why}` : ""}${fact.from === "person" ? " (the person decided)" : ""}`,
    )
    .join("\n")}`;
}

function unreadable(area: string): string {
  // i18n-exempt: a tool answer served to a model
  return `The page ${area} cannot be read, so nothing is changed there. Say so in your report: the person can bring back its last version from the project's history.`;
}

/** Only the person's own word changes what the person decided. */
function personsOwn(fact: GameFact): string {
  // i18n-exempt: a tool answer served to a model
  return `Nothing written: the person decided "${fact.id}" (${fact.says}). Only they change it: ask in your report, and once they say so write it with from "person".`;
}

/** Every file a task's working copy changed since it left the project's own branch, committed or not. */
async function changedFiles(repoDir: string, copy: string | null | undefined): Promise<string[]> {
  if (!copy || copy === repoDir || !(await isThere(copy))) return [];
  try {
    const main = await git(repoDir, ["rev-parse", "HEAD"]);
    const base = await git(copy, ["merge-base", "HEAD", main]);
    const listed = await Promise.all([
      git(copy, ["diff", "--name-only", "-z", base], { trim: false }),
      git(copy, ["ls-files", "--others", "--exclude-standard", "-z"], { trim: false }),
    ]);
    return listed.flatMap((names) => names.split("\0").filter(Boolean));
  } catch {
    return [];
  }
}
