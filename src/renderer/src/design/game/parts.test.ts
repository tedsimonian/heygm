import { expect, test } from "vitest";
import { pictureKey } from "./parts";

test("a list's own pictures are found by what its records hold", () => {
  const ammo = { id: "a", name: "Ammo", weight: 3 };
  expect(pictureKey([ammo, { ...ammo, icon: "art/ammo.png" }])).toBe("icon");
  expect(pictureKey([ammo])).toBe("");
  expect(pictureKey([{ ...ammo, icon: "art/ammo.png" }], "art")).toBe("art");
});
