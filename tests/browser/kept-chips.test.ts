import { expect, test } from "vitest";
import { chipBoxes, chipsIn, keepChips, NO_CHIPS } from "../../src/renderer/src/app/keptChips";

/**
 * A message's pastes, files and pictures outlive the window in its own
 * database (docs/composer.md, "Kept across a close"), as large as a message
 * may carry them, which is more than the window's storage takes.
 */

test("chips come back whole at a message's own size, by box, and go once the box is empty", async () => {
  const picture = "p".repeat(20 * 1024 * 1024);
  const chips = {
    pastes: [{ id: "a", text: "What the players said" }],
    files: [{ id: "b", name: "map.zip", bytes: 3, data: "bWFw" }],
    images: [{ id: "c", preview: "data:,", mimeType: "image/png" as const, data: picture }],
  };
  keepChips("main:own", chips);
  keepChips("reply:harbour", { ...NO_CHIPS, pastes: chips.pastes });
  expect(await chipsIn("main:own")).toEqual(chips);
  expect((await chipBoxes()).sort()).toEqual(["main:own", "reply:harbour"]);

  keepChips("main:own", NO_CHIPS);
  expect(await chipsIn("main:own")).toEqual(NO_CHIPS);
  expect(await chipBoxes()).toEqual(["reply:harbour"]);
});
