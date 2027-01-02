import type { Core } from "@core/index";
import { seedTask } from "@core/tasks/seedTask";

/** Studio on this computer whose drawing fits an iPhone 16's stage beside one round of the message area (549 pt) and not
 * beside two (509 pt), so the close that shows the older round gives the scroller its up-and-down axis, the move an earlier task
 * found drifts the GM right; an earlier task measured twelve studio drawing 433 pt, short of both. */
const STUDIO = 24;

/**
 * The scene-drift part's home. Each call raises the next of the
 * GM's cards with one Got it choice; the first call also seeds
 * twenty-four helpers on this computer and closes every other card unanswered. The
 * person's press on each card closes it and adds a round to the message
 * area, so from the second close on the message area grows as the card
 * leaves. Answers the card's title and its choice's id.
 */
export function phoneSceneDrift(core: Core) {
  let raised = 0;
  return async function next(): Promise<{
    title: string;
    action: string;
    studio: string[];
  }> {
    const studio = Array.from({ length: STUDIO }, (_, i) => `phone-drift-studio-${i + 1}`);
    if (raised === 0) {
      // Closed, never answered: an answer would be a round of its own, and the first close must add the only one.
      for (const card of await core.dispatch("gm:cards:list", []))
        await core.dispatch("gm:cards:close", [card.id]);
      for (const [i, id] of studio.entries())
        seedTask(core.services.tasks, {
          id,
          title: `Check harbour buoy ${i + 1}`,
          status: "idle",
          startPolicy: "on-request",
        });
    }
    raised += 1;
    const title = `Harbour buoy report ${raised}`;
    core.services.supervisor.addGmCard({
      id: `phone-drift-${raised}`,
      title,
      body: `<p>Buoy ${raised} reads its tide height again.</p>`,
      actions: [{ id: "seen", label: "Got it", default: true }],
    });
    core.services.supervisor.cards.closeOut({ kind: "gm" }, "turn-end");
    core.services.supervisor.cards.flushBroadcast();
    return { title, action: "seen", studio };
  };
}
