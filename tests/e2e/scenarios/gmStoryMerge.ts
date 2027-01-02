import { type Scenario, settleNeedle } from "../mockProvider";
import { findStudioTaskId, sinceLastUser } from "../providerRequest";
import { MOCK_GITHUB_STORY, preparedRevision, prepareMockStory } from "./changeStory";

/**
 * Under the person's "include gm-merge" answer (q8:
 * the GM may offer the merge on any change card): a helper
 * publishes its pull request with its saved story and puts its completion
 * card up. The person asks under that card (`GM_MERGE_ASK`): putting
 * a decision aside keeps it open, so the helper withdraws its
 * card and hands the person's words to the GM, as a thread reply's
 * steer tells it to, and the GM puts up a merge card of its own.
 */
export const STORY_MERGE_MARKER = "publish the meter story for the GM";
export const GM_MERGE_ASK = "put your merge card up for ";
/** The story, pull request and completion card's one title. */
export const STORY_MERGE_TITLE = "fix: read the meter on the first paint";
export const STORY_MERGE_STORY = {
  ...MOCK_GITHUB_STORY,
  whatChanged: ["The meter reads on the first paint."],
};
export const GM_MERGE_CARD = "Merge the meter fix";

/** The card a thread reply's steer names (`Card "title" (id).`). */
function repliedCard(steer: string): string {
  return steer.match(/\((card-[\w-]+)\)/)?.[1] ?? "missing";
}

/** One git reading: main's version, then the committed one. */
const READ_VERSIONS = "git rev-parse main HEAD";

export const gmStoryMerge: Scenario =
  () =>
  ({ body, isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!wantsStream) return undefined;
    if (isGm) {
      if (!latestUserTail.includes(GM_MERGE_ASK)) return undefined;
      if (hasToolResults) return { text: "My merge card for the meter fix is up." };
      const needle = settleNeedle(latestUserTail, GM_MERGE_ASK);
      const taskId =
        findStudioTaskId(latestUserTail, needle) ?? findStudioTaskId(body, needle) ?? "missing";
      return {
        calls: [
          {
            name: "emit_card",
            args: {
              task_id: taskId,
              title: GM_MERGE_CARD,
              body: "<p>The meter fix has its story published and its checks passed.</p>",
              actions: [
                {
                  id: "merge",
                  label: "Merge",
                  default: true,
                  effect: { kind: "merge", after: "close" },
                },
                { id: "wait", label: "Wait" },
              ],
            },
          },
        ],
      };
    }
    // The person's ask under the completion card: the helper withdraws
    // it and reports the words verbatim for the GM to run.
    if (latestUserTail.includes(GM_MERGE_ASK)) {
      if (hasToolResults) return { text: "The merge is the GM's to offer." };
      const asked = `${GM_MERGE_ASK}${settleNeedle(latestUserTail, GM_MERGE_ASK)}`;
      return {
        calls: [
          { name: "close_card", args: { card_id: repliedCard(latestUserTail) } },
          {
            name: "report",
            args: {
              text: "The user asked under my completion card for the GM's merge card, so I withdrew mine.",
              needs_gm: `The user's words, verbatim: "${asked}"`,
            },
          },
        ],
      };
    }
    if (!latestUserTail.includes(STORY_MERGE_MARKER)) return undefined;
    const { results } = sinceLastUser(body);
    const said = results.join("\n");
    switch (results.length) {
      case 0:
        return {
          calls: [
            {
              name: "bash",
              args: {
                command: `printf 'first paint\\n' > meter.txt && git add meter.txt && git commit -m "${STORY_MERGE_TITLE}" && ${READ_VERSIONS}`,
              },
            },
          ],
        };
      case 1:
        return { calls: [prepareMockStory(STORY_MERGE_TITLE, results[0], STORY_MERGE_STORY)] };
      case 2:
        return {
          calls: [
            {
              name: "open_change",
              args: { title: STORY_MERGE_TITLE, presentation: preparedRevision(said) },
            },
          ],
        };
      case 3:
        return { calls: [{ name: "check_change", args: {} }] };
      case 4:
        return {
          calls: [
            {
              name: "emit_card",
              args: {
                title: STORY_MERGE_TITLE,
                presentation: preparedRevision(said),
                actions: [
                  { id: "merge", default: true, effect: { kind: "merge", after: "close" } },
                ],
              },
            },
            { name: "report", args: { text: "The meter fix is published and ready to merge." } },
          ],
        };
      default:
        return { text: "The meter fix is ready for the user." };
    }
  };
