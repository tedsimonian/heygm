import type { Scenario } from "../mockProvider";

/**
 * A move of repositories proposed by the GM (docs/fleet.md, "Moving a
 * repository to another project"): the person's message carrying
 * `PROJECT_MOVE_MARKER` gets one `app_change project-move` with no
 * `on_words`, so the app puts up its move card instead of moving.
 */
export const PROJECT_MOVE_MARKER = "combine the ledger projects";

export const projectMove =
  (move: { repoIds: string[]; project: string }): Scenario =>
  () =>
  ({ isGm, wantsStream, latestUserTail, hasToolResults }) => {
    if (!isGm || !wantsStream || hasToolResults) return undefined;
    if (!latestUserTail.includes(PROJECT_MOVE_MARKER)) return undefined;
    return {
      calls: [
        {
          name: "app_change",
          args: {
            action: "project-move",
            value: move,
            evidence: `the user asked to ${PROJECT_MOVE_MARKER}`,
          },
        },
      ],
    };
  };
