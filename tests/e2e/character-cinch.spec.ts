import { join } from "node:path";
import { expect, type Page, test } from "@playwright/test";
import { launchClaudeSeat, say } from "./claudeSeat";
import type { LaunchedApp } from "./launch";
import { ANSWER_PROMPT_MARKER, MOCK_ANSWER_TITLE, startMockProvider } from "./mockProvider";
import { heroShot, regionShot } from "./pictures";
import { CONTEXT_OVERFLOW_PROMPT_MARKER, contextOverflow } from "./scenarios/contextOverflow";
import { slowShortening } from "./scenarios/slowShortening";
import { closeOpenCards, shownCard } from "./stack";

/** INF-3011: while the first mate shortens its conversation, the GM's screen shows it thinking for the whole shortening, then its work again.
 * Fixture: real boxed Claude client, dummy subscription, isolated HOME/userData and a loopback provider that refuses the conversation as too long, then takes its time over the summary.
 * Completion: the window hears the shortening start and end inside the turn, the thinking face shows between them, and the turn ends (the busy state falls) after the answer card arrives.
 * Prerequisites: Electron and the SDK's client on macOS/Linux; no shared resources or real sign-in.
 */

declare global {
  interface Window {
    /** Each firstmate_state the window hears, in order. */
    __fmStates?: { busy: boolean; folding?: boolean }[];
    /** Each face the GM's screen showed, with whether a shortening was running. */
    __fmFaces?: { folding: boolean; face: string }[];
  }
}

/** Records what the window hears and each face the GM's screen shows. */
async function watch(page: Page): Promise<void> {
  await page.evaluate(() => {
    const states: { busy: boolean; folding?: boolean }[] = [];
    const faces: { folding: boolean; face: string }[] = [];
    window.__fmStates = states;
    window.__fmFaces = faces;
    let folding = false;
    window.heygm.events.on((event) => {
      if (event.type !== "firstmate_state") return;
      states.push(
        event.folding === undefined
          ? { busy: event.busy }
          : { busy: event.busy, folding: event.folding },
      );
      folding = event.folding === true;
    });
    const sample = () => {
      const face = document.querySelector<HTMLCanvasElement>('canvas[aria-label^="First mate - "]')
        ?.dataset.face;
      const last = faces.at(-1);
      if (face && (last?.face !== face || last.folding !== folding)) faces.push({ folding, face });
      requestAnimationFrame(sample);
    };
    requestAnimationFrame(sample);
  });
}

const states = (page: Page) => page.evaluate(() => window.__fmStates ?? []);
const faces = (page: Page) => page.evaluate(() => window.__fmFaces ?? []);

const restart = (page: Page) =>
  page.evaluate(() => {
    window.__fmStates?.splice(0);
    window.__fmFaces?.splice(0);
  });

/**
 * Returns once the last state the window heard is the first mate falling idle: the turn's end.
 * The answer card is filed inside the turn and shown while the first mate still asks
 * for its closing words, so a shown card is not the turn's end; reading the record
 * at the card raced that last request and missed the turn's end on a loaded run.
 */
const turnEnded = (page: Page) =>
  expect.poll(async () => (await states(page)).at(-1)?.busy, { timeout: 45_000 }).toBe(false);

test("the GM's screen shows it thinking while it shortens its conversation", async () => {
  const evidence = process.env.HEYGM_CINCH_EVIDENCE_DIR;
  const mockProvider = await startMockProvider({ scenarios: [contextOverflow, slowShortening] });
  let launched: LaunchedApp | undefined;
  try {
    launched = await launchClaudeSeat({ mockProvider });
    const { app, page } = launched;
    await watch(page);
    await say(page, `hello ${ANSWER_PROMPT_MARKER}`);
    await expect(shownCard(page, MOCK_ANSWER_TITLE)).toBeVisible();
    // The first turn has ended before the record starts over, so none of it reaches the next.
    await turnEnded(page);
    await closeOpenCards(page);
    await restart(page);
    const character = page.getByRole("img", { name: /^First mate - / });

    await say(page, `hello ${CONTEXT_OVERFLOW_PROMPT_MARKER} ${ANSWER_PROMPT_MARKER}`);
    // The shortening starts inside the turn, and the stand-in holds its summary.
    await expect
      .poll(async () => (await states(page)).some((state) => state.folding === true), {
        timeout: 45_000,
      })
      .toBe(true);
    // Before it: the working face. While it lasts: the thinking one.
    expect(await faces(page)).toContainEqual({ folding: false, face: "work" });
    await expect.poll(() => faces(page)).toContainEqual({ folding: true, face: "think" });
    if (evidence) {
      await regionShot(character, join(evidence, "character-cinch-after.png"));
      await heroShot(app, page, { region: character, name: "character-cinch" });
    }

    await expect(shownCard(page, MOCK_ANSWER_TITLE)).toBeVisible({ timeout: 45_000 });
    await turnEnded(page);
    expect(await states(page)).toEqual([
      { busy: true },
      { busy: true, folding: true },
      { busy: true, folding: false },
      { busy: false },
    ]);
    // With the card put away, the screen rests.
    await closeOpenCards(page);
    await expect.poll(async () => (await faces(page)).at(-1)?.face).toMatch(/rest|yes|hello|wink/);
  } finally {
    await launched?.close();
    await mockProvider.close();
  }
});
