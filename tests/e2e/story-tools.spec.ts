import { expect, type Page, test } from "@playwright/test";
import { openDatabase } from "../../src/core/storage/db";
import { StoryStore } from "../../src/core/story/storyStore";
import { seedProject } from "../../src/core/workspace/seedProject";
import * as m from "../../src/shared/i18n/messages.generated";
import { emptyContent, type StoryContent } from "../../src/shared/story/types";
import { scratchDir } from "../helpers/scratchDirs";
import { unevenCardRows } from "./cardRows";
import { launchApp } from "./launch";
import { readSavedData } from "./savedData";
import {
  SORTED,
  storySorting,
  storyTasting,
  TASTERS,
  tasterModels,
} from "./scenarios/storyWriting";
import { focusOn, pressKey, runFromSearch, typeInto } from "./windowKeys";

const PROJECT = "repo-ember";
/** Words this spec puts in the story itself. */
const SAID = {
  everyday: "Hot dogs!",
  rain: "Get under the umbrella!",
  met: "A baker from the pier.",
} as const;

function emptyGame(): string {
  const userDataDir = scratchDir("heygm-story-tools-");
  const db = openDatabase(userDataDir);
  seedProject(db, { id: PROJECT, name: "Ember Trail", path: scratchDir("heygm-ember-") });
  db.close();
  return userDataDir;
}

const bookOf = (userDataDir: string) =>
  readSavedData(userDataDir, (held) => new StoryStore(held).book(PROJECT));

/** A page as the first story screen saved it: things to find were plain words, and nobody had lines. */
function oldShape(content: StoryContent): string {
  const { lines: _lines, cast: _cast, ...old } = content;
  return JSON.stringify({ ...old, clues: content.clues.map(({ text }) => text) });
}

/** Presses and types as a person at the keyboard would, inside the Story screen. */
function hands(page: Page) {
  const screen = page.locator("[data-story-screen]");
  return {
    screen,
    press: (name: string | RegExp) =>
      pressKey(screen.getByRole("button", { name, exact: typeof name === "string" }), "Enter"),
    type: async (label: string, words: string) => {
      const field = screen.getByLabel(label, { exact: true });
      await focusOn(field);
      await typeInto(field, words);
    },
    /** Opens one of the tools under More tools, from the plan. */
    tool: async (name: "finds" | "people" | "main" | "pages") => {
      const more = screen.locator("[data-story-more-tools]");
      await expect(more).toBeVisible();
      if ((await more.getAttribute("open")) === null)
        await pressKey(more.locator("summary"), "Enter");
      await pressKey(more.locator(`[data-story-tool="${name}"]`), "Enter");
    },
  };
}

/**
 * A person writes the whole story on one page (docs/story.md, "Write").
 *
 * - Promised result: a name with no page is offered one, and "Not a name"
 *   stays quiet; what the model finds waits, and only Keep and Add it put it
 *   in; a statement the person writes stands beside it.
 * - Data: a game with no story, and a gate the found words belong on.
 * - Completion signal: the saved pages and outline.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("writing on one page finds names, what must stay true and what belongs in the game", async () => {
  test.setTimeout(120_000);
  const userDataDir = emptyGame();
  const db = openDatabase(userDataDir);
  const store = new StoryStore(db);
  const gate = store.addPage(PROJECT, emptyContent("place", "Burned Gate"), Date.now());
  db.close();
  const { app, page, close } = await launchApp({
    userDataDir,
    withMockProvider: true,
    scenarios: [storySorting(() => gate)],
  });
  const { screen, press, type, tool } = hands(page);
  const main = () => {
    const { pages, outline } = bookOf(userDataDir);
    return pages.find(({ id }) => id === outline.main)?.draft;
  };
  try {
    await runFromSearch(app, page, "story.open");
    await tool("main");
    const body = screen.getByLabel(m.storyMainTitle(), { exact: true });
    await expect(body).toBeFocused();
    await typeInto(body, SORTED.words);

    await test.step("a name with no page gets one, and a word that is no name goes quiet", async () => {
      await press(`Sister Maren · ${m.storyNoPageShort()}`);
      const card = page.locator("[data-story-card]");
      await pressKey(card.getByRole("button", { name: m.storyKindCharacter() }), "Enter");
      await expect(screen.locator("mark", { hasText: "Sister Maren" })).toHaveAttribute(
        "data-story-sure",
        "yes",
      );
      await press(`Bread Day · ${m.storyNoPageShort()}`);
      await pressKey(card.getByRole("button", { name: m.storyNotName() }), "Enter");
      await expect(screen.locator("mark", { hasText: "Bread Day" })).toHaveCount(0);
      expect(bookOf(userDataDir).outline.notNames).toEqual(["bread day"]);
    });
    await test.step("what was found waits, and only a press puts it in", async () => {
      await press(m.storyKeepFind());
      const [kept, skipped] = SORTED.keep;
      await expect(
        screen.getByRole("button", { name: `${m.storyKeepIt()}: ${kept}` }),
      ).toBeVisible();
      expect(main()?.facts).toEqual([]);
      await press(`${m.storyKeepIt()}: ${kept}`);
      await expect.poll(() => main()?.facts.map(({ text }) => text)).toEqual([kept]);
      await expect(
        screen.getByRole("button", { name: `${m.storyKeepIt()}: ${skipped}` }),
      ).toBeFocused();
      await press(`${m.storyNotThis()}: ${skipped}`);
      await press(`${m.storyAddIt()}: ${SORTED.find}`);
      await expect(screen.locator("[data-story-small]")).toHaveCount(0);
      const { pages } = bookOf(userDataDir);
      expect(pages.find(({ id }) => id === gate)?.draft.clues).toEqual([
        { text: SORTED.find, tells: "", wrong: false },
      ]);
    });
    await test.step("a statement of the person's own stands beside it", async () => {
      await type(m.storyKeepOwn(), "Nobody can swim.");
      await page.keyboard.press("Enter");
      await expect
        .poll(() => main()?.facts.map(({ text }) => text))
        .toEqual([SORTED.keep[0], "Nobody can swim."]);
      await press(m.storyKeepWhy());
      await expect(screen.getByText(m.storyKeepWhyExample())).toBeVisible();
    });
    await test.step("the page is approved with what was kept", async () => {
      await press(m.storyApprovePage());
      await expect(screen.locator("[data-story-state-line]")).toHaveText(m.storyApproved());
      await expect(screen.locator("[data-story-edit]")).toBeFocused();
    });
  } finally {
    await close();
  }
});

/**
 * A game shows only the parts it needs, and each tool works on its own
 * (docs/story.md, "Parts" and "More tools").
 *
 * - Promised result: a part switched on shows its shelf and one switched off
 *   hides it and keeps its words; a secret counts its pieces and never a wrong
 *   one; the line with the most that fits is said, and silence is said
 *   plainly; the made-up people follow the rules, and one kept gets a page.
 * - Data: a game with no story.
 * - Completion signal: the saved pages and outline.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("a game shows the story tools it needs, and each does what it says", async () => {
  test.setTimeout(180_000);
  const userDataDir = emptyGame();
  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  const { screen, press, type, tool } = hands(page);
  const part = (name: string) => screen.locator(`[data-story-part="${name}"]`);
  const shelf = (name: string) => screen.locator(`[data-story-shelf="${name}"]`);
  const pick = async (label: string, choice: string) => {
    await screen.getByLabel(label, { exact: true }).last().selectOption({ label: choice });
  };
  const secret = "The mayor sold the bridge.";
  try {
    await runFromSearch(app, page, "story.open");
    await test.step("only the parts switched on show", async () => {
      await pressKey(screen.locator('[data-story-tells="mix"]'), "Enter");
      await pressKey(part("lines"), " ");
      await pressKey(part("places"), " ");
      await expect(screen.getByRole("switch", { checked: true })).toHaveCount(2);
      await press(m.storyPartsDone());
      await expect(shelf("lines")).toBeVisible();
      await expect(shelf("people")).toBeVisible();
      await expect(screen.locator("[data-story-shelf]")).toHaveCount(2);
      await expect(screen.locator("[data-story-rail]")).toHaveCount(0);
    });

    await test.step("a secret counts the pieces that tell it, and not the wrong ones", async () => {
      await tool("finds");
      await type(m.storyTruthNew(), secret);
      await page.keyboard.press("Enter");
      const truth = screen.locator("[data-story-truth]");
      await expect(truth).toContainText(m.storyTruthHidden());
      const piece = async (name: string, words: string, wrong: boolean) => {
        await press(m.storyFindAdd());
        await pick(m.storyFindWhere(), m.storyPickNewKind({ kind: m.storyKindItem() }));
        await type(m.storyPageTitle(), name);
        await type(m.storyFindWords(), words);
        await pick(m.storyFindTells(), m.storyFindHints({ secret }));
        if (wrong) await screen.getByLabel(m.storyFindWrongTick()).check();
        await press(m.storyAddIt());
        await expect(screen.locator("[data-story-found-on]", { hasText: name })).toContainText(
          wrong ? m.storyFindWrongAbout({ secret }) : m.storyFindHints({ secret }),
        );
      };
      await piece("Burned ring", "Soot under the gold.", false);
      await expect(truth).toContainText(m.storyTruthPieces({ count: 1 }));
      await piece("Old song", "The dragon did it.", true);
      await expect(truth).toContainText(m.storyTruthPieces({ count: 1 }));

      await press(m.storyEditNamed({ name: "The dragon did it." }));
      await screen.getByLabel(m.storyFindWrongTick()).uncheck();
      await press(m.storyDone());
      await expect(truth).toContainText(m.storyTruthPieces({ count: 2 }));
      await press(m.storyEditNamed({ name: "The dragon did it." }));
      await pick(m.storyFindTells(), m.storyFindAlone());
      await press(m.storyDone());
      await pressKey(truth, "Enter");
      await expect(screen.locator("[data-story-found-on]")).toHaveCount(1);
      await press(m.storyShowAll());
      await expect(screen.locator("[data-story-found-on]")).toHaveCount(2);
      await press(m.storyApproveNamed({ name: "Burned ring" }));
      await expect(screen.getByRole("button", { name: "Burned ring", exact: true })).toBeFocused();
      await expect(
        screen.locator("[data-story-found-on]", { hasText: "Burned ring" }),
      ).toContainText(m.storyStateApproved());
      // One approved and one not: the two cards still end on one line.
      expect(await unevenCardRows(page)).toEqual([]);
    });

    await test.step("the line that fits best is said", async () => {
      // The first line answers a question, and its card opens who says what.
      await press(m.storyBackPlain());
      await press(m.storyLineAdd());
      await typeInto(screen.locator("[data-story-answer-field]"), SAID.everyday);
      await page.keyboard.press("Enter");
      await typeInto(screen.locator("[data-story-answer-field]"), "Hot Dog Hal");
      await page.keyboard.press("Enter");
      await press(m.storyNext());
      await press(m.storySkip());
      await pressKey(shelf("lines").locator("[data-story-piece-card]"), "Enter");
      const said = screen.getByLabel(m.storyLineWords({ name: "Hot Dog Hal" }), { exact: true });
      await expect(said).toHaveValue(SAID.everyday);
      await press(m.storyLineAddFor({ name: "Hot Dog Hal" }));
      await expect(said.nth(1)).toBeFocused();
      await typeInto(said.nth(1), SAID.rain);
      await pick(m.storyWhenAdd(), m.storyWhenNew());
      await type(m.storyWhenNewWords(), "it is raining");
      await page.keyboard.press("Enter");
      const rain = screen.getByRole("checkbox", { name: "it is raining" });
      const answer = screen.locator("[data-story-answer]");
      await press(m.storySay());
      await expect(answer).toContainText(SAID.everyday);
      await expect(answer).toContainText(m.storySaidEveryday());
      await pressKey(rain, " ");
      await expect(answer).toHaveText("");
      await press(m.storySay());
      await expect(answer).toContainText(SAID.rain);
      await expect(answer).toContainText(m.storySaidWhy({ count: 1 }));
      expect(bookOf(userDataDir).outline.variables).toEqual([
        { type: "boolean", id: "it_is_raining", description: "it is raining", initial: false },
      ]);
      await pressKey(rain, " ");
      await press(m.storyRemoveNamed({ name: SAID.everyday }));
      await press(m.storySay());
      await expect(answer).toContainText(m.storySilence());
      await press(m.storyRemembersEdit());
      await expect(screen.locator("[data-story-outline]")).toBeVisible();
      await press(m.storyBackPlain());
      await press(m.storySpeakerAdd());
      await pick(m.storyWhoTalks(), m.storyPickNewKind({ kind: m.storyKindCharacter() }));
      await type(m.storyPageTitle(), "Old Bo");
      await press(m.storyAddIt());
      await expect(
        screen.getByLabel(m.storyLineWords({ name: "Old Bo" }), { exact: true }),
      ).toBeFocused();
      await press(m.storyBackPlain());
    });

    await test.step("made-up people follow the rules, and one kept gets a page", async () => {
      await tool("people");
      await press(m.storyPeopleTown());
      const strangers = screen.locator("[data-story-stranger]");
      await expect(strangers).toHaveCount(3);
      const miner = m.storyCastJobMiner();
      const homes = async () =>
        (await strangers.allInnerTexts()).filter(
          (words) => words.includes(miner) && !words.includes(m.storyCastHomeMine()),
        );
      for (let i = 0; i < 15; i++) {
        await press(m.storyPeopleMake());
        expect(await homes()).toEqual([]);
      }
      const name = await strangers.first().locator("b").innerText();
      await press(m.storyPeopleKeepNamed({ name }));
      await expect(strangers).toHaveCount(2);
      await expect(
        screen.getByRole("region", { name: m.storyPeopleKept() }).getByRole("button", { name }),
      ).toBeVisible();
      await expect
        .poll(() =>
          bookOf(userDataDir).pages.some(
            ({ draft }) => draft.kind === "character" && draft.title === name,
          ),
        )
        .toBe(true);

      await press(m.storyRuleAdd());
      await pick(m.storyRuleKind(), m.storyRuleKindNever());
      await pick(m.storyRuleFirst(), miner);
      await pick(m.storyRuleSecond(), m.storyCastHomeMine());
      await press(m.storyAddIt());
      const never = m.storyRuleNever({ first: miner, second: m.storyCastHomeMine() });
      await expect(screen.getByRole("switch", { name: never })).toBeChecked();
      await press(m.storyPeopleMake());
      expect((await strangers.allInnerTexts()).join(" ")).not.toContain(miner);
      await pressKey(screen.getByRole("switch", { name: never }), " ");
      await press(m.storyRemoveNamed({ name: never }));

      await type(m.storyPartOwn({ part: m.storyCastJob() }), "smuggler");
      await page.keyboard.press("Enter");
      const often = (choice: string) =>
        screen.getByRole("slider", { name: m.storyOftenOf({ name: choice }) });
      for (const choice of [miner, m.storyCastJobRopes(), m.storyCastJobMedic()]) {
        await pressKey(often(choice), "Home");
        await expect(often(choice)).toHaveValue("0");
      }
      await press(m.storyPeopleMake());
      for (const words of await strangers.allInnerTexts()) expect(words).toContain("smuggler");
    });

    await test.step("a part put away keeps its words", async () => {
      await press(m.storyBackPlain());
      await press(m.storyChangeParts());
      await expect(part("lines")).toContainText(/\d/);
      await pressKey(part("lines"), " ");
      await page.keyboard.press("Escape");
      await expect(shelf("lines")).toHaveCount(0);
      await expect(screen.locator("[data-story-change-parts]")).toBeFocused();
      await expect.poll(() => bookOf(userDataDir).outline.parts).toEqual(["people"]);
      expect(
        bookOf(userDataDir).pages.find(({ draft }) => draft.title === "Hot Dog Hal")?.draft.lines,
      ).toHaveLength(1);
    });
  } finally {
    await close();
  }
});

/**
 * A story saved before the tools opens whole, and made-up people can start
 * from nothing (docs/story.md, "Parts").
 *
 * - Promised result: the old story opens on its line with what it holds
 *   shown as parts, its things to find and its approval; a misspelled name is
 *   fixed from the list under the words; people come from the person's own
 *   part, "Only one person" holds, and an empty group says what to do.
 * - Data: a pier with one old clue, a ferryman and a scene, as the first
 *   story screen saved them.
 * - Completion signal: the saved pages.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("an older story opens whole, and people can be made from nothing", async () => {
  test.setTimeout(120_000);
  const userDataDir = emptyGame();
  const db = openDatabase(userDataDir);
  const store = new StoryStore(db);
  const old = (content: StoryContent) => {
    const id = store.addPage(PROJECT, content, Date.now());
    store.approve(id, 1, Date.now());
    const words = oldShape(content);
    db.prepare("UPDATE story_pages SET draft_json = ? WHERE id = ?").run(words, id);
    db.prepare("UPDATE story_versions SET content_json = ? WHERE page_id = ?").run(words, id);
    return id;
  };
  old({ ...emptyContent("character", "Ferryman"), body: "He rows at night." });
  const boot = "A wet boot.";
  const pier = old({
    ...emptyContent("place", "The pier"),
    body: "It is old.",
    clues: [{ text: boot, tells: "", wrong: false }],
  });
  const night = emptyContent("scene", "Night");
  const scene = old({
    ...night,
    scene: night.scene && { ...night.scene, synopsis: "The Ferrymna waits." },
  });
  store.saveOutline(
    PROJECT,
    { title: "", chapters: [{ id: "one", title: "One", scenes: [scene] }], variables: [] },
    store.book(PROJECT).revision,
    Date.now(),
  );
  db.close();
  const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
  const { screen, press, type, tool } = hands(page);
  const make = screen.getByRole("button", { name: m.storyPeopleMake() });
  const draftOf = (id: string) => bookOf(userDataDir).pages.find((held) => held.id === id)?.draft;
  try {
    await runFromSearch(app, page, "story.open");
    await test.step("it opens on its line, all still approved", async () => {
      await expect(screen.getByRole("radio", { name: m.storyPlan(), exact: true })).toBeChecked();
      const first = screen.locator('[data-story-chapter="one"]');
      await expect(first.locator("[data-story-chapter-name]")).toHaveValue("One");
      await expect(first.locator(`[data-story-item="${scene}"]`)).toContainText("Night");
      await expect(screen.locator('[data-story-shelf="people"]')).toContainText("Ferryman");
      await expect(screen.locator('[data-story-shelf="places"]')).toContainText("The pier");
      await tool("pages");
      await expect(screen.locator("[data-story-waiting]")).toHaveText(m.storyAllApproved());
      await press(m.storyBackPlain());
      await tool("finds");
      await expect(screen.locator("[data-story-found-on]")).toContainText(boot);
      await expect(screen.locator("[data-story-found-on]")).toContainText(m.storyStateApproved());
      expect(draftOf(pier)?.clues).toEqual([{ text: boot, tells: "", wrong: false }]);
    });
    await test.step("a misspelled name is fixed from the list under the words", async () => {
      await press(m.storyBackPlain());
      await pressKey(screen.locator(`[data-story-item="${scene}"]`), "Enter");
      await pressKey(screen.locator("[data-story-open-page]"), "Enter");
      await pressKey(screen.locator("[data-story-edit]"), "Enter");
      await expect(screen.locator("[data-story-body]")).toBeFocused();
      await press(`Ferrymna · ${m.storyTypoShort()}`);
      await pressKey(
        page.locator("[data-story-card]").getByRole("button", { name: m.storyCardFix() }),
        "Enter",
      );
      await expect.poll(() => draftOf(scene)?.scene?.synopsis).toBe("The Ferryman waits.");
      await pressKey(page.getByRole("button", { name: m.storyBackPlain() }).first(), "Enter");
    });
    await test.step("people come from the person's own part and rule", async () => {
      await tool("people");
      await press(m.storyPeopleBlank());
      await expect(make).toBeDisabled();
      await press(m.storyPartAdd());
      await type(m.storyPartName(), "Job");
      await type(m.storyPartOwn({ part: "Job" }), "baker");
      await page.keyboard.press("Enter");
      await type(m.storyCastTell(), "A {job} from the pier.");
      const names = screen.getByLabel(m.storyCastNames());
      await focusOn(names);
      await typeInto(names, "Ada");
      await page.keyboard.press("Enter");
      await names.pressSequentially("Bo");
      await pressKey(make, "Enter");
      const strangers = screen.locator("[data-story-stranger]");
      await expect(strangers.first()).toContainText(SAID.met);
      await press(m.storyRuleAdd());
      await screen.getByLabel(m.storyRuleKind()).selectOption({ label: m.storyRuleKindOnce() });
      await screen.getByLabel(m.storyRuleFirst()).selectOption({ label: "baker" });
      await press(m.storyAddIt());
      await pressKey(make, "Enter");
      await expect(strangers).toHaveCount(1);
      await press(/^Keep this person: /);
      await expect(strangers).toHaveCount(0);
      await pressKey(make, "Enter");
      await expect(screen.getByText(m.storyPeopleNobody())).toBeVisible();
      await press(m.storyApproveNamed({ name: m.storyCastUntitled() }));
      await expect
        .poll(() => bookOf(userDataDir).pages.find(({ draft }) => draft.kind === "cast"))
        .toMatchObject({ approved: { version: 1 } });
    });
    await test.step("a second group stands beside the first", async () => {
      await press(m.storyPeopleMore());
      await expect(make).toBeDisabled();
      await screen.getByRole("combobox", { name: m.storyKindCast() }).selectOption({ index: 0 });
      await expect(make).toBeEnabled();
      await press(m.storyRemoveNamed({ name: "Job" }));
      await expect(make).toBeDisabled();
    });
  } finally {
    await close();
  }
});

/**
 * A person picks the writing model by reading (docs/story.md, "The writing model").
 *
 * - Promised result: both texts show with no name in the window, the pick
 *   names its writer and saves it, and "None of these" keeps the moment typed.
 * - Data: a game with no story and two connected models.
 * - Completion signal: the saved writing model, and its name in Help me write.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("a blind test hides who wrote each text until one is picked", async () => {
  test.setTimeout(120_000);
  const userDataDir = emptyGame();
  const { app, page, close } = await launchApp({
    userDataDir,
    withMockProvider: true,
    modelsJson: tasterModels,
    scenarios: [storyTasting],
  });
  const { screen, press, type, tool } = hands(page);
  const taste = screen.locator("[data-story-taste]");
  try {
    await runFromSearch(app, page, "story.open");
    await pressKey(screen.locator('[data-story-tells="chapters"]'), "Enter");
    await tool("main");
    // Starting puts the cursor in the page, a moment after the press.
    await expect(screen.getByLabel(m.storyMainTitle(), { exact: true })).toBeFocused();
    await press(m.storyWriteHelp());
    const wish = "Mara says no to the king.";
    const ask = screen.locator("[data-story-ask]");
    const moment = taste.getByLabel(m.storyTasteMoment(), { exact: true });
    await type(m.storyWhatChange(), wish);
    await press(m.storyTasteOpen());
    await expect(moment).toHaveValue(wish);
    await page.keyboard.press("Escape");
    await expect(ask).toHaveValue(wish);
    await expect(ask).toBeFocused();
    await press(m.storyTasteOpen());
    await expect(taste.getByRole("checkbox", { checked: true })).toHaveCount(TASTERS.length);
    await moment.fill("");
    await type(m.storyTasteMoment(), SAID.met);
    await press(m.storyBackPlain());
    await expect(ask).toHaveValue(wish);
    await press(m.storyTasteOpen());
    await expect(moment).toHaveValue(SAID.met);
    await press(m.storyTasteGo());

    const texts = taste.getByRole("article");
    await expect(texts).toHaveCount(TASTERS.length);
    await expect(texts.first().getByRole("button")).toBeFocused();
    const seen = await screen.innerHTML();
    for (const { id } of TASTERS) expect(seen).not.toContain(id);

    await press(m.storyTasteNone());
    await expect(moment).toHaveValue(SAID.met);
    await press(m.storyTasteGo());
    const [, second] = TASTERS;
    const liked = texts.filter({ hasText: second.text });
    await pressKey(liked.getByRole("button"), "Enter");
    await expect(taste.getByRole("status")).toContainText(m.storyTastePicked({ model: second.id }));
    await expect(liked).toContainText(second.id);
    await expect(liked).toContainText(m.storyTasteYours());
    await expect(screen.getByRole("button", { name: m.storyDone(), exact: true })).toBeFocused();
    await page.keyboard.press("Enter");

    await expect(screen).toContainText(m.storyWriterNow({ model: second.id }));
    await expect(ask).toHaveValue(wish);
    await press(m.storyTasteOpen());
    await page.keyboard.press("Escape");
    await expect(taste).toHaveCount(0);

    await pressKey(screen.locator("[data-story-settings]"), "Enter");
    await pressKey(page.locator("[data-setting] [data-story-taste-open]"), "Enter");
    await expect(taste).toBeVisible();
    await press(m.storyBackPlain());
    await expect(page.getByLabel(m.storyWriterTitle())).toBeInViewport();
  } finally {
    await close();
  }
});

/**
 * Words typed a moment before HeyGM goes away are kept (docs/story.md, "The screen").
 *
 * - Promised result: closing the window, quitting, and typing on without a
 *   rest each leave every word in the saved page.
 * - Data: a game with one page.
 * - Completion signal: the saved draft, read after the app has ended.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
for (const ending of ["the window closes", "the app quits"] as const)
  test(`the last words typed are saved when ${ending}`, async () => {
    const userDataDir = emptyGame();
    const db = openDatabase(userDataDir);
    const vell = new StoryStore(db).addPage(PROJECT, emptyContent("place", "Vell"), Date.now());
    db.close();
    const kept = () => bookOf(userDataDir).pages.find(({ id }) => id === vell)?.draft.body;
    const { app, page, close } = await launchApp({ userDataDir, withMockProvider: true });
    const { screen } = hands(page);
    try {
      await runFromSearch(app, page, "story.open");
      await pressKey(screen.locator(`[data-story-item="${vell}"]`), "Enter");
      await pressKey(screen.locator("[data-story-open-page]"), "Enter");
      const body = screen.locator("[data-story-body]");
      await focusOn(body);
      // Never a rest as long as the save waits for, so only the longest wait can save these.
      await body.pressSequentially("The river Vell floods in spring. ", { delay: 120 });
      expect(kept()).toContain("The river");
      const last = "Nobody can cross it then.";
      await typeInto(body, last);
      const ended = app.waitForEvent("close");
      await app.evaluate(({ app: running, BrowserWindow }, quits) => {
        // Not awaited by the page: the window goes at once, as a press on its X has it.
        setImmediate(() => {
          if (quits) running.quit();
          else for (const window of BrowserWindow.getAllWindows()) window.close();
        });
      }, ending === "the app quits");
      await ended;
      expect(kept()).toBe(`The river Vell floods in spring. ${last}`);
    } finally {
      await close();
    }
  });
