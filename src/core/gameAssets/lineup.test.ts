import { mkdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, it } from "vitest";
import { type Pixel, rgbaPng } from "../../../tests/helpers/gameAssetFiles";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { readPicture } from "../pictureFormat";
import { drawLineup, likeness, shapeOf } from "./lineup";
import { addAsset, initAssets } from "./work";

/**
 * Intent: docs/game-assets.md, "The lineup" - the lesson of issue #4, where
 * a set of monsters differed only in color and was refused twice: two such
 * sprites are named as alike, and two of different shapes are not.
 */

const CLEAR: Pixel = [0, 0, 0, 0];
const RED: Pixel = [200, 0, 0, 255];
const BLUE: Pixel = [0, 0, 200, 255];
const tall = (x: number, y: number) => x >= 12 && x < 20 && y >= 2;
const wide = (x: number, y: number) => y >= 22 && x >= 1 && x < 31;
/** A flag on a pole: not the same shape as its mirror image. */
const flag = (x: number, y: number) => x < 4 || (y < 12 && x < 20);
const draw = (inside: (x: number, y: number) => boolean, color: Pixel, size = 32) =>
  rgbaPng(size, size, (x, y) => (inside((x * 32) / size, (y * 32) / size) ? color : CLEAR));

it("sees through color, size and mirroring, and tells shapes apart", () => {
  const red = shapeOf("a", draw(flag, RED));
  expect(likeness(red, shapeOf("b", draw(flag, BLUE)))).toBe(1);
  expect(likeness(red, shapeOf("c", draw(flag, BLUE, 64)))).toBeGreaterThan(0.95);
  expect(
    likeness(
      red,
      shapeOf(
        "d",
        draw((x, y) => flag(31 - x, y), BLUE),
      ),
    ),
  ).toBeGreaterThan(0.88);
  expect(likeness(shapeOf("e", draw(tall, RED)), shapeOf("f", draw(wide, RED)))).toBeLessThan(0.5);
});

it("draws the set where a card can show it, reading a sheet's first frame", async () => {
  const game = realpathSync(scratchDir("heygm-lineup-"));
  await initAssets(game);
  mkdirSync(join(game, "in"));
  const add = async (id: string, png: Buffer, frame?: { w: number; h: number }) => {
    writeFileSync(join(game, "in", `${id}.png`), png);
    await addAsset(game, {
      from: `in/${id}.png`,
      cwd: game,
      roots: [game],
      replace: false,
      record: {
        ...{ id, kind: "sprite", status: "draft", origin: "own-work", license: "own-work" },
        ...(frame ? { frame } : {}),
      },
    });
  };
  await add("spr_orc", draw(tall, RED));
  await add("spr_goblin", draw(tall, BLUE));
  // The second frame is wide: read whole, the sheet would match nothing.
  const sheet = rgbaPng(64, 32, (x, y) => ((x < 32 ? tall(x, y) : wide(x - 32, y)) ? RED : CLEAR));
  await add("spr_troll", sheet, { w: 32, h: 32 });
  await add("spr_slime", draw(wide, RED));
  const done = await drawLineup(
    game,
    ["spr_orc", "spr_goblin", "spr_troll", "spr_slime"],
    join(game, "evidence"),
  );
  expect(done.rows).toEqual([["spr_orc", "spr_goblin", "spr_troll", "spr_slime"]]);
  expect(done.alike.map(({ one, other }) => [one, other])).toEqual([
    ["spr_orc", "spr_goblin"],
    ["spr_orc", "spr_troll"],
    ["spr_goblin", "spr_troll"],
  ]);
  // Three shapes 8 wide and one 30 wide, each with a gap of 16, and one row 30 high.
  expect(readPicture(readFileSync(done.picture))?.size).toEqual({ width: 134, height: 62 });
  await expect(drawLineup(game, ["spr_orc", "spr_none"], game)).rejects.toThrow("no asset");
});
