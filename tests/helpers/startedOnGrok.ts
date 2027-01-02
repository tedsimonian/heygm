import type { AccountServeability } from "@core/orchestrator/idleAccountHolds";
import type {
  AccountAttachment,
  StudioSupervisorOptions,
} from "@core/orchestrator/studioSupervisorOptions";
import type { ModelSession, SessionSpec } from "@core/session/session";
import { offeringKey } from "@shared/modelSlots";
import { expect, vi } from "vitest";
import { grok, levelPoolRouter, mini, sol, sonnet } from "./levelPool";
import { type FakeHelper, fakeHelper, intentOf, setup } from "./studioHarness";

/** The newest routing row's model and reasons for the task. */
export function newestRouting(h: ReturnType<typeof setup>, taskId: string) {
  const row = h.db
    .prepare(
      "SELECT provider, model, served, reasons_json FROM decisions WHERE kind = 'routing' AND task_id = ? ORDER BY id DESC LIMIT 1",
    )
    .get(taskId) as { provider: string; model: string; served: string; reasons_json: string };
  return {
    model: `${row.provider}/${row.model}`,
    served: row.served,
    reasons: JSON.parse(row.reasons_json) as string[],
  };
}

/**
 * A Hard task started on Grok, the pool's roomiest Hard model, on the Grok
 * account `acct-grok`; every helper the host opens answers on the model
 * its spec asked for and is kept in `opened`.
 */
export async function startedOnGrok(
  extras: {
    serveability?: AccountServeability;
    runOutTarget?: (
      taskId: string,
      provider: string,
      from: string,
      model: string,
    ) => string | undefined;
    allowsTask?: (accountId: string, taskId: string) => boolean;
    /** The account surface itself, in place of the stand-in the two above shape. */
    accounts?: AccountAttachment;
  } & Pick<StudioSupervisorOptions, "costsMore" | "noteCutOff"> = {},
) {
  const left = new Map([
    [offeringKey(grok), 90],
    [offeringKey(sol), 60],
    [offeringKey(sonnet), 40],
    [offeringKey(mini), 90],
  ]);
  const opened: FakeHelper[] = [];
  const opens: SessionSpec[] = [];
  const open = vi.fn(async (spec: SessionSpec) => {
    opens.push(spec);
    const helper = fakeHelper({
      model: spec.model ?? grok,
      sessionId: `s-${opened.length + 1}`,
      resume: { backend: "pi", sessionFile: `/tmp/s-${opened.length + 1}.jsonl` },
    });
    opened.push(helper);
    return helper as ModelSession;
  });
  const h = setup(fakeHelper(), {
    realRouter: (db) => levelPoolRouter(db, left),
    open,
    accounts: extras.accounts ?? {
      selectForSpawn: (_taskId, provider) =>
        provider === grok.provider ? "acct-grok" : `acct-${provider}`,
      reselectForResume: (_taskId, accountId) => ({
        ...(accountId ? { accountId } : {}),
        changed: false,
      }),
      labelOf: (accountId) => accountId,
      ...(extras.runOutTarget ? { runOutTarget: extras.runOutTarget } : {}),
      ...(extras.allowsTask ? { allowsTask: extras.allowsTask } : {}),
    },
    ...(extras.serveability ? { serveability: extras.serveability } : {}),
    ...(extras.costsMore ? { costsMore: extras.costsMore } : {}),
    ...(extras.noteCutOff ? { noteCutOff: extras.noteCutOff } : {}),
  });
  const { taskId } = await h.supervisor.intake.commission({
    title: "Build the meter",
    intent: intentOf("build the meter"),
    shape: { intelligence: "high" },
  });
  await vi.waitFor(() => expect(opened[0]?.promptCalls).toHaveLength(1));
  expect(h.tasks.get(taskId)?.model).toBe(offeringKey(grok));
  return { ...h, taskId, left, opened, opens };
}
