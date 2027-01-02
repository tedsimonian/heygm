import { z } from "zod";
import { countVersions, type GameVersion, sentBackBy } from "../factory/gameVersions";

/**
 * How one round of building went (docs/game-path.md, "How a round went"):
 * plain counts of what HeyGM already kept while it was built.
 */
export const roundNumbersSchema = z.object({
  round: z.number().int().positive(),
  /** When it ended. */
  end: z.number(),
  /** Finished work that went into the game. */
  parts: z.number().int().positive(),
  /** Parts whose first version nobody sent back. */
  passedFirst: z.number().int().nonnegative(),
  /** Versions sent back, by whom. */
  sentBack: z.object({
    check: z.number().int().nonnegative(),
    judge: z.number().int().nonnegative(),
    person: z.number().int().nonnegative(),
  }),
  /** What the parts cost together; null when some of it has no price. */
  usd: z.number().nonnegative().nullable(),
});
export type RoundNumbers = z.infer<typeof roundNumbersSchema>;

/** The one reason to send work back that a check could catch by itself next time. */
export const roundFixSchema = z.object({
  /** Whose words they are: a line of the vision the judge found broken, or what the person wrote. */
  by: z.enum(["judge", "person"]),
  words: z.string(),
  /** What showed the judge that the line was broken. */
  shows: z.string().optional(),
  /** The parts it was about. */
  parts: z.number().int().positive(),
});
export type RoundFix = z.infer<typeof roundFixSchema>;

export const roundCardSchema = roundNumbersSchema.extend({
  /** What a finished part cost in the round before. */
  usdBefore: z.number().nonnegative().optional(),
  fix: roundFixSchema.optional(),
});
export type RoundCard = z.infer<typeof roundCardSchema>;

/** Every round of one game, newest first, as Usage lists them. */
export const gameRoundsSchema = z.object({
  repoId: z.string(),
  name: z.string(),
  rounds: z.array(roundNumbersSchema),
});
export type GameRounds = z.infer<typeof gameRoundsSchema>;

/** What a finished part cost, on average. */
export const usdPerPart = ({ usd, parts }: Pick<RoundNumbers, "usd" | "parts">): number | null =>
  usd === null ? null : usd / parts;

/** One finished part: its versions, and what it cost with nothing left unpriced, or null. */
export type RoundPart = { versions: readonly GameVersion[]; usd: number | null };

/** The counts of a round's parts, of which there is at least one. */
export function roundNumbers(
  round: number,
  end: number,
  parts: readonly RoundPart[],
): RoundNumbers {
  const counts = parts.map(({ versions }) => countVersions(versions));
  const back = (who: "check" | "judge" | "person") =>
    counts.reduce((sum, { sentBack }) => sum + sentBack[who], 0);
  return {
    round,
    end,
    parts: parts.length,
    passedFirst: counts.filter(({ passedFirst }) => passedFirst).length,
    sentBack: { check: back("check"), judge: back("judge"), person: back("person") },
    usd: parts.reduce<number | null>(
      (sum, { usd }) => (sum === null || usd === null ? null : sum + usd),
      0,
    ),
  };
}

/**
 * The reason that came back in the most parts. A line of the vision wins over
 * the person's words about one version, and what a check was already asked
 * for is left out. What HeyGM's own check caught needs no other.
 */
export function roundFix(
  parts: readonly RoundPart[],
  asked: readonly string[] = [],
): RoundFix | undefined {
  const found = new Map<string, RoundFix>();
  for (const by of ["judge", "person"] as const)
    for (const { versions } of parts) {
      const here = new Map<string, string | undefined>();
      for (const [at, { broke = [], words }] of versions.entries())
        if (by === "judge")
          for (const { line, shows } of broke) here.set(line, shows ?? here.get(line));
        else if (words && sentBackBy(versions, at).includes("person")) here.set(words, undefined);
      for (const [words, shows] of here) {
        if (asked.includes(words)) continue;
        const was = found.get(words);
        found.set(words, {
          by: was?.by ?? by,
          words,
          ...(shows || was?.shows ? { shows: shows ?? was?.shows } : {}),
          parts: (was?.parts ?? 0) + 1,
        });
      }
    }
  return [...found.values()].sort((a, b) => b.parts - a.parts)[0];
}
