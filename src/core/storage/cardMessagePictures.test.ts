import { describe, expect, it } from "vitest";
import { tmpUserData } from "../../../tests/helpers/migrations";
import { keepImages } from "../attachments";
import { addCardMessagePictures } from "./cardMigrations";
import { CardStore } from "./cardStore";
import { openDatabase } from "./db";
import { MIGRATIONS } from "./migrations";

// An approved plan, part 1, item 4: a reply typed under the
// GM's own card before its line kept its pictures takes them from the
// message that names that line; a reply to a helper saved before has no
// record naming its copy and keeps its words line alone.

const RED =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8DwHwAFBQIAX8jx0gAAAABJRU5ErkJggg==";
const LINE = "Which one\n[attached 1 picture: IMG_2041.png]";

describe("linking older card replies to their pictures", () => {
  it("links a GM reply from its message and leaves a helper reply as it was", () => {
    const dir = tmpUserData();
    const older = openDatabase(dir, MIGRATIONS.indexOf(addCardMessagePictures));
    const add = older.prepare(
      "INSERT INTO card_messages (card_id, who, text, at) VALUES (?, ?, ?, ?)",
    );
    const toGm = Number(add.run("card-gm-1", "person", LINE, 1).lastInsertRowid);
    const toHelper = Number(add.run("card-t1-1", "person", LINE, 2).lastInsertRowid);
    const answer = Number(
      add.run("card-gm-1", "gm", "That is the plan picker.", 3).lastInsertRowid,
    );
    const [ref] = keepImages("older-reply-1", [
      { mimeType: "image/png", data: RED, name: "IMG_2041.png" },
    ]);
    // The message column holds the ref beside a pasted text file, as a message saved then did.
    const pasted = {
      kind: "text",
      name: "notes.txt",
      path: "/x/notes.txt",
      bytes: 4,
      sha256: "0".repeat(64),
    };
    older
      .prepare(
        `INSERT INTO person_asks (id, at, text, images_json, turn_state, typed_card_id, typed_line)
         VALUES (?, ?, ?, ?, 'done', ?, ?)`,
      )
      .run("ask-1", 1, LINE, JSON.stringify([ref, pasted]), "card-gm-1", toGm);
    older.close();

    const db = openDatabase(dir);
    const store = new CardStore(db);
    const [line, reply] = store.messages("card-gm-1");
    expect(line).toMatchObject({ id: toGm, text: LINE });
    expect(line?.sent).toEqual({
      owner: { kind: "card-message", id: toGm },
      pictures: [{ id: ref?.id, name: "IMG_2041.png", mimeType: "image/png", bytes: ref?.bytes }],
    });
    expect(reply).toMatchObject({ id: answer });
    expect(reply?.sent).toBeUndefined();
    const [helperLine] = store.messages("card-t1-1");
    expect(helperLine).toEqual({
      id: toHelper,
      cardId: "card-t1-1",
      who: "person",
      text: LINE,
      at: 2,
    });
    db.close();
  });
});
