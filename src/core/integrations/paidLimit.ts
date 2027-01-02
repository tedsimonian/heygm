import {
  type PaidJobLimit,
  type PaidJobPart,
  paidJobAsks,
  paidJobEstimate,
} from "@shared/paidJobs";
import type { IntegrationActionSpec } from "./binding";
import type { IntegrationSettingsStore } from "./store";

/**
 * The person's limit for paid jobs, held to a connection's paid actions
 * (docs/integrations.md, "Paid actions"). `paidJobAsks` decides
 * (`src/shared/paidJobs.ts`); this gives it the call's listed price and what
 * the task already spent since the person's last yes, and is that sum's one
 * writer. A `generate_image` picture paid from a balance is held to the same
 * sum (docs/image-generation.md). Only a helper's call may go under the limit: the GM and a
 * panel have no task whose end would bound the sum, so each of their paid
 * calls asks.
 */
export class PaidLimit {
  constructor(
    private readonly store: Pick<IntegrationSettingsStore, "paidSpend" | "writePaidSpend">,
    private readonly limit: (() => PaidJobLimit) | undefined,
  ) {}

  /** The call's listed price in dollars when it may go without asking; undefined when it asks. */
  under(taskId: string, spec: IntegrationActionSpec, input: unknown): number | undefined {
    return this.fits(taskId, spec.paidJob?.(input));
  }

  private fits(taskId: string, job: PaidJobPart | undefined): number | undefined {
    if (!job || !this.limit) return undefined;
    const usd = paidJobEstimate([job]);
    // A sum that cannot be read could be any amount, so the call asks.
    const spent = this.store.paidSpend();
    const unaskedUsd = spent ? (spent[taskId] ?? 0) : Number.NaN;
    const { ask } = paidJobAsks(this.limit(), { kinds: [job.kind], usd, unaskedUsd });
    return ask || usd === null ? undefined : usd;
  }

  /**
   * Counts a call that goes under the limit, before it runs, whatever it then
   * answers. It reads the limit again, so of two calls checked at once only
   * those that fit together go; undefined when this one must ask after all.
   */
  spend(taskId: string, spec: IntegrationActionSpec, input: unknown): number | undefined {
    return this.spendJob(taskId, spec.paidJob?.(input));
  }

  /** The same for a job that is no connection's call. */
  spendJob(taskId: string, job: PaidJobPart | undefined): number | undefined {
    const usd = this.fits(taskId, job);
    const spent = this.store.paidSpend();
    if (usd === undefined || !spent) return undefined;
    this.store.writePaidSpend({ ...spent, [taskId]: (spent[taskId] ?? 0) + usd });
    return usd;
  }

  /** The person said yes to a paid call of this task, so its sum starts again. */
  answered(taskId: string): void {
    const spent = this.store.paidSpend();
    if (spent && !(taskId in spent)) return;
    const { [taskId]: _, ...rest } = spent ?? {};
    this.store.writePaidSpend(rest);
  }
}

/** What the studio reads after a call that went under the limit, so the person still hears the cost. */
export function underLimitWords(usd: number): string {
  // i18n-exempt: words served to the studio, which stay English
  return `This paid call went without a card, since its listed price, about $${Math.max(usd, 0.01).toFixed(2)}, fits the user's limit for paid jobs. Say so, with the price, in your report.`;
}
