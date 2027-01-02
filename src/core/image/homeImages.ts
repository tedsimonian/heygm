import type { GmUsage } from "@shared/events";
import {
  IMAGE_GENERATION_ROWS,
  type ImageAccount,
  type ImageGenerationChoice,
  type ImageGenerationRow,
  type ImageGenerationView,
  imageAccountAble,
  imageAccountServes,
  imageGenerationView,
  imageRowAllowed,
} from "@shared/imageGeneration";
import { CODEX_PROVIDER_ID } from "@shared/providers";
import type { CatalogModelView, QuotaSnapshotView, Slot } from "@shared/quota";
import type { AccountNow } from "../computers/computers";
import type { PaidLimit } from "../integrations/paidLimit";
import { orderCandidates } from "../routing/candidates";
import type { PiModelRef } from "../routing/routingEngine";
import { LOCAL_MACHINE_ID, type SessionBinding, type SessionFactory } from "../session/session";
import type { ToolOutput } from "../session/tools";
import {
  type GenerateImageInput,
  generateImage,
  IMAGE_ROW_PROVIDERS,
  type ImageCaller,
  imageAccountsOf,
  OPENROUTER_PICTURE,
  PlanRefusals,
} from "./imageService";

/**
 * The home's image generation (docs/image-generation.md): the Image
 * generation switches are the home's, a helper here makes pictures on
 * this home's Codex, Grok and OpenRouter accounts, and a helper on a computer that
 * runs work makes them there, on that computer's accounts, asking the home
 * only the switches and the model (`gm:work:image-choice`).
 */

export type HomeImagesOptions = {
  choice(): ImageGenerationChoice;
  /**
   * A computer's accounts and allowance as they stand now, through the
   * computer port's `signIns` side (`SignInsNow`): this home's own for
   * `LOCAL_MACHINE_ID`, another computer's as it last said them, null while
   * it has said nothing.
   */
  signIns(machineId: string): {
    accounts: readonly Pick<AccountNow, "id" | "providerId" | "enabled" | "kind">[];
    allowance: QuotaSnapshotView | null;
  } | null;
  /** The device ids of the computers that run work. */
  workComputers(): readonly string[];
  sessions: Partial<Record<"pi", SessionFactory>>;
  bindAccount(accountId: string, providerId: string): Promise<SessionBinding>;
  availableModels(): Array<PiModelRef & { slot?: Slot }>;
  catalog(): CatalogModelView[];
  /** xAI's API, or a stand-in's. */
  grokUrl?: string;
  /** OpenRouter's API, or a stand-in's. */
  openRouterUrl?: string;
  /** The person's limit for paid jobs, which a picture paid from a balance counts toward; absent, none is made. */
  paidJobs?: Pick<PaidLimit, "spendJob">;
  recordUsage(input: {
    taskId: string;
    accountId?: string;
    model?: { provider: string; id: string };
    usage: GmUsage;
  }): void;
  now?: () => number;
};

export class HomeImages {
  /** This home's accounts a request met the provider's refusal for the plan on. */
  private readonly refusals = new PlanRefusals();

  constructor(private readonly options: HomeImagesOptions) {}

  private now(): number {
    return (this.options.now ?? Date.now)();
  }

  /** The Codex, Grok and OpenRouter accounts of one computer, read now: this home's own, or what that computer last said. */
  accountsOn(machineId: string): ImageAccount[] {
    const now = this.options.signIns(machineId);
    // Only this home's own pictures mark an account, so another computer's
    // accounts carry none here; that computer keeps its own (`PlanRefusals`).
    return this.refusals.apply(now ? imageAccountsOf(now.accounts, now.allowance, this.now()) : []);
  }

  /**
   * Whether a helper session opening now on a computer is served
   * `generate_image`: that computer has an account that is on, whose row's
   * switch is on and, for Codex, whose plan is not Free. `rows` names the
   * rows that computer can make pictures for: a computer that runs work
   * makes Grok pictures only once its hello lists `grok-pictures`, and
   * OpenRouter ones only once it lists `openrouter-pictures`. The
   * allowance is read at each call.
   */
  served(machineId: string, rows: readonly ImageGenerationRow[] = IMAGE_GENERATION_ROWS): boolean {
    const choice = this.options.choice();
    return this.accountsOn(machineId).some(
      (account) => rows.includes(account.row) && imageAccountServes(choice, account),
    );
  }

  /** The list as Settings draws it: each row while any computer has an account of it that can make pictures. */
  view(): ImageGenerationView {
    const choice = this.options.choice();
    const serves = (row: ImageGenerationRow) => (account: ImageAccount) =>
      account.row === row && imageAccountAble(account);
    return imageGenerationView(
      choice,
      (row) =>
        this.accountsOn(LOCAL_MACHINE_ID).some(serves(row)) ||
        this.options
          .workComputers()
          .some((deviceId) => this.accountsOn(deviceId).some(serves(row))),
    );
  }

  /** The cheapest Codex model work may use, as a question's walk orders them. */
  model(): { provider: string; id: string } | undefined {
    const model = orderCandidates({
      available: this.options
        .availableModels()
        .filter((model) => model.provider === CODEX_PROVIDER_ID),
      catalog: this.options.catalog(),
      buckets: ["low", "medium", "high"],
    }).models[0];
    return model && { provider: model.provider, id: model.id };
  }

  /** A picture for a helper here, on this home's own accounts. */
  generate(
    caller: ImageCaller,
    input: GenerateImageInput,
    signal?: AbortSignal,
  ): Promise<ToolOutput & { isError?: true }> {
    return generateImage(
      {
        choice: () => this.options.choice(),
        accounts: () => this.accountsOn(LOCAL_MACHINE_ID),
        bind: (account) => this.options.bindAccount(account.id, IMAGE_ROW_PROVIDERS[account.row]),
        open: this.options.sessions.pi?.open,
        model: () => this.model(),
        recordUsage: (spent) => this.options.recordUsage(spent),
        spendPaid: (taskId) => this.spendPaid(taskId),
        onPlanRefused: (account) => this.refusals.mark(account),
        ...(this.options.grokUrl ? { grokUrl: this.options.grokUrl } : {}),
        ...(this.options.openRouterUrl ? { openRouterUrl: this.options.openRouterUrl } : {}),
      },
      caller,
      input,
      signal,
    );
  }

  /**
   * What a computer that runs work is answered before each call
   * (`gm:work:image-choice`): every row's switch spelled out, since that
   * computer reads a row its home left out as off (`besideImages`).
   */
  answer(): { choice: ImageGenerationChoice; model?: { provider: string; id: string } } {
    const model = this.model();
    const choice = this.options.choice();
    return {
      choice: Object.fromEntries(
        IMAGE_GENERATION_ROWS.map((row) => [row, imageRowAllowed(choice, row)]),
      ) as ImageGenerationChoice,
      ...(model ? { model } : {}),
    };
  }

  /** Whether one more picture paid from a balance fits the person's limit for paid jobs, counting it when it does. */
  spendPaid(taskId: string): boolean {
    return this.options.paidJobs?.spendJob(taskId, OPENROUTER_PICTURE) !== undefined;
  }

  /** A picture a computer that runs work made, booked here on the account it ran on there. */
  book(input: {
    taskId: string;
    accountId: string;
    model: { provider: string; id: string };
    usage: GmUsage;
  }): void {
    this.options.recordUsage(input);
  }
}
