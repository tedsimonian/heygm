/**
 * Models a provider said one account may not use (`AccountRecord.refusedModels`),
 * by model id: OpenAI answers a model the ChatGPT plan leaves out with "not
 * supported when using Codex with a ChatGPT account" (`codexRefusedModel`).
 * The account stops offering that model, so nothing picks it again, and it
 * serves its other models.
 *
 * It ends when the account's own list, which had left the model out since,
 * names it again (a changed plan), or when the store names another login. A
 * list that always named the model proves nothing: Codex lists some it refuses.
 */
export type RefusedModel = {
  since: number;
  /** The account's own list left it out after the refusal. */
  leftOut?: true;
};

type Row = { refusedModels?: Record<string, RefusedModel> };

/** Where the book reads and saves the account rows (the vault, their one writer). */
export type RefusedModelRows = {
  row(accountId: string): Row | undefined;
  save(): void;
  /** What the account serves changed (`AccountVault.onCutOffChange`). */
  changed(accountId: string): void;
  now(): number;
};

/** The vault's refused models, over its rows. */
export class RefusedModelBook {
  constructor(private readonly rows: RefusedModelRows) {}

  /** The provider refused `model` on this account. */
  note(accountId: string, model: string): void {
    const row = this.rows.row(accountId);
    if (!row || row.refusedModels?.[model]) return;
    row.refusedModels = { ...row.refusedModels, [model]: { since: this.rows.now() } };
    this.rows.save();
    this.rows.changed(accountId);
  }

  has(accountId: string, model: string): boolean {
    return this.rows.row(accountId)?.refusedModels?.[model] !== undefined;
  }

  /** The ids the account may not use. */
  of(accountId: string): string[] {
    return Object.keys(this.rows.row(accountId)?.refusedModels ?? {});
  }

  /** The account's own list was read, whatever the safety rail then makes of it. */
  noteList(accountId: string, listed: readonly string[]): void {
    const row = this.rows.row(accountId);
    if (!row?.refusedModels) return;
    const names = new Set(listed);
    const kept: Record<string, RefusedModel> = {};
    let changed = false;
    let ended = false;
    for (const [model, refused] of Object.entries(row.refusedModels)) {
      if (names.has(model) && refused.leftOut) {
        ended = true;
        continue;
      }
      const leftOut = refused.leftOut || !names.has(model);
      changed ||= leftOut && !refused.leftOut;
      kept[model] = { since: refused.since, ...(leftOut ? { leftOut: true as const } : {}) };
    }
    if (!changed && !ended) return;
    if (Object.keys(kept).length > 0) row.refusedModels = kept;
    else delete row.refusedModels;
    this.rows.save();
  }

  /** Forget every refusal of the account: its store names another login. */
  end(accountId: string): void {
    const row = this.rows.row(accountId);
    if (!row?.refusedModels) return;
    delete row.refusedModels;
    this.rows.save();
    this.rows.changed(accountId);
  }
}
