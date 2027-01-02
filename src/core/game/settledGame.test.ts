import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { newJourney } from "@shared/game/path";
import { expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { renderSettledGame, settledGame } from "./settledGame";

function game(files: Record<string, string>): string {
  const dir = scratchDir("settled-game-");
  mkdirSync(join(dir, "game"));
  for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, "game", name), text);
  return dir;
}
const journey = (answers: object) => {
  const fresh = newJourney({ name: "Moth" } as Parameters<typeof newJourney>[0], "2027-01-02");
  return JSON.stringify({ ...fresh, answers: { ...fresh.answers, ...answers } });
};

it("says what must always stay true and the look, in the person's words", async () => {
  const dir = game({
    "vision.md": "- The night is quiet\n",
    "journey.json": journey({
      promises: "- Nobody ever dies.\n\n2. One hand is enough to play",
      style: "pixel",
      palette: "dusk",
    }),
  });
  const settled = await settledGame(dir);
  expect(settled.promises).toEqual(["Nobody ever dies.", "One hand is enough to play"]);
  const words = renderSettledGame(settled, { plain: true });
  expect(words).toContain("game/vision.md");
  expect(words).toContain("- Nobody ever dies.\n- One hand is enough to play");
  expect(words).toContain("pixel art; dusk: deep blue");
  // The Game craft runbook names the page to every other helper.
  expect(renderSettledGame(settled)).not.toContain("game/vision.md");
});

it("points at the page when the lines are too long to say", async () => {
  const dir = game({ "journey.json": journey({ promises: "No blood. ".repeat(400) }) });
  const words = renderSettledGame(await settledGame(dir));
  expect(words).toContain("game/concept.md");
  expect(words).not.toContain("No blood");
});

it("says nothing where nothing was settled or the file cannot be read", async () => {
  expect(renderSettledGame(await settledGame(scratchDir("no-game-")), { plain: true })).toBe(
    undefined,
  );
  expect(renderSettledGame(await settledGame(game({ "journey.json": "{" })))).toBe(undefined);
});
