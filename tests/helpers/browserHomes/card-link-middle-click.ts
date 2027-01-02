import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

const CARD_ID = "card-link-middle-click";

export const asked: HomeRead[] = [["gm:cards:thread", [CARD_ID]]];

type LinkEntry = { name: string; href: string };
type Input = { title: string; link: LinkEntry; answer: string };

/**
 * A GM card whose HTML body links to a web page, with the person's
 * question and the GM's answer naming another address as words
 * under it (issue #1623).
 */
export default function seed(userDataDir: string, { title, link, answer }: Input): void {
  const db = openDatabase(userDataDir);
  try {
    const cards = new CardStore(db);
    cards.upsert({
      id: CARD_ID,
      author: "gm",
      meta: "gm",
      priority: 30,
      title,
      body: `<p>See <a href="${link.href}">${link.name}</a>.</p>`,
      status: "ready",
      createdAt: Date.now(),
      actions: [],
    });
    cards.appendMessage({
      cardId: CARD_ID,
      who: "person",
      text: "Where is the shell module documented?",
    });
    cards.appendMessage({ cardId: CARD_ID, who: "gm", text: answer });
  } finally {
    db.close();
  }
}
