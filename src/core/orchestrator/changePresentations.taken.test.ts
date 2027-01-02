import { copyFileSync, mkdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { arrange, TASK } from "../../../tests/helpers/changePresentationsHarness";
import { noteTakenPicture } from "../browser/takenPictures";
import { cardPictureRoot } from "../pi/cardImages";
import { stageChangePresentation } from "../pi/changePresentation";

/**
 * A before or after picture is a photograph of the running result
 * (docs/forge.md, "A picture the browser took"): a helper that never opened
 * the game drew both of its own, and the person read them as the game.
 */
async function story() {
  const at = await arrange();
  const evidenceDir = join(at.root, "evidence");
  mkdirSync(evidenceDir);
  const root = cardPictureRoot({
    taskId: TASK,
    cwd: at.worktree,
    picturesDir: at.media,
    evidenceDir,
  });
  if (!root) throw new Error("no picture root");
  const take = (name: string) =>
    noteTakenPicture(evidenceDir, readFileSync(join(at.worktree, name)));
  return { at, root, take };
}

describe("a story's pictures were taken of the running result", () => {
  it("refuses one the task's browser did not take, and says what passes", async () => {
    const { at, root, take } = await story();
    await take("dark.webp");
    const refusal = stageChangePresentation(at.draft, root);
    await expect(refusal).rejects.toThrow("this task's browser did not take light.webp,");
    await expect(refusal).rejects.toThrow("heygm-browser-axi screenshot");
    await expect(refusal).rejects.toThrow("takenWith");
  });

  it("takes the browser's own picture by its bytes, whatever its name", async () => {
    const { at, root, take } = await story();
    await take("dark.webp");
    await take("light.webp");
    copyFileSync(join(at.worktree, "light.webp"), join(at.worktree, "after.webp"));
    const [view] = at.draft.views;
    if (!view?.after[0]) throw new Error("no view");
    const after = [{ ...view.after[0], path: "after.webp" }];
    await expect(
      stageChangePresentation({ ...at.draft, views: [{ ...view, after }] }, root),
    ).resolves.toBeDefined();
  });

  it("takes another program's photograph once the helper says how it was taken", async () => {
    const { at, root, take } = await story();
    await take("dark.webp");
    const [view] = at.draft.views;
    if (!view?.after[0]) throw new Error("no view");
    const after = [{ ...view.after[0], takenWith: "Godot's own screenshot of the running game" }];
    await expect(
      stageChangePresentation({ ...at.draft, views: [{ ...view, after }] }, root),
    ).resolves.toBeDefined();
  });
});
