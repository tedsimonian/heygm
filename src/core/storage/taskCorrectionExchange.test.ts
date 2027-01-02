import { describe, expect, it } from "vitest";
import { fakeHelper, fakeStudioTimersEachTest, setup } from "../../../tests/helpers/studioHarness";
import { seedTask } from "../tasks/seedTask";
import { TaskEventStore } from "./taskEventStore";

/** Intent: the accepted detector receives meaningful source-time exchange,
 * not a typed program result or a report falsely paired after a later steer.
 * Real saved event readings own chronology and original-caption provenance. */
fakeStudioTimersEachTest();
function fixture() {
  const h = setup(fakeHelper());
  seedTask(h.tasks, { id: "review", title: "Review the current scope", status: "running" });
  return new TaskEventStore(h.db);
}
const person = "For the next 3 reviews, ask before adding scope.";
const report = "I reviewed the proposed scope and found two changes to discuss.";
describe("source-time task exchange", () => {
  it("keeps an earlier plain report before the later original person input", () => {
    const events = fixture();
    events.insert({ taskId: "review", at: 1_000, kind: "report", actor: "helper", text: report });
    events.insert({
      taskId: "review",
      at: 1_000,
      kind: "steered",
      actor: "person",
      text: "Decorated delivery words",
      personText: person,
    });
    expect(events.originalPersonExchange("review")).toEqual({
      preceding: [
        { who: "author", text: report },
        { who: "person", text: person },
      ],
      unavailableContext: false,
    });
  });
  it("keeps a later plain report after its preceding person input", () => {
    const events = fixture();
    events.insert({
      taskId: "review",
      at: 1_000,
      kind: "steered",
      actor: "person",
      text: "Decorated delivery words",
      personText: person,
    });
    events.insert({ taskId: "review", at: 1_000, kind: "report", actor: "helper", text: report });
    expect(events.originalPersonExchange("review")).toEqual({
      preceding: [
        { who: "person", text: person },
        { who: "author", text: report },
      ],
      unavailableContext: false,
    });
  });
  it("does not reconstruct a legacy caption from delivered words", () => {
    const events = fixture();
    events.insert({
      taskId: "review",
      at: 1_000,
      kind: "steered",
      actor: "person",
      text: "Legacy delivery may include attached file text.",
    });
    events.insert({ taskId: "review", at: 1_000, kind: "report", actor: "helper", text: report });
    expect(events.originalPersonExchange("review")).toEqual({
      preceding: [{ who: "author", text: report }],
      unavailableContext: true,
    });
  });
});
