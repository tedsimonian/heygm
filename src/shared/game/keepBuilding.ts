import { z } from "zod";
import { type Said, said } from "../i18n/said";

/** The question on a plan's card that asks how to build its parts, and its two answers. */
export const BUILD_PACE_NAME = "build-pace";
export const BUILD_PACES = { withMe: "with-me", keepBuilding: "keep-building" } as const;

/** Why a game that builds on by itself waits for the person (docs/game-path.md, "Keep building"). */
export const KEEP_BUILDING_STOPS = [
  "cost",
  "check",
  "judge",
  "unchecked",
  "question",
  "built",
] as const;

export const keepBuildingViewSchema = z.object({
  /** The person let this game's plan parts follow each other. */
  on: z.boolean(),
  /** Why it waits now, with the part or the question it is about; absent while it goes on. */
  stop: z
    .object({ why: z.enum(KEEP_BUILDING_STOPS), about: z.string(), taskId: z.string().optional() })
    .optional(),
});
export type KeepBuildingView = z.infer<typeof keepBuildingViewSchema>;
export type KeepBuildingStop = NonNullable<KeepBuildingView["stop"]>;

/** The one line that says why it waits, on the game's page and in the GM's chat. */
export function stopSaid({ why, about }: KeepBuildingStop): Said {
  switch (why) {
    case "check":
      return said("gameKeepStopCheck", { part: about });
    case "judge":
      return said("gameKeepStopJudge", { part: about });
    case "unchecked":
      return said("gameKeepStopUnchecked", { part: about });
    case "cost":
      return said("gameKeepStopCost", { part: about });
    case "question":
      return said("gameKeepStopQuestion", { title: about });
    case "built":
      return said("gameKeepStopBuilt");
  }
}
