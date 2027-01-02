import { expect } from "@playwright/test";
import { personTurn, renderWake } from "../../src/core/orchestrator/wakes";
import { askGm } from "./lastTurn";
import type { LaunchedApp } from "./launch";
import { served } from "./providerRequest";
import { waitForGmIdle } from "./studio";
import { GM_THREAD_CARD_TITLE, GM_THREAD_DEFAULT_LABEL } from "./studioCards";

/**
 * A marked version of the existing thread fixture, through the real
 * emitted-card interface. `asks: false` raises it as a note: after the
 * person chose on it, its id comes back only as a note.
 */
export async function emitContinuityCard(
  app: LaunchedApp,
  words: string,
  { asks = true }: { asks?: boolean } = {},
): Promise<void> {
  await waitForGmIdle(app.page);
  if (!app.mockProvider) throw new Error("Card continuity requires the mock provider");
  const answer = app.mockProvider.scriptGmTurn(
    served({ kind: "user", origin: "person", body: renderWake(personTurn(words, false)) }),
    [
      {
        name: "emit_card",
        args: {
          id: "gm-thread-card",
          title: GM_THREAD_CARD_TITLE,
          body: `<p>Lead with the caption, not the chips.</p><p>The chips are still there; they just are not the first thing you read.</p>${asks ? '<label for="tone">Tone</label><input id="tone" name="tone" value="calm">' : ""}`,
          holds_place: true,
          actions: asks
            ? [
                { id: "chips-first", label: "Lead with the chips" },
                { id: "caption-first", label: GM_THREAD_DEFAULT_LABEL, default: true },
              ]
            : [],
        },
      },
    ],
  );
  await askGm(app.page, words);
  await expect.poll(answer.outcome).toMatchObject({ state: "closed" });
}
