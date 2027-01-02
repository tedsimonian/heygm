import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

const CARD_ID = "work-notice-note";

type Input = { title: string };

/** The card's thread, read when it shows. */
export const asked: HomeRead[] = [["gm:cards:thread", [CARD_ID]]];

/**
 * One of the GM's notes, as its turn writes it: the person
 * maximizes it while the work notice stands under the main message.
 */
export default function seed(userDataDir: string, { title }: Input): void {
  const db = openDatabase(userDataDir);
  try {
    new CardStore(db).upsert({
      id: CARD_ID,
      author: "gm",
      meta: "gm",
      priority: 30,
      title,
      body: "<p>I merged the footer fix; the release notes carry it.</p>",
      status: "ready",
      createdAt: Date.now(),
      actions: [{ id: "ok", label: "Got it", variant: "primary", default: true }],
    });
  } finally {
    db.close();
  }
}
