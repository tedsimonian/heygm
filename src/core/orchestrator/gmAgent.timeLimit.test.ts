import { describe, expect, it } from "vitest";
import { fakeClockEachTest, notifyProse, setup, tick } from "../../../tests/helpers/gmHarness";

fakeClockEachTest();

// An earlier task's session audit: the app's 20-minute limit cut the GM's
// turn, it read the client's "[Request interrupted by user]" notice, and it
// told the person five times that they had stopped it. The next turn opens
// with the app's own line saying its limit stopped the turn.
const NOT_THE_PERSON = "the user did not stop it";

describe("the GM's turn after the app's time limit cut it", () => {
  it("opens with the app's line, ahead of other updates, once", async () => {
    const { agent, session, db } = setup();
    await agent.converse("check on the batch repair");
    session.emitTurnFailed("Turn timed out after 20 minutes");
    session.resolveNextPrompt();
    await tick();
    notifyProse(db, agent, "[gm-op] helper 1 reported on task ab12: done", "helper-report");
    await tick();

    expect(session.prompts).toHaveLength(2);
    const served = session.prompts[1] ?? "";
    expect(served).toContain(
      `[gm-op] The app stopped your last turn when it ran past its limit of 20 minutes for one turn; ${NOT_THE_PERSON}.`,
    );
    expect(served.indexOf(NOT_THE_PERSON)).toBeLessThan(served.indexOf("helper 1 reported"));

    session.emitTurnEnd("The app's time limit stopped it.");
    session.resolveNextPrompt();
    await tick();
    // The clean turn ends the outage, so the cut turn's words are served again, without the line.
    expect(session.prompts).toHaveLength(3);
    expect(session.prompts[2]).toContain("check on the batch repair");
    expect(session.prompts[2]).not.toContain(NOT_THE_PERSON);
    agent.dispose();
  });

  it("names the request limit when one model request ran past it", async () => {
    const { agent, session } = setup();
    await agent.converse("check on the batch repair");
    session.emitTurnFailed("Request timed out after 300 seconds");
    session.resolveNextPrompt();
    await tick();
    await agent.converse("are you there?");
    await tick();

    expect(session.prompts[1]).toContain(
      `ran past its limit of 5 minutes for one model request; ${NOT_THE_PERSON}.`,
    );
    agent.dispose();
  });

  it("says nothing of a limit after a turn the provider failed", async () => {
    const { agent, session } = setup();
    await agent.converse("check on the batch repair");
    session.emitTurnFailed("upstream 529");
    session.resolveNextPrompt();
    await tick();
    await agent.converse("are you there?");
    await tick();

    expect(session.prompts).toHaveLength(2);
    expect(session.prompts[1]).not.toContain(NOT_THE_PERSON);
    agent.dispose();
  });
});
