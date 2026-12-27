import { z } from "zod";

/**
 * A game's map (docs/game-map.md): one file in the game's own folder that
 * says how to open the game, how HeyGM checks it, and what a player can do.
 * Any engine fits, because every step is a plain command.
 */
export const GAME_MAP_FILE = ".heygm/game-map.json";

/** The kinds of check, cheapest first, which is the order HeyGM runs them in. */
export const GAME_CHECK_KINDS = ["build", "rules", "play", "look"] as const;
export type GameCheckKind = (typeof GAME_CHECK_KINDS)[number];

export const GAME_CHECK_SECONDS = { usual: 120, most: 900 } as const;

const id = z
  .string()
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "use lower-case words joined by hyphens")
  .max(64);
const command = z.string().trim().min(1).max(2_000);
const words = z.string().trim().min(1).max(200);
const planFile = z
  .string()
  .max(300)
  // i18n-exempt: served to the crewmate as a tool answer
  .regex(/^[\w-][\w .-]*(?:\/[\w-][\w .-]*)*\.json$/, "name a .json file inside the game's folder");

const checkShape = z.strictObject({
  id,
  kind: z.enum(GAME_CHECK_KINDS),
  /** What it proves, in words the player's side of the game would use. */
  what: words,
  /** The command, run from the game's folder. Exit code 0 passes. */
  run: command.optional(),
  /** Instead of a command: a play plan HeyGM's own playtester plays (docs/playtest.md). */
  plan: planFile.optional(),
  /**
   * The same check on a game broken on purpose. It must fail, or the check
   * cannot tell a good game from a broken one.
   */
  mustFail: command.optional(),
  seconds: z.number().int().min(1).max(GAME_CHECK_SECONDS.most).optional(),
  /** The computers it can run on; absent, all of them. */
  os: z
    .array(z.enum(["windows", "linux", "macos"]))
    .min(1)
    .optional(),
});
export const gameMapCheckSchema = checkShape.superRefine((check, context) => {
  const say = (path: string, message: string) =>
    context.addIssue({ code: "custom", path: [path], message });
  if ((check.run === undefined) === (check.plan === undefined))
    // i18n-exempt: served to the crewmate as a tool answer
    say("run", "give a check one of run or plan");
  if (check.plan === undefined) return;
  // i18n-exempt: served to the crewmate as a tool answer
  if (check.kind !== "play" && check.kind !== "look") say("kind", "a plan is a play or look check");
  // i18n-exempt: served to the crewmate as a tool answer
  for (const key of ["mustFail", "seconds"] as const)
    if (check[key] !== undefined) say(key, "a plan has no use for it");
});
export type GameMapCheck = z.infer<typeof gameMapCheckSchema>;

export const gameMapSchema = z
  .strictObject({
    version: z.literal(1),
    /** The command that opens the game for a person. */
    start: command.optional(),
    checks: z.array(gameMapCheckSchema).min(1).max(20),
    /** One entry for each thing a player can do, and the checks that cover it. */
    actions: z
      .array(z.strictObject({ id, does: words, checks: z.array(id).max(20) }))
      .max(100)
      .optional(),
  })
  .superRefine((map, context) => {
    const known = new Set<string>();
    map.checks.forEach((check, index) => {
      if (known.has(check.id))
        context.addIssue({
          code: "custom",
          path: ["checks", index, "id"],
          // i18n-exempt: served to the crewmate as a tool answer
          message: `the id ${check.id} is used twice`,
        });
      known.add(check.id);
    });
    map.actions?.forEach((action, index) => {
      for (const check of action.checks)
        if (!known.has(check))
          context.addIssue({
            code: "custom",
            path: ["actions", index, "checks"],
            // i18n-exempt: served to the crewmate as a tool answer
            message: `no check has the id ${check}`,
          });
    });
  });
export type GameMap = z.infer<typeof gameMapSchema>;

/** The map's checks in the order they run: cheapest kind first, then as written. */
export function orderedChecks(map: Pick<GameMap, "checks">): GameMapCheck[] {
  return GAME_CHECK_KINDS.flatMap((kind) => map.checks.filter((check) => check.kind === kind));
}
