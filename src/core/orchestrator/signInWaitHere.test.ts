/**
 * An earlier task (a plan, part 1): one rule decides wait or fail when
 * only a cut-off holds a start, on every computer. A task for a computer
 * that runs work already waited for that computer's own sign-in;
 * on this Mac, a task routing found nothing for, when only a lost or
 * refused sign-in here would serve it, waits the same way and starts by
 * itself once it serves again. Each case drives a real StudioSupervisor
 * through the studio harness over a real Router that serves nothing here.
 */
import { englishOf, saidPart } from "@shared/i18n/said";
import { expect, it, vi } from "vitest";
import { realRouting } from "../../../tests/helpers/leftModelWorld";
import {
  fakeHelper,
  fakeStudioTimersEachTest,
  intentOf,
  setup,
  tick,
} from "../../../tests/helpers/studioHarness";
import type { AccountAttachment, SignInHold } from "./studioSupervisorOptions";

fakeStudioTimersEachTest();

function accountsHolding(hold: () => SignInHold | undefined): AccountAttachment {
  return {
    selectForSpawn: vi.fn(async () => undefined),
    reselectForResume: vi.fn(async () => ({ changed: false })),
    labelOf: () => undefined,
    signInHold: (deviceId) => (deviceId == null ? hold() : undefined),
  };
}

it("waits for this computer's own sign-in when only a lost sign-in keeps every account from serving", async () => {
  // Every account here is withheld, so nothing is offered to route among.
  const routing = realRouting([]);
  const accounts = accountsHolding(() => ({
    account: "acct-claude",
    providerId: "anthropic-claude",
    class: "signed_out",
  }));
  const h = setup(fakeHelper(), { realRouter: routing.make, accounts });
  const { taskId } = await h.supervisor.intake.commission({
    title: "Read the project",
    intent: intentOf("read the project and report"),
  });
  await tick();

  const record = h.tasks.get(taskId);
  const words = englishOf(saidPart("placeSignInWait", { provider: "Claude" }));
  expect(record?.status).toBe("open");
  expect(record?.startPolicy).toBe("when-ready");
  expect(record?.shape?.placement_wait?.words).toBe(words);
  expect(h.sessionSpecs).toHaveLength(0);
});

it("does not wait for a sign-in when nothing holds one, as before", async () => {
  const routing = realRouting([]);
  const h = setup(fakeHelper(), {
    realRouter: routing.make,
    accounts: accountsHolding(() => undefined),
  });
  const { taskId } = await h.supervisor.intake.commission({
    title: "Read the project",
    intent: intentOf("read the project and report"),
  });
  await tick();

  const words = englishOf(saidPart("placeSignInWait", { provider: "Claude" }));
  expect(h.tasks.get(taskId)?.shape?.placement_wait?.words).not.toBe(words);
});
