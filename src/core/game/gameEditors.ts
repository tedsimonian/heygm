import { promises as fs } from "node:fs";
import { dirname, extname, join, relative, sep } from "node:path";
import { changeLines } from "@shared/editors/changes";
import { type Json, sameValue, withEdits } from "@shared/editors/data";
import {
  dataProblems,
  EDITOR_DATA_MAX_BYTES,
  EDITOR_FILE,
  EDITOR_FILE_MAX_BYTES,
  EDITORS_FOLDER,
  type Editor,
  type EditorData,
  type EditorListing,
  type EditorSave,
  type EditorSaved,
  type EditorView,
  editedOf,
  editorIdSchema,
  listOf,
  mayEdit,
  readEditor,
  sourceOf,
} from "@shared/editors/editor";
import {
  GAME_PIECE_BYTES,
  type GamePiece,
  type GameRunAsk,
  type GameRunFiles,
} from "@shared/editors/gamePage";
import { dataIn, withDataIn } from "@shared/editors/jsonText";
import * as m from "@shared/i18n/messages.generated";
import type { RepoView } from "@shared/repos";
import { missingNameArgs } from "../workspace/commitName";
import { APP_GIT_IDENTITY, git } from "../workspace/git";
import { projectFile } from "../workspace/projectPage";
import { tryCode } from "./editorTries";
import type { EditorChangedFacts } from "./editorWakes";
import { readPlainFile, replaceFile } from "./gameFiles";
import type { GameNotebook } from "./gameNotebook";
import { pageIn } from "./gamePlay";

const PICTURE_MAX_BYTES = 2 * 1024 * 1024;
const PICTURE_TYPES: Record<string, string> = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".gif": "image/gif",
};

type Loaded = { file: Json; editor: Editor | null; data: EditorData; problems: string[] };

/**
 * A game's editors (docs/game-editors.md): the one reader of `.heygm/editors/`
 * for the window, and the one writer of what the person saves there. A save
 * goes into the game's own data files, checked against what the person saw,
 * and is told once to the helpers at work on those files.
 */
export class GameEditors {
  private readonly tails = new Map<string, Promise<unknown>>();

  constructor(
    private readonly deps: {
      repos: { list(): RepoView[]; get(id: string): RepoView | undefined };
      /** Says who works on a file (docs/game-notebook.md, "Who hears of a change"). */
      notebook: Pick<GameNotebook, "tellThoseWorkingOn">;
      steer: { programEvent(taskId: string, wake: { facts: EditorChangedFacts }): void };
    },
  ) {}

  async list(): Promise<EditorListing[]> {
    const games = this.deps.repos.list().filter((repo) => repo.kind === "project");
    const found = await Promise.all(
      games.map(async (repo) => {
        const ids = await this.ids(repo);
        return Promise.all(ids.map((id) => this.listing(repo, id)));
      }),
    );
    return found.flat();
  }

  async open(repoId: string, id: string): Promise<EditorView> {
    const repo = this.project(repoId);
    return this.view(repo, id, await this.load(repo, id));
  }

  /** Applies what the person saved, all or none: none when the game's files moved under them. */
  save({ repoId, id, edits }: EditorSave): Promise<EditorSaved> {
    return this.inTurn(repoId, async (repo) => {
      const was = await this.load(repo, id);
      if (!was.editor) throw new Error(m.editorUnreadable());
      const before = editedOf(was);
      const after = withEdits(before, edits);
      if (!after) return { saved: false, view: await this.view(repo, id, was) };
      const { [EDITOR_FILE]: file, ...data } = after;
      const read = readEditor(file);
      const known = new Set(was.problems);
      if (
        !edits.every(mayEdit) ||
        "problems" in read ||
        dataProblems(read.editor, data).some((problem) => !known.has(problem))
      )
        throw new Error(m.editorEditRefused());
      const files: string[] = [];
      const places = { ...was.editor.data, [EDITOR_FILE]: `${EDITORS_FOLDER}/${id}.json` };
      for (const [name, path] of Object.entries(places)) {
        const now = after[name];
        if (now === undefined || sameValue(before[name], now)) continue;
        const own = name === EDITOR_FILE;
        const at = await this.inside(repo, path, own);
        const text =
          at && (await readPlainFile(at, own ? EDITOR_FILE_MAX_BYTES : EDITOR_DATA_MAX_BYTES));
        // Another program wrote the file between the read above and now.
        if (!at || !text || !sameValue(dataIn(path, text), before[name]))
          return { saved: false, view: await this.view(repo, id, await this.load(repo, id)) };
        await replaceFile(at, withDataIn(path, text, now));
        files.push(path);
      }
      await this.tell(repo, was.editor, read.editor, was.data, data, files);
      return { saved: true, view: await this.view(repo, id, await this.load(repo, id)) };
    });
  }

  /** Keeps a save in the game's history, and tells it to those at work on its files. */
  private async tell(
    repo: RepoView,
    was: Editor,
    editor: Editor,
    before: EditorData,
    after: EditorData,
    files: string[],
  ): Promise<void> {
    if (files.length === 0) return;
    const commit = await this.keep(repo, editor.title, files);
    const facts: EditorChangedFacts = {
      kind: "editor-changed",
      editor: editor.title,
      files,
      lines: changeLines(editor, before, after, was),
      commit,
    };
    if (facts.lines.length === 0) return;
    await this.deps.notebook.tellThoseWorkingOn({
      repoId: repo.id,
      files,
      tell: (taskId) => this.deps.steer.programEvent(taskId, { facts }),
    });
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

  /** The files of the game's page that the numbers on the screen change, or null where it cannot run. */
  async runFiles({ repoId, id, data }: GameRunAsk): Promise<GameRunFiles | null> {
    const repo = this.project(repoId);
    const { editor } = await this.load(repo, id);
    const places = editor && (await this.besidePage(repo, editor));
    if (!places) return null;
    const files: GameRunFiles = {};
    for (const [name, path] of Object.entries(places.data)) {
      const now = data[name];
      const text = await readPlainFile(join(places.folder, path), EDITOR_DATA_MAX_BYTES);
      if (now === undefined || !text || sameValue(dataIn(path, text), now)) continue;
      files[path] = withDataIn(path, text, now);
    }
    return files;
  }

  /** A piece of a file beside the game's page; nothing hidden and nothing through a link. */
  async pageFile(repoId: string, path: string, offset: number): Promise<GamePiece | null> {
    const page = await pageIn(this.project(repoId).path);
    if (!page || path.split("/").some((part) => part.startsWith("."))) return null;
    const found = projectFile(dirname(page.path), path);
    if ("refusal" in found) return null;
    const file = await fs.open(found.file, "r");
    try {
      const { size } = await file.stat();
      const piece = Buffer.alloc(Math.max(0, Math.min(GAME_PIECE_BYTES, size - offset)));
      const { bytesRead } = await file.read(piece, 0, piece.length, offset);
      return { data: piece.subarray(0, bytesRead).toString("base64"), bytes: size };
    } finally {
      await file.close();
    }
  }

  /**
   * Where the editor's files stand beside the game's page, or null when the
   * game is no page that opens by itself, or its page does not read them: a
   * build that took the numbers in would run without the person's changes.
   */
  private async besidePage(
    repo: RepoView,
    editor: Editor,
  ): Promise<{ folder: string; data: Record<string, string> } | null> {
    const page = await pageIn(repo.path);
    if (!page) return null;
    const folder = dirname(page.path);
    const data: Record<string, string> = {};
    for (const [name, path] of Object.entries(editor.data)) {
      const own = relative(folder, join(repo.path, path)).split(sep).join("/");
      // A build copies what stands in `public` beside its page.
      const at = [own, path.replace(/^public\//, "")].find(
        (one) => !one.startsWith("..") && !("refusal" in projectFile(folder, one)),
      );
      if (!at) return null;
      data[name] = at;
    }
    return { folder, data };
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
    const folder = await this.inside(repo, `${EDITORS_FOLDER}/x`, true);
    if (!folder) return [];
    const names = await fs.readdir(join(folder, "..")).catch(() => []);
    return names
      .filter((name) => name.endsWith(".json"))
      .map((name) => name.slice(0, -".json".length))
      .filter((id) => editorIdSchema.safeParse(id).success)
      .sort();
  }

  private async listing(repo: RepoView, id: string): Promise<EditorListing> {
    const { file, editor, problems } = await this.load(repo, id);
    const title = (file as { title?: unknown } | null)?.title;
    return {
      repoId: repo.id,
      game: repo.name,
      id,
      title: editor?.title ?? (typeof title === "string" && title ? title.slice(0, 60) : id),
      ...(editor?.about ? { about: editor.about } : {}),
      ...(problems[0] ? { problem: problems[0] } : {}),
      shows: (editor?.components ?? []).flatMap((part) => {
        const list = listOf(part);
        return editor && list ? [sourceOf(editor, list["@path"])] : [];
      }),
    };
  }

  private async load(repo: RepoView, id: string): Promise<Loaded> {
    const none = (problem: string): Loaded => ({
      file: null,
      editor: null,
      data: {},
      problems: [problem],
    });
    const at = await this.inside(repo, `${EDITORS_FOLDER}/${id}.json`, true);
    const text = at && (await readPlainFile(at, EDITOR_FILE_MAX_BYTES).catch(() => null));
    if (!text) return none(m.editorGone());
    const file = dataIn(at, text);
    if (file === undefined) return none(m.editorUnreadable());
    const read = readEditor(file);
    if ("problems" in read) return { file, editor: null, data: {}, problems: read.problems };
    const data: EditorData = {};
    const problems: string[] = [];
    for (const [name, path] of Object.entries(read.editor.data)) {
      const from = await this.inside(repo, path);
      const held = from && (await readPlainFile(from, EDITOR_DATA_MAX_BYTES).catch(() => null));
      const value = held ? dataIn(path, held) : undefined;
      if (value === undefined) problems.push(m.editorDataUnreadable({ path }));
      else data[name] = value;
    }
    if (problems.length === 0) problems.push(...dataProblems(read.editor, data));
    return { file, editor: read.editor, data, problems };
  }

  private async view(
    repo: RepoView,
    id: string,
    { file, editor, data, problems }: Loaded,
  ): Promise<EditorView> {
    const tries: EditorView["tries"] = {};
    const wrong: string[] = [];
    const scripts = (editor?.components ?? []).flatMap((part) =>
      part.component === "Try" ? [part.run] : [],
    );
    for (const run of new Set(scripts)) {
      const made = await tryCode(run, editor?.data ?? {}, async (path) => {
        const at = await this.inside(repo, path, path.startsWith(`${EDITORS_FOLDER}/`));
        return at && readPlainFile(at, EDITOR_DATA_MAX_BYTES).catch(() => null);
      });
      if ("code" in made) tries[run] = made;
      else wrong.push(made.problem);
    }
    const runs = !!editor && (await this.besidePage(repo, editor)) !== null;
    return { repoId: repo.id, id, file, data, problems: [...problems, ...wrong], tries, runs };
  }

  /**
   * Keeps the changed files, and nothing else, in the game's history: a
   * helper's next working copy starts with them, and a changed file never
   * stands in the way of a merge. In a folder the person brought, Git's own
   * name for them signs it. A game in the middle of a rebase or on no branch
   * is only written to.
   */
  private async keep(repo: RepoView, title: string, files: string[]): Promise<string | null> {
    if (files.length === 0) return null;
    try {
      await git(repo.path, ["symbolic-ref", "--quiet", "HEAD"]);
      const named = repo.setupKind === "init" ? APP_GIT_IDENTITY : await missingNameArgs(repo.path);
      await git(repo.path, ["add", "--", ...files]);
      // i18n-exempt: a commit's subject, in English like the project's others
      const subject = `feat(game): change ${title.replace(/\s+/g, " ")} on its editor`;
      await git(repo.path, [...named, "commit", "--only", "-m", subject, "--", ...files]);
      return (await git(repo.path, ["rev-parse", "--short", "HEAD"])).trim();
    } catch (error) {
      console.warn(`[editors] could not commit in ${repo.path}`, error);
      return null;
    }
  }
}
