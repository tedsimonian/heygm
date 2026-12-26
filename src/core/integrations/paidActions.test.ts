import { writeFileSync } from "node:fs";
import { join } from "node:path";
import * as m from "@shared/i18n/messages.generated";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  closeOpened,
  opened,
  STAND_IN,
  serviceIn,
  task,
} from "../../../tests/helpers/mcpIntegrationHome";
import { SAMPLE_NOTES } from "../../../tests/helpers/mcpStandIn";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { integrationApprovalCard } from "../orchestrator/integrationApprovalCard";

vi.setConfig({ testTimeout: 10_000 });

// The stand-in's start is not about the utility-QoS clamp (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

afterEach(closeOpened);

/**
 * The notes stand-in under a line that names ElevenLabs' package, so its
 * tools count as that service's: none is on its free list, and `list_notes`
 * is marked read-only by the server, as ElevenLabs marks its paid tools.
 */
async function paidHome() {
  const root = scratchDir("paid-actions-");
  const book = join(root, "elevenlabs-mcp");
  writeFileSync(book, JSON.stringify({ notes: SAMPLE_NOTES }));
  const home = serviceIn(root);
  opened.push(home);
  const { id } = await home.service.add("mcp", {
    name: "Voices",
    runs: `'${process.execPath}' '${STAND_IN}' stdio modern '${book}'`,
  });
  const action = (name: string) =>
    home.service
      .view()
      .integrations.find((one) => one.id === id)
      ?.actions.find((one) => one.name === name);
  const revision = home.service.view().integrations.find((one) => one.id === id)?.runsRevision;
  const list = () =>
    home.service.call(task, "Voices", "list_notes", {}, "One line of speech, about 40 credits.");
  const asks = () =>
    (home.tasks.get("task-1")?.delivery?.writeAsks ?? []).flatMap((ask) =>
      ask.kind === "integration" ? [ask] : [],
    );
  return { ...home, id, revision, action, list, asks };
}

describe("a paid action", () => {
  it("counts as a change that costs, whatever the server's read-only mark says", async () => {
    const home = await paidHome();
    expect(home.action("list_notes")).toMatchObject({ effect: "changes", paid: true, rule: "ask" });
    expect(home.action("read_resource")?.paid).toBeUndefined();
    expect(JSON.stringify(home.service.show("Voices"))).toContain("say the likely cost");
  });

  it("asks on every call: no rule, group press or answer on its card changes that", async () => {
    const home = await paidHome();
    expect(() => home.service.setRule(home.id, "list_notes", true, home.revision)).toThrow(
      m.settingsIntegrationsPaidNote(),
    );
    expect(() => home.service.setGroupRule(home.id, "changes", true, home.revision)).toThrow(
      m.integrationsGroupNone({ name: "Voices" }),
    );
    expect(home.action("list_notes")?.rule).toBe("ask");

    expect((await home.list()).refused).toBe("refused");
    const first = home.asks()[0];
    if (!first) throw new Error("The call kept no ask.");
    expect(first).toMatchObject({ paid: true, always: "none" });
    expect(first.scope).toBeUndefined();
    const sent = await home.service.sendAsk("task-1", first.id, "once");
    expect(sent.ok).toBe(true);
    expect(sent.answer).toContain(SAMPLE_NOTES[0]);

    expect((await home.list()).refused).toBe("refused");
    const second = home.asks().find((ask) => ask.id !== first.id);
    if (!second) throw new Error("The second call kept no ask.");
    const refused = await home.service.sendAsk("task-1", second.id, "always");
    expect(refused.outcome.kind).toBe("refused");
    expect(home.action("list_notes")?.rule).toBe("ask");
  });

  it("takes no yes ahead of the call", async () => {
    const home = await paidHome();
    const answer = await home.service
      .forTask("task-1")
      .ahead?.([{ name: "Voices", action: "list_notes", input: {}, reason: "The whole job." }]);
    expect(JSON.stringify(answer)).toContain("each call asks on its own");
    expect(home.asks()).toEqual([]);
  });

  it("says it can cost money on its card, with Only this time as the one yes", async () => {
    const home = await paidHome();
    await home.list();
    const ask = home.asks()[0];
    if (!ask) throw new Error("The call kept no ask.");
    const card = integrationApprovalCard(ask, { id: "task-1", title: "Record the intro" });
    expect(card.body).toContain("data-inf-ask-paid");
    expect(card.actions?.map((action) => action.id)).toEqual(["deny", "once"]);
  });
});
