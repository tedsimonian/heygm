import { z } from "zod";

/**
 * When a paid job stops and asks first (docs/game-assets.md, "Paid jobs"):
 * the one rule every door to a paid art, sound or voice service reads, so a
 * picture bought through a connection and one priced by the assets command
 * are held to the same limit. It covers services that charge for each job;
 * a task's own model spend has its own limit (`./costLimit.ts`).
 */

/** The assets command (docs/axi-commands/game-assets.md). */
export const ASSETS_COMMAND = "heygm-assets-axi";

/** What a job makes. */
export const PAID_JOB_KINDS = [
  "image",
  "sprite",
  "model",
  "rig",
  "animation",
  "sound",
  "music",
  "voice",
  "other",
] as const;
export type PaidJobKind = (typeof PAID_JOB_KINDS)[number];

/** A starting guess the person can change: a small batch of pictures passes, a long one asks. */
export const PAID_JOB_LIMIT_DEFAULT_USD = 1;
export const PAID_JOB_LIMIT_MAX_USD = 10_000;

export const paidJobLimitSchema = z.strictObject({
  /** Jobs estimated above this ask first; null never asks because of a known price. */
  usd: z.number().positive().max(PAID_JOB_LIMIT_MAX_USD).nullable(),
  /** Every new 3D model asks, whatever it costs. */
  everyModel: z.boolean(),
});
export type PaidJobLimit = z.infer<typeof paidJobLimitSchema>;

export const DEFAULT_PAID_JOB_LIMIT: PaidJobLimit = {
  usd: PAID_JOB_LIMIT_DEFAULT_USD,
  everyModel: true,
};

export type PaidJob = {
  /** Every kind of thing the job makes. */
  kinds: readonly PaidJobKind[];
  /** The job's estimated dollars, or null when no price is known. */
  usd: number | null;
  /**
   * What this task already spent on paid jobs since the person last said
   * yes. Without it a large batch cut into small ones would never ask.
   */
  unaskedUsd: number;
};

export type PaidJobAnswer =
  | { ask: false }
  | { ask: true; because: "unknown-price" | "new-model" | "over-limit" };

/** Whole hundredths of a cent, so sums such as 0.1 + 0.2 compare as written. */
const dollars = (usd: number) => Math.round(usd * 10_000) / 10_000;
const usable = (usd: number) => Number.isFinite(usd) && usd >= 0;

/** Whether the person is asked before this job. A price nobody knows always asks. */
export function paidJobAsks(limit: PaidJobLimit, job: PaidJob): PaidJobAnswer {
  if (job.usd === null || !usable(job.usd) || !usable(job.unaskedUsd))
    return { ask: true, because: "unknown-price" };
  if (limit.everyModel && job.kinds.includes("model")) return { ask: true, because: "new-model" };
  if (limit.usd !== null && dollars(job.usd + job.unaskedUsd) > limit.usd)
    return { ask: true, because: "over-limit" };
  return { ask: false };
}

/**
 * Listed prices for one of each thing, in dollars, as each service published
 * them on `PAID_JOB_PRICES_CHECKED`. The higher end of a range, so an estimate
 * errs toward asking. A service or kind not here has no known price, which asks.
 * OpenRouter's is `generate_image`'s own model and quality (docs/image-generation.md).
 */
export const PAID_JOB_PRICES_CHECKED = "2026-12-26";
export const PAID_JOB_PRICES: Readonly<
  Record<string, Partial<Record<PaidJobKind, { usd: number; per: PaidJobUnit }>>>
> = {
  "nano-banana": { image: { usd: 0.034, per: "each" } },
  openrouter: {
    image: { usd: 0.05, per: "each" },
    sprite: { usd: 0.05, per: "each" },
  },
  pixellab: {
    image: { usd: 0.017, per: "each" },
    sprite: { usd: 0.017, per: "each" },
  },
  // PixelLab's Pro tools cost about ten times its basic ones.
  "pixellab-pro": {
    image: { usd: 0.15, per: "each" },
    sprite: { usd: 0.15, per: "each" },
  },
  tripo: {
    model: { usd: 0.3, per: "each" },
    rig: { usd: 0.25, per: "each" },
    animation: { usd: 0.1, per: "each" },
  },
  elevenlabs: {
    sound: { usd: 0.12, per: "minute" },
    music: { usd: 0.15, per: "minute" },
    voice: { usd: 0.08, per: "1000-characters" },
  },
};
export type PaidJobUnit = "each" | "minute" | "1000-characters";

export type PaidJobPart = { service: string; kind: PaidJobKind; amount: number };

/** The parts' estimated dollars together, or null when any part has no known price. */
export function paidJobEstimate(parts: readonly PaidJobPart[]): number | null {
  let total = 0;
  for (const part of parts) {
    const prices = Object.hasOwn(PAID_JOB_PRICES, part.service)
      ? PAID_JOB_PRICES[part.service]
      : undefined;
    const price = prices?.[part.kind];
    if (!price || !Number.isFinite(part.amount) || part.amount <= 0) return null;
    total += price.usd * part.amount;
  }
  return dollars(total);
}
