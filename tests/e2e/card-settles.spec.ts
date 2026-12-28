import { expect, test } from "@playwright/test";
import { CardStore } from "../../src/core/storage/cardStore";
import { CostLimitStore } from "../../src/core/storage/costLimitStore";
import { openDatabase } from "../../src/core/storage/db";
import * as m from "../../src/shared/i18n/messages.generated";
import { scratchDir } from "../helpers/scratchDirs";
import { launchApp } from "./launch";
import { readSavedData } from "./savedData";
import { shownCard, shownEntry } from "./stack";
import { STUDIO, seedStudio, studioAtWork } from "./studioHome";
import { pressWindowKey } from "./windowKeys";

const TASK = "studio-working-0";
const TITLE = "The lamp shop passed its $5 limit";

/**
 * A card that opens by itself (docs/keyboard.md, "Handlers").
 *
 * - Promised result: a press meant for what stood there before never answers
 *   it, and one click never switches the money stop off.
 * - Data: `seedStudio`'s question in front of a job that passed its limit.
 * - Completion signal: the job's own limit, read from the saved data.
 * - Platform prerequisites: none beyond the hermetic launcher.
 * - Shared resources: none; its own userData and HOME.
 */
test("a card that opens by itself takes no stray press, and No limit asks once more", async () => {
  test.setTimeout(120_000);
  const userDataDir = scratchDir("heygm-card-settles-");
  seedStudio(userDataDir, { problem: false });
  const db = openDatabase(userDataDir);
  new CardStore(db).upsert({
    id: `card-cost-${TASK}`,
    taskId: TASK,
    author: "host",
    priority: 1,
    title: TITLE,
    meta: "",
    body: "<p>This task has spent about $5.10.</p>",
    status: "ready",
    createdAt: Date.now(),
    actions: [
      {
        id: "allow-more",
        label: "Allow $5 more",
        variant: "primary",
        default: true,
        effect: { kind: "host", op: "allow-cost", arg: TASK },
      },
      {
        id: "no-limit",
        label: "No limit for this task",
        effect: { kind: "host", op: "lift-cost-limit", arg: TASK },
      },
    ],
  });
  db.close();
  const { app, page, close } = await launchApp({
    withMockProvider: true,
    scenarios: [studioAtWork],
    lists: "new-profile",
    userDataDir,
  });
  try {
    const limit = () =>
      readSavedData(userDataDir, (saved) => new CostLimitStore(saved).taskLimit(TASK)?.limit);
    // The moment the card is drawn, before a person could read it, the page itself
    // says whether a click would land on its buttons.
    const landed = page.evaluate(
      () =>
        new Promise<{ settling: boolean; takesClick: boolean }>((resolve) => {
          const look = () => {
            const presses = document.querySelector<HTMLElement>(
              '[data-stage-entry="shown"] [data-card-press="no-limit"]',
            );
            const surface = presses?.closest("[data-card-revealed]");
            if (!presses || !surface) return requestAnimationFrame(look);
            const box = presses.getBoundingClientRect();
            const hit = document.elementFromPoint(
              box.left + box.width / 2,
              box.top + box.height / 2,
            );
            resolve({
              settling: surface.hasAttribute("data-card-settling"),
              takesClick: presses.contains(hit),
            });
          };
          look();
        }),
    );
    await shownEntry(page).getByRole("button", { name: "Put aside", exact: true }).click();
    expect(await landed).toEqual({ settling: true, takesClick: false });

    const card = shownCard(page, TITLE);
    const noLimit = card.getByRole("button", { name: "No limit for this task", exact: true });
    const cancel = card.getByRole("button", { name: m.recordDropCancel(), exact: true });
    const yes = card.getByRole("button", { name: m.cardNoLimitConfirmYes(), exact: true });
    // The click waits by itself until the buttons take one.
    await noLimit.click();
    await expect(card.getByText(m.cardNoLimitConfirm())).toBeVisible();
    await expect(cancel).toBeFocused();
    expect(limit()).toBeUndefined();
    await cancel.click();
    await expect(noLimit).toBeFocused();
    await pressWindowKey(app, "2", ["meta"]);
    await expect(cancel).toBeFocused();
    expect(limit()).toBeUndefined();
    await yes.click();
    await expect.poll(limit).toEqual({ none: true });
    await expect(page.getByText(STUDIO.question)).toHaveCount(0);
  } finally {
    await close();
  }
});
