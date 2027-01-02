import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { setup } from "../../../tests/helpers/cardServiceHarness";
import { ALL_VERSIONS, appliedVersions, tmpUserData } from "../../../tests/helpers/migrations";
import { seedTask } from "../tasks/seedTask";
import { addCardWriterColumns } from "./cardMigrations";
import { INTERIM_ANSWERS_VERSION, openDatabase } from "./db";
import { addCardAppNote } from "./migration-steps/card-app-note";
import { ORIGIN_EVENT } from "./taskEventStore";

// An earlier task's repair: a card an older build left waiting for good, because an
// author's interim line kept the person message it named as its answer and
// the real answer after it was saved as a comment.

describe("clearing the answers interim lines kept", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("clears only an interim line's answer, so the stuck card's next answer ends its wait", () => {
    const dir = tmpUserData();
    const older = openDatabase(dir, INTERIM_ANSWERS_VERSION - 1);
    // Today's card service names an earlier task's later `after_merge_json`,
    // an earlier task's `ended_json` and the later `files_json` and `live_reads_json`
    // columns, lent to the older schema here; their own migrations leave them
    // in place.
    older.exec("ALTER TABLE cards ADD COLUMN after_merge_json TEXT");
    older.exec("ALTER TABLE cards ADD COLUMN ended_json TEXT");
    older.exec("ALTER TABLE cards ADD COLUMN files_json TEXT");
    older.exec("ALTER TABLE cards ADD COLUMN live_reads_json TEXT");
    addCardWriterColumns(older);
    addCardAppNote(older);
    // The current thread reader also names the later optional notes column;
    // lend it to this fixture without changing the interim-answer repair.
    older.exec("ALTER TABLE card_messages ADD COLUMN notes_json TEXT");
    // An earlier task's command marks, read by today's card store, lent the same way.
    older.exec("ALTER TABLE card_messages ADD COLUMN through TEXT");
    older.exec("ALTER TABLE cards ADD COLUMN resolved_through TEXT");
    // The current answer lookup reads the original person text to distinguish /feedback.
    older.exec("ALTER TABLE card_messages ADD COLUMN person_text TEXT");
    // The kept copies of a line's pictures, read by today's thread reader.
    older.exec("ALTER TABLE card_messages ADD COLUMN attachments_json TEXT");
    // The names and sizes of a line's sent text files, read the same way.
    older.exec("ALTER TABLE card_messages ADD COLUMN files_json TEXT");
    // The fact a host line was worded from, read the same way.
    older.exec("ALTER TABLE card_messages ADD COLUMN said_json TEXT");
    // Fixture writes use today's card service, which looks up task origins by
    // index even on this database opened before the current schema is installed.
    older.exec(
      `CREATE INDEX task_events_origin ON task_events (task_id, at, id) WHERE ${ORIGIN_EVENT}`,
    );
    const before = setup(older);
    seedTask(before.tasks, { id: "t1", title: "Fix the meter", status: "idle" });
    const cards = before.make();
    const id = cards.emitHelperCard(
      "t1",
      { title: "The plan", body: "<p>The plan.</p>", actions: [] },
      "Fix the meter",
      "model",
    );
    cards.closeOut({ kind: "helper", taskId: "t1" }, "idle");
    const first = cards.addMessage(id, "person", "Which units?");
    const answer = cards.replyFromHelper("t1", {
      cardId: id,
      text: "Watts.",
      answersMessage: first.id,
    });
    expect(answer).toContain(`It answers the user's message ${first.id}.`);
    const asked = cards.addMessage(id, "person", "Plan the architecture first.");
    cards.replyFromHelper("t1", {
      cardId: id,
      text: "Reading every place the line is written.",
      interim: true,
      answersMessage: asked.id,
    });
    const interim = before.cardStore.messages(id).at(-1);
    // The older writer kept the message the interim line named as its answer.
    older
      .prepare("UPDATE card_messages SET answers_message = ? WHERE id = ?")
      .run(asked.id, interim?.id);
    const comment = cards.replyFromHelper("t1", {
      cardId: id,
      text: "The plan is on the card.",
      answersMessage: asked.id,
    });
    expect(comment).not.toContain("It answers");
    expect(cards.threadAwaitingAuthor("t1")).toBe(true);
    cards.dispose();
    older.close();

    const upgraded = openDatabase(dir);
    try {
      expect(appliedVersions(upgraded)).toEqual(ALL_VERSIONS);
      const after = setup(upgraded);
      expect(
        after.cardStore.messages(id).map((line) => [line.who, line.text, line.answersMessage]),
      ).toEqual([
        ["person", "Which units?", undefined],
        ["helper", "Watts.", first.id],
        ["person", "Plan the architecture first.", undefined],
        ["helper", "Reading every place the line is written.", undefined],
        // A comment stays a comment: the repair never makes it the answer.
        ["helper", "The plan is on the card.", undefined],
      ]);
      const restarted = after.make();
      expect(restarted.threadAwaitingAuthor("t1")).toBe(true);
      expect(
        restarted.replyFromHelper("t1", {
          cardId: id,
          text: "The plan is on the card, once more.",
          answersMessage: asked.id,
        }),
      ).toContain(`It answers the user's message ${asked.id}.`);
      expect(restarted.threadAwaitingAuthor("t1")).toBe(false);
      restarted.dispose();
    } finally {
      upgraded.close();
    }
  });
});
