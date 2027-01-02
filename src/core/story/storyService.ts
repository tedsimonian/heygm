import {
  type ApprovedStory,
  approvedStory,
  pageNamed,
  searchStory,
  storyPack,
  textProblems,
  writersStory,
} from "@shared/story/pack";
import {
  emptyContent,
  type StoryBook,
  type StoryBuild,
  type StoryChange,
  type StoryChecked,
  type StoryOnPurpose,
  type StoryOutline,
  type StoryPageSave,
  type StoryPartId,
  type StorySaved,
  type StoryShelf,
  type StorySorted,
  type StoryTasteAsk,
  type StoryTasted,
  type StoryWriteAsk,
  type StoryWritten,
  SUGGESTED_PAGE_KINDS,
  storyChangeSchema,
  storyWaiting,
  withChange,
} from "@shared/story/types";
import type { TaskStatus } from "@shared/tasks";
import { StoryMoved, type StoryStore } from "./storyStore";
import type { StoryToolInput } from "./storyTool";
import type { StoryChangedFacts } from "./storyWakes";
import type { StoryWriter } from "./storyWriter";

/**
 * A project's story (docs/story.md): what the Story screen does to it, what a
 * helper may read of it, and what the writing model suggests. The person
 * approves; nothing else here can.
 */

/** Suggestions one project keeps waiting: past this a helper is told to stop, not the person buried. */
const OPEN_SUGGESTIONS = 100;

type Project = { id: string; name: string };
type Reader = { projectId: string; taskId?: string | undefined };

export class StoryService {
  constructor(
    private readonly options: {
      store: StoryStore;
      writer: StoryWriter;
      projects: () => Project[];
      task: (taskId: string) => { title: string; status: TaskStatus } | undefined;
      /** The ids of a project's tasks made at this moment or later. */
      madeSince: (projectId: string, at: number) => string[];
      changed: () => void;
      /** Whether a task is started and still open. */
      atWork: (taskId: string) => boolean;
      tell: (taskId: string, facts: StoryChangedFacts) => void;
      now: () => number;
    },
  ) {}

  get writer(): StoryWriter {
    return this.options.writer;
  }

  shelf(): StoryShelf {
    return {
      books: this.options.projects().map(({ id, name }) => {
        const book = this.options.store.book(id);
        return {
          projectId: id,
          projectName: name,
          pages: book.pages.length,
          waiting: storyWaiting(book),
        };
      }),
    };
  }

  book(projectId: string): StoryBook {
    const { store, task } = this.options;
    const held = store.book(projectId);
    return {
      ...held,
      asked: held.asked.filter((ask) => !this.cameToNothing(projectId, ask)),
      uses: store.uses(projectId).flatMap((use) => {
        const title = task(use.taskId)?.title;
        return title === undefined ? [] : [{ ...use, taskTitle: title }];
      }),
      // Work that was dropped never reached the game.
      placed: store.placed(projectId).flatMap((one) => {
        const status = task(one.taskId)?.status;
        return status === undefined || status === "dropped"
          ? []
          : [{ ...one, landed: status === "done" }];
      }),
    };
  }

  /**
   * Whether the work on what the person asked for was dropped and nobody is at
   * it any more, so they can ask again. The work is every task that was made,
   * or read or placed the page, since they asked.
   */
  private cameToNothing(projectId: string, { pageId, at }: StoryBook["asked"][number]): boolean {
    const { store, task, madeSince } = this.options;
    const touched = [...store.uses(projectId), ...store.placed(projectId)].filter(
      (one) => one.pageId === pageId && one.at >= at,
    );
    const ids = new Set([...madeSince(projectId, at), ...touched.map(({ taskId }) => taskId)]);
    const stands = [...ids].map((id) => task(id)?.status ?? "dropped");
    return stands.includes("dropped") && stands.every((s) => s === "dropped" || s === "done");
  }

  saveOutline(projectId: string, outline: StoryOutline, revision: number): StorySaved {
    this.projectOf(projectId);
    return this.save(() => {
      this.options.store.saveOutline(projectId, outline, revision, this.options.now());
      return { id: projectId, revision: revision + 1 };
    });
  }

  savePage({ projectId, page, draft }: StoryPageSave): StorySaved {
    this.projectOf(projectId);
    const { store, now } = this.options;
    return this.save(() => {
      if (!page) return { id: store.addPage(projectId, draft, now()), revision: 1 };
      if (store.page(page.id)?.projectId !== projectId) throw new StoryMoved();
      store.saveDraft(page.id, draft, page.revision, now());
      return { id: page.id, revision: page.revision + 1 };
    });
  }

  /** The person's click, and only that: the draft they were shown becomes what helpers read. */
  approve(pageId: string, revision: number): StorySaved {
    const saved = this.save(() => {
      this.options.store.approve(pageId, revision, this.options.now());
      return { id: pageId, revision };
    });
    const projectId = this.options.store.page(pageId)?.projectId;
    if (saved.saved && projectId) this.tellReaders(projectId, [pageId]);
    return saved;
  }

  /** Tells each helper at work that read an older version of these pages, once for all of them. */
  private tellReaders(projectId: string, pageIds: readonly string[]): void {
    const { store, atWork, tell } = this.options;
    const old = new Map<string, string[]>();
    for (const { pageId, taskId, version } of store.uses(projectId)) {
      const now = pageIds.includes(pageId) ? store.page(pageId)?.approved : undefined;
      if (!now || now.version <= version || !atWork(taskId)) continue;
      old.set(taskId, [...(old.get(taskId) ?? []), now.content.title]);
    }
    for (const [taskId, pages] of old) tell(taskId, { kind: "story-changed", pages });
  }

  /** The person wants these pages in the game: all of them are approved as they were shown, or none is. */
  build({ projectId, pages, ask }: StoryBuild): { saved: boolean } {
    this.projectOf(projectId);
    const { store, now } = this.options;
    const { saved } = this.save(() => {
      store.together(() => {
        for (const { id, revision } of pages) {
          if (store.page(id)?.projectId !== projectId) throw new StoryMoved();
          store.approve(id, revision, now());
        }
        for (const { id } of pages.filter(({ id }) => ask.includes(id)))
          store.noteAsked(projectId, id, now());
      });
      return { id: projectId, revision: 0 };
    });
    if (saved)
      this.tellReaders(
        projectId,
        pages.map(({ id }) => id),
      );
    return { saved };
  }

  setRemoved(pageId: string, removed: boolean): void {
    this.options.store.setRemoved(pageId, removed, this.options.now());
    this.options.changed();
  }

  /** Puts a suggestion into the page's draft, or a new page's; approving stays its own click. */
  answerSuggestion(id: string, use: boolean): { pageId: string | null } {
    const { store, now, changed } = this.options;
    const held = store.suggestion(id);
    if (!held || (held.pageId !== undefined && !store.page(held.pageId))) return { pageId: null };
    const pageId = store.together(() => {
      store.answerSuggestion(id, use ? "used" : "declined", now());
      if (!use) return held.pageId ?? null;
      const page = held.pageId === undefined ? undefined : store.page(held.pageId);
      if (page) {
        store.saveDraft(page.id, withChange(page.draft, held.change), page.revision, now());
        return page.id;
      }
      const fresh = emptyContent(held.change.kind ?? "lore", held.change.title ?? held.note);
      return store.addPage(held.projectId, withChange(fresh, held.change), now());
    });
    changed();
    return { pageId };
  }

  sayOnPurpose(projectId: string, said: StoryOnPurpose): void {
    this.options.store.sayOnPurpose(projectId, said, this.options.now());
    this.options.changed();
  }

  async write(input: StoryWriteAsk, untitled: string): Promise<StoryWritten> {
    const { store, writer, now, changed } = this.options;
    this.projectOf(input.projectId);
    const page = input.pageId === undefined ? undefined : store.page(input.pageId);
    const draft = page?.draft ?? emptyContent(input.kind ?? "lore", untitled);
    const written = await writer.write({
      story: writersStory(store.book(input.projectId)),
      draft,
      pageId: page?.id,
      ask: input.ask,
      signal: new AbortController().signal,
    });
    if ("failed" in written) return written;
    const suggestionId = store.suggest(
      input.projectId,
      {
        by: "writer",
        model: written.model,
        note: written.note,
        change: page ? written.change : { title: untitled, kind: draft.kind, ...written.change },
        ...(page ? { pageId: page.id } : {}),
      },
      now(),
    );
    changed();
    return { suggestionId };
  }

  async check(pageId: string): Promise<StoryChecked> {
    const { store, writer } = this.options;
    const page = store.page(pageId);
    if (!page) return { clashes: [], compared: 0 };
    const checked = await writer.check({
      story: approvedStory(store.book(page.projectId)),
      draft: page.draft,
      pageId,
      signal: new AbortController().signal,
    });
    if ("failed" in checked) return checked;
    const fine = new Set(
      store
        .onPurpose(page.projectId)
        .filter((said) => said.pageId === pageId)
        .map((said) => said.key),
    );
    return { ...checked, clashes: checked.clashes.filter((clash) => !fine.has(clash.key)) };
  }

  /**
   * Looks through a page's words for what must stay true and what a player can
   * find. Each one waits as a suggestion of its own, so what was found is
   * still there tomorrow, and one that already waits or stands is not asked twice.
   */
  async sort(pageId: string): Promise<StorySorted> {
    const { store, writer, now, changed } = this.options;
    const page = store.page(pageId);
    if (!page || page.draft.kind === "note") return { found: 0 };
    const pages = store.pages(page.projectId).map(({ id, draft }) => ({ id, content: draft }));
    const sorted = await writer.sort({
      pages,
      page: { id: pageId, content: page.draft },
      signal: new AbortController().signal,
    });
    if ("failed" in sorted) return sorted;
    const waiting = new Set(
      store
        .suggestions(page.projectId)
        .flatMap(({ pageId: on, change }) =>
          [...(change.addFacts ?? []), ...(change.addClues ?? [])].map(
            (one) => `${on} ${one.text.trim().toLowerCase()}`,
          ),
        ),
    );
    const stands = (on: string, text: string) => {
      const draft = store.page(on)?.draft;
      return [...(draft?.facts ?? []), ...(draft?.clues ?? [])].some(
        (one) => one.text.trim().toLowerCase() === text.toLowerCase(),
      );
    };
    const fresh = [
      ...sorted.keep.map((text) => ({
        on: pageId,
        text,
        change: { addFacts: [{ text, truth: "true" as const }] },
      })),
      ...sorted.finds.map(({ pageId: on, text, tells }) => ({
        on,
        text,
        change: { addClues: [{ text, tells, wrong: false }] },
      })),
    ].filter(({ on, text }) => !waiting.has(`${on} ${text.toLowerCase()}`) && !stands(on, text));
    store.together(() => {
      for (const { on, change } of fresh)
        store.suggest(
          page.projectId,
          { by: "writer", model: sorted.model, note: "", pageId: on, change },
          now(),
        );
    });
    changed();
    return { found: fresh.length };
  }

  /** The same moment from each model the person ticked, in an order that says nothing about who wrote it. */
  async taste({ projectId, moment, models }: StoryTasteAsk): Promise<StoryTasted> {
    this.projectOf(projectId);
    return this.options.writer.taste({
      story: writersStory(this.options.store.book(projectId)),
      moment,
      models,
      signal: new AbortController().signal,
    });
  }

  /** How many approved pages a project has: what a brief says before a helper reads any. */
  approvedCount(projectId: string): number {
    return this.approved(projectId).pages.length;
  }

  /** The project the GM names by id or name; the only one there is when it names none. */
  projectNamed(name: string | undefined): string | undefined {
    const projects = this.options.projects();
    if (name === undefined) return projects.length === 1 ? projects[0]?.id : undefined;
    const wanted = name.trim().toLowerCase();
    return projects.find(({ id, name: held }) => id === name || held.toLowerCase() === wanted)?.id;
  }

  /** One `story` tool call, answered in the words the model reads. */
  answer(reader: Reader, input: StoryToolInput): string {
    const story = this.approved(reader.projectId);
    if (input.action === "suggest") return this.suggest(reader, story, input);
    if (story.pages.length === 0)
      // i18n-exempt: a tool answer served to a model
      return "The person has approved no story pages for this project yet. Do not make up story facts as if they were settled: suggest a page, and say in your report what you assumed.";
    if (input.action === "placed") return this.notePlaced(reader, story, input);
    if (input.action === "search") {
      const found = searchStory(story, input.query ?? "").slice(0, 20);
      if (found.length === 0)
        // i18n-exempt: a tool answer served to a model
        return "No approved page holds all of those words. Try fewer words, or read with no pages for the list.";
      return found
        .map(({ id, content }) => `${content.kind}: ${content.title} (id ${id})`)
        .join("\n");
    }
    const sceneId = input.scene === undefined ? undefined : pageNamed(story.pages, input.scene);
    if (
      input.scene !== undefined &&
      !story.pages.find((page) => page.id === sceneId)?.content.scene
    )
      // i18n-exempt: a tool answer served to a model
      return `No approved scene is called "${input.scene}". Read with no pages for the list.`;
    if (input.action === "check") return checkWords(story, input.text ?? "", sceneId);

    const asked = (input.pages ?? []).map((name) => ({ name, id: pageNamed(story.pages, name) }));
    const pageIds = asked.flatMap(({ id }) => (id === undefined ? [] : [id]));
    const missing = asked.filter(({ id }) => id === undefined).map(({ name }) => name);
    const { text, used } = storyPack(story, { pageIds, sceneId });
    if (reader.taskId !== undefined && used.length > 0) {
      this.options.store.noteUses(reader.projectId, reader.taskId, used, this.options.now());
      this.options.changed();
    }
    return missing.length
      ? // i18n-exempt: a tool answer served to a model
        `No approved page is called: ${missing.join(", ")}. Do not guess what it says.\n\n${text}`
      : text;
  }

  /** Keeps where a task puts pages into the game, for the Story screen to show. */
  private notePlaced({ projectId, taskId }: Reader, story: ApprovedStory, input: StoryToolInput) {
    if (taskId === undefined)
      // i18n-exempt: a tool answer served to a model
      return "Only a helper at work on a task can say where the story is in the game.";
    const place = input.place?.trim() ?? "";
    const names = input.pages ?? [];
    if (place === "" || names.length === 0)
      // i18n-exempt: a tool answer served to a model
      return "Name the pages, and place: where players meet them, in a few plain words.";
    const found = names.map((name) => ({ name, id: pageNamed(story.pages, name) }));
    const missing = found.filter(({ id }) => id === undefined).map(({ name }) => name);
    const at = this.options.now();
    const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
    this.options.store.together(() => {
      for (const { id, version, content } of story.pages) {
        if (!found.some((one) => one.id === id)) continue;
        this.options.store.notePlaced(projectId, {
          pageId: id,
          taskId,
          place: place.slice(0, 200),
          ...(input.picture?.trim() ? { picture: input.picture.trim().slice(0, 300) } : {}),
          lines: content.lines
            .map(({ text }) => text)
            .filter((text) => input.lines?.some((line) => same(line, text))),
          version,
          at,
        });
      }
    });
    this.options.changed();
    // i18n-exempt: a tool answer served to a model
    return missing.length
      ? `Kept, but no approved page is called: ${missing.join(", ")}.`
      : "Kept. The Story screen shows it as part of the game once your work lands.";
  }

  /** Shows the parts a helper says this game needs, as long as nobody has picked any. */
  private showParts(projectId: string, parts: StoryPartId[]): string {
    const { store, now, changed } = this.options;
    const { outline, revision } = store.book(projectId);
    if (outline.parts)
      // i18n-exempt: a tool answer served to a model
      return `The Story screen already shows: ${outline.parts.join(", ") || "no part, since the person said this game needs no story"}. The person changes this there, under Change parts.`;
    store.saveOutline(projectId, { ...outline, parts }, revision, now());
    changed();
    // i18n-exempt: a tool answer served to a model
    return `The Story screen now shows: ${parts.join(", ")}. The person can change this under Change parts.`;
  }

  private suggest(reader: Reader, story: ApprovedStory, input: StoryToolInput): string {
    const { store, now, changed } = this.options;
    if (input.tells?.length) return this.showParts(reader.projectId, input.tells);
    const pageId = input.page === undefined ? undefined : pageNamed(story.pages, input.page);
    if (input.page !== undefined && pageId === undefined)
      // i18n-exempt: a tool answer served to a model
      return `No approved page is called "${input.page}". Leave page out and give kind and title to suggest a new one.`;
    const kind = SUGGESTED_PAGE_KINDS.find((known) => known === input.kind);
    if (pageId === undefined && (!kind || !input.title?.trim()))
      // i18n-exempt: a tool answer served to a model
      return `A new page needs title and kind, one of ${SUGGESTED_PAGE_KINDS.join(", ")}.`;
    if (pageId === undefined && this.nameWaits(reader.projectId, input.title ?? ""))
      // i18n-exempt: a tool answer served to a model
      return `A page called "${input.title?.trim()}" already waits for the person's approval, so no second one was added. You can't change a page that waits, so don't offer to: the person can edit or approve it on the Story screen, and once it is approved you can suggest a change.`;
    const links = (input.links ?? []).map((name) => ({ name, to: pageNamed(story.pages, name) }));
    const unknown = links.filter(({ to }) => to === undefined).map(({ name }) => name);
    const facts = [
      ...(input.facts ?? []).map((text) => ({ text, truth: "true" as const })),
      ...(input.believed ?? []).map((text) => ({ text, truth: "believed" as const })),
    ];
    const change: StoryChange = {
      ...(kind && pageId === undefined ? { kind } : {}),
      ...(input.title?.trim() ? { title: input.title.trim() } : {}),
      ...(input.text !== undefined ? { body: input.text } : {}),
      ...(input.synopsis !== undefined ? { synopsis: input.synopsis } : {}),
      ...(input.beats !== undefined ? { beats: input.beats } : {}),
      ...(input.aliases?.length ? { addAliases: input.aliases } : {}),
      ...(facts.length ? { addFacts: facts } : {}),
      ...(input.finds?.length
        ? { addClues: input.finds.map((text) => ({ text, tells: "", wrong: false })) }
        : {}),
      ...(input.lines?.length ? { addLines: input.lines.map((text) => ({ text, when: [] })) } : {}),
      ...(links.some(({ to }) => to !== undefined)
        ? { addLinks: links.flatMap(({ to }) => (to === undefined ? [] : [{ to, label: "" }])) }
        : {}),
    };
    const parsed = storyChangeSchema.safeParse(change);
    if (!parsed.success)
      // i18n-exempt: a tool answer served to a model
      return `That suggestion is too long at ${parsed.error.issues[0]?.path.join(".") ?? "one part"}. Make it shorter and suggest it again.`;
    // i18n-exempt: a tool answer served to a model
    if (Object.keys(change).length === 0) return "Say what to change: text, facts or another part.";
    if (store.suggestions(reader.projectId).length >= OPEN_SUGGESTIONS)
      // i18n-exempt: a tool answer served to a model
      return `${OPEN_SUGGESTIONS} suggestions already wait for the person. Put this one in your report instead.`;
    store.suggest(
      reader.projectId,
      {
        by: "helper",
        taskId: reader.taskId,
        pageId,
        change: parsed.data,
        note: (input.note ?? "").slice(0, 1_000),
      },
      now(),
    );
    changed();
    // i18n-exempt: a tool answer served to a model
    const lost = unknown.length
      ? ` These are not approved pages, so they were left out of its connections: ${unknown.join(", ")}.`
      : "";
    // i18n-exempt: a tool answer served to a model
    return `Suggested. It waits for the person on the Story screen, and it is not part of the story until they use and approve it, so keep building on what is approved.${lost}`;
  }

  /** Whether a page or a suggested page of this name waits for the person; a private note never counts. */
  private nameWaits(projectId: string, title: string): boolean {
    const { store } = this.options;
    const wanted = title.trim().toLowerCase();
    const pages = store
      .pages(projectId)
      .filter(({ approved, draft }) => !approved && draft.kind !== "note")
      .map(({ draft }) => draft.title);
    const asked = store
      .suggestions(projectId)
      .flatMap(({ pageId, change }) => (pageId === undefined ? [change.title ?? ""] : []));
    return [...pages, ...asked].some((name) => name.trim().toLowerCase() === wanted);
  }

  private approved(projectId: string): ApprovedStory {
    const { store } = this.options;
    return approvedStory({
      outline: store.outline(projectId).outline,
      pages: store.pages(projectId),
    });
  }

  private projectOf(projectId: string): void {
    if (!this.options.projects().some(({ id }) => id === projectId))
      // i18n-exempt: a caller's mistake, never shown
      throw new Error("no such project");
  }

  private save(write: () => { id: string; revision: number }): StorySaved {
    try {
      const saved = write();
      this.options.changed();
      return { saved: true, ...saved };
    } catch (caught) {
      if (caught instanceof StoryMoved) return { saved: false };
      throw caught;
    }
  }
}

function checkWords(story: ApprovedStory, text: string, sceneId: string | undefined): string {
  const { misspelled, early } = textProblems(story, text, sceneId);
  const lines = [
    // i18n-exempt: a tool answer served to a model
    ...misspelled.map(({ word, name }) => `"${word}" looks like a misspelling of ${name}.`),
    ...early.map(
      (title) =>
        // i18n-exempt: a tool answer served to a model
        `This names the secret "${title}", which the player does not know yet at this point.`,
    ),
  ];
  // i18n-exempt: a tool answer served to a model
  const rest =
    "This compares names and secrets only. Read the pages the text touches and compare its facts yourself.";
  // i18n-exempt: a tool answer served to a model
  return `${lines.length ? lines.join("\n") : "No misspelled name and no early secret found."}\n\n${rest}`;
}
