import { copyFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { arrange, TASK } from "../../../tests/helpers/changePresentationsHarness";
import { stageChangePresentation } from "../pi/changePresentation";

/**
 * A later revision's Before pictures (docs/forge.md, "Before pictures of a
 * later revision"): a helper that took them again after another job's change
 * came in was refused until it found the first ones.
 */
describe("a later revision's Before pictures", () => {
  it("are the first revision's, whatever the helper names", async () => {
    const at = await arrange();
    await at.prepare();
    const [first] = at.tasks.delivery.changePresentation(TASK)?.revisions ?? [];
    copyFileSync(
      resolve("tests/fixtures/pictures/action-reply-line-light.webp"),
      join(at.worktree, "again.webp"),
    );
    const views = at.draft.views.map((view) => ({
      ...view,
      before: view.before.map((media) => ({ ...media, path: "again.webp" })),
    }));
    const root = { taskId: TASK, worktree: at.worktree, dir: at.media };
    const revision = await at.service.prepare(
      TASK,
      await stageChangePresentation({ ...at.draft, after: ["Taken again."], views }, root),
      at.forge,
    );
    const next = at.tasks.delivery.changePresentation(TASK)?.revisions.at(-1);
    expect(next?.revision).toBe(revision);
    expect(next?.after).toEqual(["Taken again."]);
    expect(next?.views[0]?.before).toEqual(first?.views[0]?.before);
    // It keeps only the files it shows, and its card draws them.
    expect(next?.assets).toHaveLength(2);
    await at.publish(revision);
    await expect(at.service.completion(TASK, revision, at.draft.head)).resolves.toBeDefined();
  });

  it("are refused as another comparison at another count, with what passes", async () => {
    const at = await arrange();
    await at.prepare();
    const views = at.draft.views.map((view) => ({
      ...view,
      before: [...view.before, ...view.before],
      after: [...view.after, ...view.after],
    }));
    const root = { taskId: TASK, worktree: at.worktree, dir: at.media };
    await expect(
      at.service.prepare(
        TASK,
        await stageChangePresentation({ ...at.draft, views }, root),
        at.forge,
      ),
    ).rejects.toThrow("is kind changed with 1 Before picture(s)");
  });
});
