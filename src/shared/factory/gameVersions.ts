import type { BasicOutcome, GameCheckResult } from "./gameCheck";
import type { JudgeOutcome } from "./gameJudgement";

/** Who sent a version back to its helper: HeyGM's check, the judge, or the person who made the game. */
export type SentBackBy = "check" | "judge" | "person";

/**
 * One version of a game a helper offered, and how it fared
 * (docs/game-judge.md, "What is kept"). A task keeps its versions in the
 * order they were first offered, so what comes later can count them.
 */
export type GameVersion = {
  head: string;
  at: number;
  /** The weakest answer of HeyGM's own check, and whether that was the basic one. */
  check?: GameCheckResult;
  basic?: BasicOutcome;
  judge?: JudgeOutcome;
  /** The person's vision lines the judge found broken, with what shows it. */
  broke?: { line: string; shows?: string }[];
  /** What the person wrote about it on its merge card; the newest words are kept. */
  words?: string;
  /** Each at most once, in the order it happened; absent when it went straight on. */
  sentBack?: SentBackBy[];
};

/** Far past what one task offers; the newest are kept. */
const VERSIONS_KEPT = 50;

/** The versions with these facts laid over the one at `head`, added when it is new. */
export function withVersion(
  versions: readonly GameVersion[] | undefined,
  { sentBack, ...facts }: Omit<GameVersion, "sentBack"> & { sentBack?: SentBackBy },
): GameVersion[] {
  const all = versions ?? [];
  const was = all.find(({ head }) => head === facts.head);
  const back = [...new Set([...(was?.sentBack ?? []), ...(sentBack ? [sentBack] : [])])];
  const now: GameVersion = {
    ...was,
    ...facts,
    at: was?.at ?? facts.at,
    ...(back.length > 0 ? { sentBack: back } : {}),
  };
  return (was ? all.map((each) => (each === was ? now : each)) : [...all, now]).slice(
    -VERSIONS_KEPT,
  );
}

/**
 * The versions once the person wrote about the newest one on its merge card.
 * Whether that sent it back shows later: only then does another version follow.
 */
export function withPersonsWords(
  versions: readonly GameVersion[],
  words: string,
): GameVersion[] | undefined {
  const newest = versions.at(-1);
  if (!newest) return undefined;
  const { head, at } = newest;
  return withVersion(versions, { head, at, words, sentBack: "person" });
}

/** Who sent each version back. The person's words were a question when no other version followed. */
export function sentBackBy(versions: readonly GameVersion[], at: number): SentBackBy[] {
  const last = at === versions.length - 1;
  return (versions[at]?.sentBack ?? []).filter((who) => who !== "person" || !last);
}

/** Whether HeyGM's check sent the two newest versions back, one after the other. */
export function checkFailedTwice(versions: readonly GameVersion[] | undefined): boolean {
  const newest = (versions ?? []).slice(-2);
  return newest.length === 2 && newest.every(({ sentBack }) => sentBack?.includes("check"));
}

export type GameVersionCount = {
  /** Versions a helper offered. */
  offered: number;
  /** The first one went straight on; undefined while none was offered. */
  passedFirst: boolean | undefined;
  /** Versions sent back, by whom. */
  sentBack: Record<SentBackBy, number>;
};

/** What the quality numbers read from one task. */
export function countVersions(versions: readonly GameVersion[] | undefined): GameVersionCount {
  const all = versions ?? [];
  const back = all.map((_, at) => sentBackBy(all, at));
  const by = (who: SentBackBy) => back.filter((whos) => whos.includes(who)).length;
  return {
    offered: all.length,
    passedFirst: back[0] ? back[0].length === 0 : undefined,
    sentBack: { check: by("check"), judge: by("judge"), person: by("person") },
  };
}
