import { expect, test } from "@playwright/test";
import * as m from "@shared/i18n/messages.generated";
import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import { RISK_DIMENSIONS, type RiskAssessment } from "../../src/shared/risk";
import { REVIEW_CAREFULLY_WORDS } from "../../src/shared/vocabulary";
import { scratchDir } from "../helpers/scratchDirs";
import { bodyIn } from "./frames";
import { launchApp } from "./launch";
import { shownCard, shownCardFrame } from "./stack";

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
        `<label><input type="radio" name="${name}" value="${option}"${index === 0 ? " data-inf-recommended" : ""}> ${option}</label>`,
    )
    .join("")}</fieldset>`;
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
    tasks.noteProgress("hearts", "Drew the boat", "crewmate", plan("next"));
    tasks.noteProgress("hearts", "Three rocks are lit", "crewmate", plan("current"));
    const card = { meta: "", status: "ready" as const, author: "crewmate" as const };
    cards.upsert({
      ...card,
      id: "risky",
      taskId: "hearts",
      priority: 90,
      createdAt: Date.now() - 1000,
      title: "This changes saved games",
      body: `<p>Hearts now stay when you close the game.</p><h3>What changed</h3><p>${LONG.repeat(4)}</p>`,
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
  } finally {
    await app.close();
  }
});
