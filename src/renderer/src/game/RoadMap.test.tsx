import { readFileSync } from "node:fs";
import { applyChange, type GameView, newJourney, type PathChange } from "@shared/game/path";
import * as m from "@shared/i18n/messages.generated";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { RoadMap } from "./RoadMap";

// The console is a picture the window loads, and it says nothing.
vi.mock("./GmPicture", () => ({ GmPicture: () => null }));

const NOW = "2026-12-28T06:00:00.000Z";

/** What each step's button says, in the map's order, after these changes to a new game. */
function steps(...changes: PathChange[]): string[] {
  const journey = changes.reduce(
    (all, change) => applyChange(all, change, NOW),
    newJourney({ name: "Moth Post", way: "idea" }, NOW),
  );
  const drawn = renderToStaticMarkup(<RoadMap game={{ journey } as GameView} />);
  return [...drawn.matchAll(/<button.*?<\/button>/g)].map(([button]) =>
    button
      .replace(/<[^>]+>/g, " ")
      .replace(/\s+/g, " ")
      .trim(),
  );
}

describe("the words on the map", () => {
  it("says where the person is, what is next, and only dims what comes later", () => {
    const [idea, prototype, plan, ...later] = steps({ step: { id: "idea", to: "passed" } });
    expect(idea).toBe(`${m.gameStepIdea()} ${m.gameStateDone()}`);
    expect(prototype).toContain(m.gameStateHere());
    expect(plan).toContain(m.gameStateNext());
    expect(later).toHaveLength(5);
    for (const one of later) {
      expect(one).toContain(m.gameStateNotYet());
      expect(one).not.toContain(m.gameStateNext());
    }
  });

  it("says Done for a step the person finished somewhere else", () => {
    const [, prototype] = steps(
      { step: { id: "idea", to: "passed" } },
      { played: { step: "prototype", how: "elsewhere" } },
      { step: { id: "prototype", to: "passed" } },
    );
    expect(prototype).toContain(m.gameStateDone());
  });
});

it("shows one whole cartridge on each step, whatever the picture of the shells holds", () => {
  const picture = readFileSync(new URL("../character/cartridge/art/shells.webp", import.meta.url));
  expect(picture.toString("latin1", 12, 16)).toBe("VP8X");
  const shape = (picture.readUIntLE(24, 3) + 1) / (picture.readUIntLE(27, 3) + 1);
  const drawn = renderToStaticMarkup(
    <RoadMap game={{ journey: newJourney({ name: "Moth Post", way: "idea" }, NOW) } as GameView} />,
  );
  const shells = [
    ...drawn.matchAll(
      /aspect-ratio:([\d.]+);background-size:([\d.]+)% 100%;background-position:([\d.]+)% 0"/g,
    ),
  ].map((found) => found.slice(1).map(Number) as [number, number, number]);
  expect(shells).toHaveLength(8);
  for (const [aspect, size, position] of shells) {
    const count = size / 100;
    expect(aspect * count).toBeCloseTo(shape, 2);
    expect((position / 100) * (count - 1)).toBeCloseTo(
      Math.round((position / 100) * (count - 1)),
      6,
    );
  }
});
