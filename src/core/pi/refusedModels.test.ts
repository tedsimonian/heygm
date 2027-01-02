import { describe, expect, it } from "vitest";
import { type RefusedModel, RefusedModelBook } from "./refusedModels";

function book(refusedModels?: Record<string, RefusedModel>) {
  const row: { refusedModels?: Record<string, RefusedModel> } = refusedModels
    ? { refusedModels }
    : {};
  const changed: string[] = [];
  let saves = 0;
  const models = new RefusedModelBook({
    row: (id) => (id === "acct" ? row : undefined),
    save: () => {
      saves += 1;
    },
    changed: (id) => void changed.push(id),
    now: () => 1_000,
  });
  return { row, changed, models, saves: () => saves };
}

describe("RefusedModelBook", () => {
  it("keeps a refused model on its account, told once", () => {
    const { row, changed, models, saves } = book();
    models.note("acct", "gpt-6.1-sol");
    models.note("acct", "gpt-6.1-sol");
    models.note("gone", "gpt-6.1-sol");
    expect(row.refusedModels).toEqual({ "gpt-6.1-sol": { since: 1_000 } });
    expect(changed).toEqual(["acct"]);
    expect(saves()).toBe(1);
    expect(models.has("acct", "gpt-6.1-sol")).toBe(true);
    expect(models.has("acct", "gpt-6-luna")).toBe(false);
    expect(models.has("gone", "gpt-6.1-sol")).toBe(false);
  });

  it("ends when the account's own list names a model it had left out", () => {
    const { models } = book({ "gpt-6.1-sol": { since: 1 } });
    models.noteList("acct", ["gpt-6-luna"]);
    expect(models.has("acct", "gpt-6.1-sol")).toBe(true);
    models.noteList("acct", ["gpt-6-luna", "gpt-6.1-sol"]);
    expect(models.of("acct")).toEqual([]);
  });

  it("stands while a list names the model that the provider refuses all the same", () => {
    const { models, saves } = book({ "gpt-5.5": { since: 1 } });
    models.noteList("acct", ["gpt-5.5"]);
    models.noteList("acct", ["gpt-5.5"]);
    expect(models.has("acct", "gpt-5.5")).toBe(true);
    expect(saves()).toBe(0);
  });

  it("ends for another sign-in", () => {
    const { models, changed } = book({ "gpt-5.5": { since: 1 } });
    models.end("acct");
    models.end("acct");
    expect(models.of("acct")).toEqual([]);
    expect(changed).toEqual(["acct"]);
  });
});
