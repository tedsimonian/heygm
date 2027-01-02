import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, type Locator, test } from "@playwright/test";
import * as m from "@shared/i18n/messages.generated";
import { verifyCardImages } from "../../src/core/pi/cardImages";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { RISK_DIMENSIONS, type RiskAssessment } from "../../src/shared/risk";
import { REVIEW_CAREFULLY_WORDS } from "../../src/shared/vocabulary";
import { scratchDir } from "../helpers/scratchDirs";
import { bodyIn } from "./frames";
import { launchApp } from "./launch";
import { resizeWindow } from "./layout";
import { encodePng } from "./pictureFixtures";
import { shownCard, shownCardFrame } from "./stack";
import { runFromSearch } from "./windowKeys";

/**
 * Short cards in the real window (docs/advanced-information.md): what a card
 * keeps, the panel that holds the rest, a risky change that asks once more, a
 * long card's tabs and a job's quest list, each pressed as a person would.
 */
const LONG =
  "The save file has a new line for hearts, and an old save without it starts with three. ";
const choice = (name: string, legend: string, options: string[]) =>
  `<fieldset><legend>${legend}</legend>${options
    .map(
      (option, index) =>
        `<label><input type="radio" name="${name}" value="${option}"${index === 0 ? " data-gm-recommended" : ""}> ${option}</label>`,
    )
    .join("")}</fieldset>`;
const GLOWS = "The ball glows";
const LOST = "lose every saved game";
const RISK = {
  declared: Object.fromEntries(
    RISK_DIMENSIONS.map((dimension) => [
      dimension,
      dimension === "undo"
        ? { level: "high", why: `Every player could ${LOST}.` }
        : { level: "low", why: "One small file." },
    ]),
  ),
} as unknown as RiskAssessment;

function seed(userDataDir: string) {
  const db = openDatabase(userDataDir);
  try {
    const tasks = new TaskService({ db, strict: true });
    const cards = new CardStore(db);
    seedTask(tasks, { id: "hearts", title: "Save hearts", status: "idle" });
    const plan = (lamp: "next" | "current") => [
      { label: "Draw the boat", short: "Boat", state: "done" as const },
      { label: "Light the rocks", short: "Lamp", state: lamp },
    ];
    tasks.noteProgress("hearts", "Drew the boat", "helper", plan("next"));
    tasks.noteProgress("hearts", "Three rocks are lit", "helper", plan("current"));
    const card = { meta: "", status: "ready" as const, author: "helper" as const };
    cards.upsert({
      ...card,
      id: "risky",
      taskId: "hearts",
      priority: 90,
      createdAt: Date.now() - 1000,
      title: "This changes saved games",
      body: `<p>Hearts now stay when you close the game.</p><h3>What changed</h3><p>${LONG.repeat(4)}</p><div class="gm-row"><b>Old saves</b><span>An old save starts with three hearts, and nothing else in it changes at all.</span></div>`,
      risk: RISK,
      actions: [
        {
          id: "merge",
          label: "Add it to the game",
          default: true,
          variant: "primary",
          effect: { kind: "merge", after: "close" },
        },
        { id: "review", label: REVIEW_CAREFULLY_WORDS, care: "reviewed" },
        { id: "discard", label: "Discard", effect: { kind: "settle", mode: "discard" } },
      ],
    });
    cards.upsert({
      ...card,
      id: "noodles",
      taskId: "hearts",
      priority: 80,
      createdAt: Date.now(),
      title: "An editor for your noodles",
      body: `<p>Look at the noodle.</p><canvas width="600" height="160"></canvas><h3>Prices</h3>${choice("price", "Who sets a price?", ["You", "The game"])}${choice("time", "How long does it cook?", ["Short", "Long"])}<h3>For the coder</h3><p>${LONG.repeat(6)}</p>`,
      actions: [
        { id: "go", label: "Start building", variant: "primary", default: true },
        { id: "no", label: "Not yet" },
      ],
    });
  } finally {
    db.close();
  }
}

/** A finished job whose card shows its ball before, white, and after, yellow. */
async function seedPair(userDataDir: string) {
  const worktree = scratchDir("heygm-short-cards-pair-");
  mkdirSync(join(worktree, "shots"));
  const paint = { before: [255, 255, 255], after: [255, 220, 60] } as const;
  for (const [name, color] of Object.entries(paint))
    writeFileSync(
      join(worktree, "shots", `${name}.png`),
      encodePng(320, 180, () => [...color]),
    );
  const cell = (name: string) => `<td><img src="shots/${name}.png" alt="${name}"></td>`;
  const verified = await verifyCardImages(
    `<p>The ball glows now.</p><table data-gm-compare><tbody><tr>${cell("before")}${cell("after")}</tr></tbody></table>`,
    { worktree, dir: join(userDataDir, "helpers", "glow", "cards"), taskId: "glow" },
  );
  const db = openDatabase(userDataDir);
  try {
    const tasks = new TaskService({ db, strict: true });
    seedTask(tasks, { id: "glow", title: "Make the ball glow", status: "idle" });
    tasks.noteProgress("glow", `${GLOWS.replace("ball", "**ball**")} at last`, "helper");
    tasks.close("glow", { status: "done", reason: "merged", actor: "host" });
    new CardStore(db).upsert({
      ...verified,
      id: "glow-card",
      taskId: "glow",
      meta: "",
      status: "ready",
      author: "gm",
      priority: 10,
      createdAt: Date.now(),
      title: GLOWS,
      actions: [{ id: "ok", label: "Nice", variant: "primary", default: true }],
    });
  } finally {
    db.close();
  }
}

test("a card keeps a few words, warns of a risk, and holds the rest one press away", async () => {
  const userDataDir = scratchDir("heygm-short-cards-");
  seed(userDataDir);
  const { app, page } = await launchApp({ userDataDir, lists: "new-profile" });
  try {
    const front = shownCard(page, "This changes saved games");
    const body = shownCardFrame(page);
    await test.step("the long words wait in Advanced information", async () => {
      await expect(front.locator("[data-risk-band]")).toHaveAttribute("data-risk-band", "high");
      await expect(front.locator("[data-risk-band]")).toContainText(LOST);
      await expect(front.getByText(m.cardRiskSecondLook())).toBeVisible();
      await expect(body.getByText("Hearts now stay")).toBeVisible();
      await expect(body.getByText("The save file has a new line").first()).toBeHidden();
      await front.locator("[data-advanced-button]").click();
      const panel = page.locator("[data-advanced-panel]");
      await expect(bodyIn(panel).getByText("The save file has a new line").first()).toBeVisible();
      // Beside a card the panel is narrow: a row's name stands above its text, never squeezed next to it.
      const name = await bodyIn(panel).getByText("Old saves").boundingBox();
      const words = await bodyIn(panel)
        .getByText("An old save starts with three hearts")
        .boundingBox();
      expect(words?.y).toBeGreaterThanOrEqual((name?.y ?? 0) + (name?.height ?? 0) - 1);
      for (const id of ["asked", "risk", "ai", "did"]) {
        const tab = panel.locator(`[data-advanced-tab="${id}"]`);
        if (id === "asked" && (await tab.count()) === 0) continue;
        await tab.click();
        await expect(panel.locator("[data-advanced-shown]")).toHaveAttribute(
          "data-advanced-shown",
          id,
        );
      }
      await panel.locator("[data-advanced-close]").click();
      await expect(panel).toBeHidden();
    });
    await test.step("a risky change asks once more, and No keeps it out of the game", async () => {
      await front.locator('[data-card-press="merge"]').click();
      await expect(front.getByText(m.cardRiskConfirm())).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(front.getByText(m.cardRiskConfirm())).toBeHidden();
      await expect(front.locator('[data-card-press="merge"]')).toBeVisible();
    });
    await test.step("a long card shows its questions before a yes can answer them", async () => {
      await page.getByRole("button", { name: "Next card" }).click();
      const long = shownCard(page, "An editor for your noodles");
      const go = long.locator('[data-card-press="go"]');
      await expect(go).toContainText(m.cardPartToAsk());
      const inside = shownCardFrame(page);
      await expect(inside.getByText("Who sets a price?")).toBeHidden();
      await go.click();
      await expect(inside.getByText("Who sets a price?")).toBeVisible();
      await expect(go).toContainText("Start building");
      await long.locator('[data-card-part="more"]').click();
      await expect(inside.getByText("For the coder")).toBeVisible();
    });
    await test.step("the keyboard reaches the tabs, moves along them, and goes on into the part they show", async () => {
      const tab = (part: string) =>
        shownCard(page, "An editor for your noodles").locator(`[data-card-part="${part}"]`);
      await runFromSearch(app, page, "focus.card-body");
      await page.keyboard.press("Tab");
      await expect(tab("more")).toBeFocused();
      await page.keyboard.press("ArrowLeft");
      await expect(tab("ask")).toHaveAttribute("aria-selected", "true");
      await expect(tab("ask")).toBeFocused();
      await page.keyboard.press("Tab");
      await expect(shownCardFrame(page).getByRole("radio").first()).toBeFocused();
    });
  } finally {
    await app.close();
  }
});

test("a job's page shows how the work looks now, in plain words", async () => {
  const userDataDir = scratchDir("heygm-short-cards-");
  await seedPair(userDataDir);
  const { app, page } = await launchApp({ userDataDir, lists: "new-profile" });
  try {
    await shownCard(page, GLOWS).getByText("Make the ball glow").click();
    const quest = page.locator("[data-job-quest]");
    await expect(quest.getByRole("button", { name: "after" })).toBeVisible();
    await expect(quest.locator('[data-task-fact="now"]')).toContainText(GLOWS);
    await expect(page.locator("[data-record-context]")).toContainText(m.jobAdded());
  } finally {
    await app.close();
  }
});

const KEYS = ["Steam", "Itch", "Epic", "Sound"];

/** Three cards whose own rows leave little room for their words: a red warning, five long answers, four fields. */
function seedCrowded(userDataDir: string) {
  const db = openDatabase(userDataDir);
  try {
    seedTask(new TaskService({ db, strict: true }), {
      id: "bees",
      title: "Build the bees",
      status: "idle",
    });
    const cards = new CardStore(db);
    const words = `<div>${`<p>${LONG}</p>`.repeat(3)}<canvas width="600" height="300"></canvas><p>The very last line.</p></div>`;
    const card = { taskId: "bees", meta: "", status: "ready" as const, createdAt: Date.now() };
    cards.upsert({
      ...card,
      id: "warned",
      author: "helper",
      priority: 90,
      title: "Your bees have a whole year",
      body: words,
      risk: RISK,
      actions: [
        { id: "add", label: "Add it to the game", variant: "primary", default: true },
        { id: "later", label: "Not yet" },
      ],
    });
    cards.upsert({
      ...card,
      id: "answers",
      author: "helper",
      priority: 80,
      title: "Which bees do you want?",
      body: words,
      actions: ["sleep", "fly", "sing", "dig", "hide"].map((does) => ({
        id: does,
        label: `Bees that ${does} all winter and wake up in the first warm week`,
      })),
    });
    const fields = KEYS.map((name, at) => ({ id: `f${at}`, name, place: "The store page" }));
    cards.upsert({
      ...card,
      id: "fields",
      author: "host",
      priority: 70,
      title: "Keys for your stores",
      body: words,
      actions: [
        {
          id: "keep",
          label: "Keep",
          effect: { kind: "host", op: "secrets-keep", arg: JSON.stringify({ fields }) },
        },
        { id: "no", label: "Not now" },
      ],
    });
  } finally {
    db.close();
  }
}

test("in the smallest window the wheel reaches every word and every button of a crowded card", async () => {
  const userDataDir = scratchDir("heygm-short-cards-crowded-");
  seedCrowded(userDataDir);
  const { app, page } = await launchApp({ userDataDir, lists: "new-profile" });
  try {
    await resizeWindow(app, page, { width: 960, height: 640 });
    /** Turns the wheel over `place` a notch at a time until `seen` stands whole in sight, as a person would. */
    const wheelTo = async (place: Locator, seen: Locator) => {
      await place.hover();
      await expect(async () => {
        await page.mouse.wheel(0, 60);
        await expect(seen).toBeInViewport({ ratio: 1, timeout: 150 });
      }).toPass({ timeout: 15_000 });
    };
    const reach = async (title: string, last: Locator) => {
      const card = shownCard(page, title);
      const body = card.locator("[data-card-body]");
      // Its words are there to read before anyone scrolls.
      await expect(shownCardFrame(page).getByText(LONG.trim()).first()).toBeInViewport();
      await wheelTo(body, shownCardFrame(page).getByText("The very last line."));
      await wheelTo(card.locator("[data-card-head]"), last);
    };
    const warned = shownCard(page, "Your bees have a whole year");
    await test.step("the wheel works on the red warning too, which moves with the words", async () => {
      const end = shownCardFrame(page).getByText("The very last line.");
      await expect(end).not.toBeInViewport();
      await wheelTo(warned.getByText(m.cardRiskHigh()), end);
      await expect(warned.locator("[data-risk-band]")).not.toBeInViewport();
    });
    await shownCardFrame(page).getByText(LONG.trim()).first().scrollIntoViewIfNeeded();
    await reach("Your bees have a whole year", warned.locator('[data-card-press="add"]'));
    await page.getByRole("button", { name: "Next card" }).click();
    const answers = shownCard(page, "Which bees do you want?");
    await reach("Which bees do you want?", answers.locator('[data-card-press="hide"]'));
    await page.getByRole("button", { name: "Next card" }).click();
    const fields = shownCard(page, "Keys for your stores");
    await reach("Keys for your stores", fields.locator('[data-card-press="keep"]'));
  } finally {
    await app.close();
  }
});
