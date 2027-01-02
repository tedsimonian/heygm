import { storyStage } from "@shared/story/parts";
import type { StoryContent, StoryModelRef } from "@shared/story/types";
import { emptyContent } from "@shared/story/types";
import type { TaskStatus } from "@shared/tasks";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { QuestionTurn } from "../session/questionTurns";
import { type AppDatabase, openDatabase } from "../storage/db";
import { StoryService } from "./storyService";
import { StoryStore } from "./storyStore";
import { jsonIn, StoryWriter } from "./storyWriter";

const PROJECT = "repo-lantern";
const OTHER = "repo-other";
const HIGH = { provider: "alpha", id: "strong" };
const LOW = { provider: "alpha", id: "small" };

let db: AppDatabase;
let story: StoryService;
let changes: number;
let answer: (text: string, instruction: string) => QuestionTurn;
/** Answers by the model asked, when a test sets it. */
let turnFor: ((named: StoryModelRef) => QuestionTurn) | undefined;
let picked: StoryModelRef | null;
let ready: string[];
let status: TaskStatus;
let made: string[];
let asked: { named?: StoryModelRef; text: string }[];

beforeEach(() => {
  db = openDatabase(scratchDir("heygm-story-"));
  changes = 0;
  status = "active";
  made = [];
  picked = null;
  ready = ["strong", "small"];
  asked = [];
  turnFor = undefined;
  answer = () => ({ failed: "no-model" });
  const writer = new StoryWriter({
    turns: {
      pinState: (model) => (model && ready.includes(model.id) ? "ready" : "fallback"),
      turn: async ({ named, text, instruction }) => {
        asked.push({ text, ...(named ? { named } : {}) });
        return named && turnFor ? turnFor(named) : answer(text, instruction);
      },
    },
    picked: () => picked,
    named: () => [LOW, HIGH],
    slotted: () => [
      { ...LOW, slot: "low" },
      { ...HIGH, slot: "high" },
    ],
    nameOf: ({ id }) => id,
    recordUsage: () => {},
  });
  told = [];
  story = new StoryService({
    store: new StoryStore(db),
    writer,
    projects: () => [
      { id: PROJECT, name: "Lantern Keeper" },
      { id: OTHER, name: "Other game" },
    ],
    task: (id) => (id === "t1" ? { title: "Build the bridge", status } : undefined),
    madeSince: () => made,
    atWork: (id) => id === "t1" && status === "active",
    tell: (taskId, facts) => told.push({ taskId, pages: facts.pages }),
    changed: () => {
      changes += 1;
    },
    now: () => 1_000,
  });
});
afterEach(() => db.close());

let told: { taskId: string; pages: string[] }[] = [];

function add(draft: StoryContent, approve = true): string {
  const saved = story.savePage({ projectId: PROJECT, draft });
  if (!saved.saved) throw new Error("not saved");
  if (approve) expect(story.approve(saved.id, saved.revision).saved).toBe(true);
  return saved.id;
}
const mara = (): StoryContent => ({
  ...emptyContent("character", "Mara Vell"),
  aliases: ["Mara"],
  facts: [{ text: "Mara lost her left hand.", truth: "true" }],
});
const pageOf = (id: string) => {
  const page = story.book(PROJECT).pages.find((held) => held.id === id);
  if (!page) throw new Error("no page");
  return page;
};
const read = (input: Parameters<StoryService["answer"]>[1], taskId?: string) =>
  story.answer({ projectId: PROJECT, taskId }, input);

const says = (text: string, model = HIGH): QuestionTurn => ({
  text,
  source: `${model.provider}/${model.id}`,
});

describe("approving", () => {
  it("tells a helper at work that what it read is old, once and only then", () => {
    status = "active";
    const id = add(mara());
    read({ action: "read", pages: ["Mara"] }, "t1");
    const again = (body: string) => {
      const { revision } = pageOf(id);
      story.savePage({ projectId: PROJECT, page: { id, revision }, draft: { ...mara(), body } });
      return story.approve(id, revision + 1);
    };
    // The same words approved again are no news, and neither is a draft.
    story.approve(id, pageOf(id).revision);
    expect(told).toEqual([]);
    again("She lost both.");
    expect(told).toEqual([{ taskId: "t1", pages: ["Mara Vell"] }]);
    // Having read the newest words, it hears nothing until they change, nor once it is closed.
    read({ action: "read", pages: ["Mara"] }, "t1");
    story.approve(id, pageOf(id).revision);
    status = "done";
    again("She lost none.");
    expect(told).toHaveLength(1);
  });

  it("keeps the last approved version for helpers while the draft moves on", () => {
    const id = add(mara());
    const page = pageOf(id);
    const draft = {
      ...page.draft,
      facts: [{ text: "Mara has both hands.", truth: "true" as const }],
    };
    story.savePage({ projectId: PROJECT, page: { id, revision: page.revision }, draft });
    expect(read({ action: "read", pages: ["mara"] })).toContain("lost her left hand");
    expect(read({ action: "read", pages: ["mara"] })).not.toContain("both hands");
    story.approve(id, pageOf(id).revision);
    expect(pageOf(id).approved?.version).toBe(2);
    expect(read({ action: "read", pages: ["mara"] })).toContain("both hands");
  });
  it("approves only the words the person was shown", () => {
    const id = add(mara(), false);
    story.savePage({
      projectId: PROJECT,
      page: { id, revision: 1 },
      draft: { ...mara(), body: "Changed in another window" },
    });
    expect(story.approve(id, 1)).toEqual({ saved: false });
    expect(pageOf(id).approved).toBeUndefined();
  });
  it("refuses a save made from an older copy", () => {
    const id = add(mara(), false);
    const save = { projectId: PROJECT, page: { id, revision: 1 }, draft: mara() };
    expect(story.savePage(save).saved).toBe(true);
    expect(story.savePage(save)).toEqual({ saved: false });
    expect(story.savePage({ ...save, projectId: OTHER, page: { id, revision: 2 } })).toEqual({
      saved: false,
    });
  });
  it("takes a page out of what helpers read, and puts it back whole", () => {
    const id = add(mara());
    add(emptyContent("place", "The Bridge"));
    story.setRemoved(id, true);
    expect(read({ action: "read", pages: ["Mara"] })).toContain("No approved page is called: Mara");
    story.setRemoved(id, false);
    expect(read({ action: "read", pages: ["Mara"] })).toContain("left hand");
  });
});

describe("what a helper can do", () => {
  it("is told when nothing is approved", () => {
    add(mara(), false);
    expect(read({ action: "read" })).toContain("approved no story pages");
  });
  it("leaves a record of the version a task read, and the book names work made with it", () => {
    const id = add(mara());
    read({ action: "read", pages: ["Mara"] }, "t1");
    read({ action: "read", pages: ["Mara"] }, "gone-task");
    expect(story.book(PROJECT).uses).toEqual([
      { pageId: id, taskId: "t1", taskTitle: "Build the bridge", version: 1, at: 1_000 },
    ]);
  });
  it("suggests, and changes nothing until the person uses and approves it", () => {
    const id = add(mara());
    const said = read(
      {
        action: "suggest",
        page: "Mara",
        facts: ["Mara fears deep water."],
        links: ["Nowhere"],
        note: "The flood scene needs a reason.",
      },
      "t1",
    );
    expect(said).toContain("waits for the person");
    expect(said).toContain("Nowhere");
    expect(read({ action: "read", pages: ["Mara"] })).not.toContain("deep water");
    const [suggestion] = story.book(PROJECT).suggestions;
    expect(suggestion).toMatchObject({ pageId: id, by: "helper", taskId: "t1" });
    expect(story.answerSuggestion(suggestion?.id ?? "", true)).toEqual({ pageId: id });
    expect(pageOf(id).draft.facts).toHaveLength(2);
    expect(read({ action: "read", pages: ["Mara"] })).not.toContain("deep water");
    story.approve(id, pageOf(id).revision);
    expect(read({ action: "read", pages: ["Mara"] })).toContain("deep water");
  });
  it("suggests a new page only with a name and a kind, never a private note", () => {
    add(mara());
    expect(read({ action: "suggest", title: "Tide" })).toContain("needs title and kind");
    expect(read({ action: "suggest", title: "Tide", kind: "note" })).toContain(
      "needs title and kind",
    );
    read({ action: "suggest", title: "Tide", kind: "term", text: "The sea’s breath." });
    const [suggestion] = story.book(PROJECT).suggestions;
    const { pageId } = story.answerSuggestion(suggestion?.id ?? "", true);
    expect(pageOf(pageId ?? "").draft).toMatchObject({ kind: "term", body: "The sea’s breath." });
    expect(pageOf(pageId ?? "").approved).toBeUndefined();
    expect(story.answerSuggestion(suggestion?.id ?? "", true)).toEqual({ pageId: null });
  });
  it("suggests no second page of a name that already waits, and never tells of a note", () => {
    add(mara());
    const tide = { action: "suggest", title: " tide ", kind: "term", text: "Water." } as const;
    expect(read({ ...tide, title: "Tide" })).toContain("Suggested.");
    expect(read(tide)).toContain("already waits for the person");
    const [suggestion] = story.book(PROJECT).suggestions;
    story.answerSuggestion(suggestion?.id ?? "", true);
    expect(read(tide)).toContain("already waits for the person");
    expect(story.book(PROJECT).suggestions).toHaveLength(0);
    add(emptyContent("note", "Ending"), false);
    expect(read({ ...tide, title: "Ending" })).toContain("Suggested.");
  });
  it("keeps a suggestion with a page that was taken out", () => {
    const id = add(mara());
    read({ action: "suggest", page: "Mara", facts: ["Mara fears deep water."] });
    const [suggestion] = story.book(PROJECT).suggestions;
    story.setRemoved(id, true);
    expect(story.shelf().books[0]).toMatchObject({ pages: 0, waiting: 0 });
    expect(story.answerSuggestion(suggestion?.id ?? "", true)).toEqual({ pageId: null });
    story.setRemoved(id, false);
    expect(story.book(PROJECT).suggestions).toHaveLength(1);
  });
  it("checks its words for a wrong name", () => {
    add(mara());
    expect(read({ action: "check", text: "Marra waves." })).toContain("misspelling of Mara Vell");
  });
  it("reads only its own project, and the GM names one", () => {
    add(mara());
    expect(story.answer({ projectId: OTHER }, { action: "read" })).toContain("approved no story");
    expect(story.projectNamed("lantern keeper")).toBe(PROJECT);
    expect(story.projectNamed(undefined)).toBeUndefined();
  });
});

describe("the writing model", () => {
  it("writes a suggestion that keeps the parts it does not name", async () => {
    const id = add(mara());
    answer = () => says('Here:\n```json\n{"body":"She waits.","note":"Short on purpose."}\n```');
    const written = await story.write({ projectId: PROJECT, pageId: id, ask: "Describe her" }, "x");
    expect(written).toHaveProperty("suggestionId");
    expect(asked[0]?.named).toEqual(HIGH);
    const [suggestion] = story.book(PROJECT).suggestions;
    expect(suggestion).toMatchObject({
      by: "writer",
      model: "alpha/strong",
      note: "Short on purpose.",
      change: { body: "She waits." },
    });
    expect(pageOf(id).draft.body).toBe("");
  });
  it("uses the person's pick, and never another model's voice in its place", async () => {
    const id = add(mara());
    picked = LOW;
    answer = () => says('{"body":"Hi."}', LOW);
    await story.write({ projectId: PROJECT, pageId: id, ask: "Hi" }, "x");
    expect(asked.map(({ named }) => named)).toEqual([LOW]);
    ready = ["strong"];
    expect(await story.write({ projectId: PROJECT, pageId: id, ask: "Hi" }, "x")).toEqual({
      failed: "model-gone",
    });
    expect(asked).toHaveLength(1);
  });
  // Intent: on Windows with a real AI, a story written but not approved yet was unknown to the
  // person's own writing model, which made up a town where the story has a river. It now reads
  // drafts, marked so; a private note stays out, and so does a draft from what helpers read.
  it("reads a page nobody approved as a draft, and never a private note", async () => {
    const id = add({ ...mara(), body: "Mara knows The Tide and The Vault." });
    add({ ...emptyContent("lore", "The Tide"), body: "UNAPPROVED" }, false);
    add({ ...emptyContent("note", "The Vault"), body: "PRIVATE" });
    answer = () => says("{}");
    expect(await story.write({ projectId: PROJECT, pageId: id, ask: "More" }, "x")).toEqual({
      failed: "unreadable",
    });
    expect(asked[0]?.text).toContain("Mara knows");
    expect(asked[0]?.text).toMatch(/## lore: The Tide \(id \S+, draft, not final\)\nUNAPPROVED/);
    expect(asked[0]?.text).not.toContain("PRIVATE");
    expect(read({ action: "read", pages: ["Mara", "The Tide"] })).not.toContain("UNAPPROVED");
  });
  it("reads the pages whose words name the page, the ask's, and the one the story is told on", async () => {
    const vell = add(emptyContent("place", "Vell"), false);
    const main = add({ ...emptyContent("lore", "Your story"), body: "MAIN" });
    const { outline, revision } = story.book(PROJECT);
    story.saveOutline(PROJECT, { ...outline, main }, revision);
    add({ ...emptyContent("lore", "Water"), body: "The river Vell floods in spring." });
    add({ ...emptyContent("item", "Bell"), body: "BRASS" });
    add({ ...emptyContent("item", "Boat"), body: "UNNAMED" });
    answer = () => says("{}");
    await story.write({ projectId: PROJECT, pageId: vell, ask: "Hang the Bell there" }, "x");
    for (const words of ["MAIN", "The river Vell floods", "BRASS"])
      expect(asked[0]?.text).toContain(words);
    expect(asked[0]?.text).not.toContain("UNNAMED");
  });
  it("gives the part of a long page that names the page asked about", async () => {
    const vell = add(emptyContent("place", "Vell"));
    const filler = "Rain fell on the hills.\n".repeat(600);
    add({ ...emptyContent("lore", "Water"), body: `${filler}The river Vell floods.\n${filler}` });
    answer = () => says("{}");
    await story.write({ projectId: PROJECT, pageId: vell, ask: "More" }, "x");
    expect(asked[0]?.text).toContain("The river Vell floods.");
    expect(asked[0]?.text.length).toBeLessThan(12_000);
  });
  it("keeps a clash only when both quotes are really there, and never one said to be on purpose", async () => {
    const other = add(mara());
    const id = add({ ...emptyContent("lore", "The duel"), body: "Mara raised both hands." }, false);
    const clash = (here: string, there: string) => ({ message: "Hands", here, page: other, there });
    answer = () =>
      says(
        JSON.stringify({
          clashes: [
            clash("Mara raised both hands", "Mara  lost her left hand"),
            clash("Mara raised both hands", "Mara never had hands"),
            clash("Words nobody wrote", "Mara lost her left hand"),
          ],
        }),
      );
    const checked = await story.check(id);
    if (!("clashes" in checked)) throw new Error("no answer");
    expect(checked.clashes).toHaveLength(1);
    story.sayOnPurpose(PROJECT, { pageId: id, key: checked.clashes[0]?.key ?? "" });
    expect(await story.check(id)).toMatchObject({ clashes: [] });
  });
  it("spends no turn when there is nothing approved to compare with", async () => {
    expect(await story.check(add(mara()))).toEqual({ clashes: [], compared: 0 });
    expect(asked).toEqual([]);
  });
  it("finds the JSON inside what a model says around it", () => {
    expect(jsonIn('Sure! {"a":1} Done.')).toEqual({ a: 1 });
    expect(jsonIn("no json")).toBeUndefined();
  });
});

describe("the shelf", () => {
  it("counts what waits for the person, and every write tells the window", () => {
    add(mara());
    add(emptyContent("place", "The Bridge"), false);
    read({ action: "suggest", page: "Mara", facts: ["One."] });
    expect(story.shelf().books).toEqual([
      { projectId: PROJECT, projectName: "Lantern Keeper", pages: 2, waiting: 2 },
      { projectId: OTHER, projectName: "Other game", pages: 0, waiting: 0 },
    ]);
    expect(changes).toBe(4);
  });
  it("keeps the outline by revision", () => {
    const outline = { title: "", chapters: [{ id: "c", title: "One", scenes: [] }], variables: [] };
    expect(story.saveOutline(PROJECT, outline, 0)).toMatchObject({ saved: true, revision: 1 });
    expect(story.saveOutline(PROJECT, outline, 0)).toEqual({ saved: false });
    expect(story.book(PROJECT).outline).toEqual(outline);
  });
});

describe("sorting a page", () => {
  const written = () =>
    add(
      {
        ...emptyContent("lore", "Your story"),
        body: "Mara lost her hand. The bar is on the inside.",
      },
      false,
    );

  it("lets each thing it found wait for its own answer, and asks nothing twice", async () => {
    picked = HIGH;
    const gate = add(emptyContent("place", "The Gate"), false);
    const secret = add(emptyContent("secret", "Mara burned the bridge"), false);
    const page = written();
    answer = () =>
      says(
        JSON.stringify({
          keep: ["Mara lost her hand."],
          finds: [
            { page: gate, text: "The bar is on the inside.", secret },
            { page: gate, text: "Nobody ever wrote this.", secret: "" },
            { page: "no-page", text: "Mara lost her hand.", secret: "" },
          ],
        }),
      );
    expect(await story.sort(page)).toEqual({ found: 2 });
    const waiting = story.book(PROJECT).suggestions;
    const keep = waiting.find(({ pageId }) => pageId === page);
    const find = waiting.find(({ pageId }) => pageId === gate);
    expect(keep).toMatchObject({
      pageId: page,
      change: { addFacts: [{ text: "Mara lost her hand.", truth: "true" }] },
    });
    expect(find).toMatchObject({
      pageId: gate,
      change: { addClues: [{ text: "The bar is on the inside.", tells: secret, wrong: false }] },
    });
    expect(await story.sort(page)).toEqual({ found: 0 });
    story.answerSuggestion(keep?.id ?? "", true);
    expect(pageOf(page).draft.facts).toEqual([{ text: "Mara lost her hand.", truth: "true" }]);
    expect(await story.sort(page)).toEqual({ found: 0 });
  });

  it("says why when no model can read it, and never sends a private note", async () => {
    ready = [];
    expect(await story.sort(written())).toEqual({ failed: "no-model" });
    ready = ["strong"];
    const note = add({ ...emptyContent("note", "Mine"), body: "Mara is based on my aunt." }, false);
    expect(await story.sort(note)).toEqual({ found: 0 });
    expect(asked).toEqual([]);
  });
});

describe("the blind test", () => {
  const ask = (models: StoryModelRef[]) =>
    story.taste({ projectId: PROJECT, moment: "Two people at a locked door.", models });

  it("asks every ticked model for the same words and leaves the pick to the person", async () => {
    add(mara());
    const told: string[] = [];
    turnFor = (named) => {
      told.push(named.id);
      return says(JSON.stringify({ text: ` ${named.id} wrote this. ` }), named);
    };
    const { texts, missing } = await ask([HIGH, LOW]);
    expect(told.sort()).toEqual(["small", "strong"]);
    expect(new Set(asked.map(({ text }) => text)).size).toBe(1);
    expect(asked[0]?.text).toContain("Two people at a locked door.");
    expect(missing).toEqual([]);
    expect(texts).toHaveLength(2);
    expect(texts).toEqual(
      expect.arrayContaining([
        { model: HIGH, text: "strong wrote this." },
        { model: LOW, text: "small wrote this." },
      ]),
    );
    expect(picked).toBeNull();
    expect(story.book(PROJECT).suggestions).toEqual([]);
  });

  it("never shows a stand-in's words under a model's name, and says who is missing", async () => {
    turnFor = () => says(JSON.stringify({ text: "Words." }), HIGH);
    expect(await ask([HIGH, LOW])).toEqual({
      texts: [{ model: HIGH, text: "Words." }],
      missing: [{ model: LOW, failed: "model-gone" }],
    });
    ready = ["strong"];
    turnFor = () => says("no JSON");
    expect(await ask([HIGH, LOW])).toEqual({
      texts: [],
      missing: [
        { model: HIGH, failed: "unreadable" },
        { model: LOW, failed: "model-gone" },
      ],
    });
  });

  it("puts the texts in an order that says nothing about who wrote them", async () => {
    turnFor = (named) => says(JSON.stringify({ text: named.id }), named);
    const firsts = new Set<string | undefined>();
    for (let round = 0; round < 60; round += 1)
      firsts.add((await ask([HIGH, LOW])).texts[0]?.model.id);
    expect(firsts).toEqual(new Set(["strong", "small"]));
  });
});

describe("the parts a game shows", () => {
  it("lets the GM pick them only until the person has", () => {
    expect(read({ action: "suggest", tells: ["lore", "people"] })).toContain("lore, people");
    expect(story.book(PROJECT).outline.parts).toEqual(["lore", "people"]);
    expect(read({ action: "suggest", tells: ["chapters"] })).toContain("Change parts");
    expect(story.book(PROJECT).outline.parts).toEqual(["lore", "people"]);
  });
});

describe("where the story is in the game", () => {
  const build = (ids: string[], ask = ids) =>
    story.build({
      projectId: PROJECT,
      pages: ids.map((id) => ({ id, revision: pageOf(id).revision })),
      ask,
    });
  const stageOf = (id: string, line?: string) => {
    const book = story.book(PROJECT);
    const page = book.pages.find((held) => held.id === id);
    if (!page) throw new Error("no such page");
    return storyStage(book, page, line);
  };

  it("approves what the person wants in the game, all of it or nothing", () => {
    const duel = add({ ...emptyContent("scene", "The duel"), body: "Mara draws." }, false);
    const who = add(mara(), false);
    const old = { id: who, revision: 7 };
    const pages = [{ id: duel, revision: 1 }, old];
    expect(story.build({ projectId: PROJECT, pages, ask: [duel] })).toEqual({ saved: false });
    expect(pageOf(duel).approved).toBeUndefined();
    expect(story.book(PROJECT).asked).toEqual([]);

    expect(build([duel, who], [duel])).toEqual({ saved: true });
    expect(pageOf(who).approved?.version).toBe(1);
    expect(stageOf(duel)).toBe("asked");
    expect(stageOf(who)).toBe("idea");
  });
  it("is being built while the task works, in the game once it is done, and not when it is dropped", () => {
    const duel = add({ ...emptyContent("scene", "The duel"), body: "Mara draws." });
    const said = read(
      {
        action: "placed",
        pages: ["the duel", "Nowhere"],
        place: "The bridge",
        picture: "art/b.png",
      },
      "t1",
    );
    expect(said).toContain("no approved page is called: Nowhere");
    expect(stageOf(duel)).toBe("building");
    status = "done";
    expect(stageOf(duel)).toBe("in");
    expect(story.book(PROJECT).placed).toMatchObject([
      { pageId: duel, place: "The bridge", picture: "art/b.png", version: 1, landed: true },
    ]);
    status = "dropped";
    expect(story.book(PROJECT).placed).toEqual([]);
    expect(stageOf(duel)).toBe("ready");
  });
  it("can be asked for again once the work on it was dropped, before or after the helper read it", () => {
    const lines = [{ text: "Mind your light.", when: [] }];
    const who = add({ ...mara(), body: "She keeps the lamps.", lines }, false);
    build([who]);
    const stages = () => [stageOf(who), stageOf(who, "Mind your light.")];
    expect(stages()).toEqual(["asked", "asked"]);
    made = ["t1"];
    expect(stages()).toEqual(["asked", "asked"]);
    status = "dropped";
    expect(stages()).toEqual(["ready", "ready"]);

    made = [];
    status = "active";
    read({ action: "read", pages: ["Mara"] }, "t1");
    expect(stages()).toEqual(["asked", "asked"]);
    status = "dropped";
    expect(stages()).toEqual(["ready", "ready"]);
  });
  it("counts only the lines the helper named", () => {
    const lines = ["Mind your light.", "I row."].map((text) => ({ text, when: [] }));
    const who = add({ ...mara(), lines });
    status = "done";
    read(
      { action: "placed", pages: ["Mara"], place: "The pier", lines: ["mind your light."] },
      "t1",
    );
    expect(stageOf(who, "Mind your light.")).toBe("in");
    expect(stageOf(who, "I row.")).toBe("ready");
  });
  it("is a helper's to say, with a place", () => {
    add(mara());
    expect(read({ action: "placed", pages: ["Mara"], place: "The pier" })).toContain(
      "Only a helper",
    );
    expect(read({ action: "placed", pages: ["Mara"] }, "t1")).toContain("where players meet");
    expect(story.book(PROJECT).placed).toEqual([]);
  });
  it("tells a helper what a person wants, what is different in a place and what a scene leads to", () => {
    add({ ...mara(), want: "To light every lamp", block: "The sea" });
    add({ ...emptyContent("place", "The pier"), rule: "Every night the sea takes one street" });
    const scene = emptyContent("scene", "The dark");
    add({
      ...scene,
      scene: scene.scene && { ...scene.scene, leadsTo: "Mara holds the last light" },
    });
    const text = read({ action: "read", pages: ["Mara", "The pier", "The dark"] });
    for (const words of ["light every lamp", "The sea", "takes one street", "the last light"])
      expect(text).toContain(words);
  });
});
