import type { BasicOutcome, GameCheckResult } from "./gameCheck";
import type { JudgeOutcome } from "./gameJudgement";

/** Who sent a version back to its helper before the person saw it. */
export type SentBackBy = "check" | "judge";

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
  const by = (who: SentBackBy) => all.filter(({ sentBack }) => sentBack?.includes(who)).length;
  return {
    offered: all.length,
    passedFirst: all[0] ? !all[0].sentBack?.length : undefined,
    sentBack: { check: by("check"), judge: by("judge") },
  };
}
