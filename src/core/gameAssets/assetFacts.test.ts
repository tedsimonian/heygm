import { describe, expect, it } from "vitest";
import { glb, type Pixel, packedPng, rgbaPng, wav } from "../../../tests/helpers/gameAssetFiles";
import { fileReport } from "./assetFacts";

/** Intent: docs/game-assets.md, "The checks" - each file is measured, with no model looking at it. */

const RED: Pixel = [255, 0, 0, 255];
const CLEAR: Pixel = [0, 0, 0, 0];
const rules = { max_picture_px: 64, max_triangles: 100 };

describe("what an asset file is", () => {
  it("measures a sprite sheet's size, frames and transparency", () => {
    const sheet = rgbaPng(32, 16, (x) => (x % 2 ? RED : CLEAR));
    const report = fileReport(sheet, "png", { kind: "sprite", frame: { w: 16, h: 16 } }, rules);
    expect(report).toEqual({
      errors: [],
      warnings: [],
      facts: { size: "32x16", frames: 2, transparent: true },
    });
  });

  it("refuses a sheet its frames do not fit, a picture too large and one with nothing on it", () => {
    const sheet = rgbaPng(65, 16, () => CLEAR);
    const { errors } = fileReport(sheet, "png", { kind: "sprite", frame: { w: 16, h: 16 } }, rules);
    expect(errors).toHaveLength(3);
    expect(errors.join()).toContain("over the project's 64");
    expect(errors.join()).toContain("does not divide into 16x16");
    expect(errors.join()).toContain("fully transparent");
  });

  it("counts solid pixels outside the palette, and never the clear ones", () => {
    const palette = { ...rules, palette: ["#FF0000"] };
    const good = rgbaPng(4, 1, (x) => (x ? RED : [9, 9, 9, 0]));
    expect(fileReport(good, "png", { kind: "sprite" }, palette).errors).toEqual([]);
    const off = rgbaPng(4, 1, (x) => (x > 1 ? [1, 2, 3, 255] : CLEAR));
    expect(fileReport(off, "png", { kind: "sprite" }, palette).errors).toEqual([
      "has 2 pixels outside the project's palette, such as #010203",
    ]);
  });

  it("reads pixel art saved several pixels to a byte", () => {
    const palette = { ...rules, palette: ["#ff0000", "#0000ff"] };
    const report = fileReport(packedPng([0, 1, 2, 3]), "png", { kind: "sprite" }, palette);
    // Palette color 2 is green, the one color the project does not allow.
    expect(report.errors).toEqual(["has 1 pixels outside the project's palette, such as #00ff00"]);
    expect(report.facts.transparent).toBe(true);
  });

  it("refuses a file named for a format it is not", () => {
    for (const ending of ["png", "jpg", "glb", "fbx", "wav", "ogg", "mp3", "ttf"])
      expect(
        fileReport(Buffer.from("not a game file at all"), ending, { kind: "model" }, rules).errors,
        ending,
      ).toHaveLength(1);
  });

  it("counts a model's triangles and refuses one that needs files beside it", () => {
    expect(fileReport(glb(100), "glb", { kind: "model" }, rules)).toMatchObject({
      errors: [],
      facts: { triangles: 100 },
    });
    const heavy = fileReport(
      glb(101, { images: [{ uri: "skin.png" }] }),
      "glb",
      { kind: "model" },
      rules,
    );
    expect(heavy.errors[0]).toContain("101 triangles");
    expect(heavy.errors[1]).toContain("skin.png");
    expect(fileReport(glb(5).subarray(0, 40), "glb", { kind: "model" }, rules).errors).toEqual([
      "is not a whole GLB 2.0 file",
    ]);
  });

  it("hears silence, clipping and a loop that will click", () => {
    const report = (samples: number[], loop = false) =>
      fileReport(wav(samples), "wav", { kind: "music", loop }, rules);
    expect(report(Array(800).fill(0)).errors).toEqual(["is silent"]);
    expect(report(Array(800).fill(32767)).warnings[0]).toContain("is clipped");
    const rising = Array.from({ length: 800 }, (_, i) => i * 20);
    expect(report(rising, true).warnings[0]).toContain("will click");
    expect(report(rising).warnings).toEqual([]);
    expect(report(rising).facts.seconds).toBe(0.1);
  });
});
