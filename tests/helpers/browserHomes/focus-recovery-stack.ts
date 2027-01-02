import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import type { HomeRead } from "../browserFreshHome";

type Input = { titles: string[] };

const MOST = 3;

/** Each note's thread, read when it shows or is prepared. */
export const asked: HomeRead[] = Array.from({ length: MOST }, (_, i) => [
  "gm:cards:thread",
  [`focus-${i + 1}`],
]);

/** Ordinary ready notes from the GM, of one priority, the first on top. */
export default function seed(userDataDir: string, { titles }: Input): void {
  if (titles.length > MOST) throw new Error(`The seed stacks at most ${MOST} notes`);
  const db = openDatabase(userDataDir);
  try {
    const cards = new CardStore(db);
    for (const [index, title] of titles.entries())
      cards.upsert({
        id: `focus-${index + 1}`,
        author: "gm",
        priority: 25,
        title,
        meta: "gm",
        body: `<p>${title} body.</p>`,
        actions: [],
        status: "ready",
        createdAt: 1000 + index,
      });
  } finally {
    db.close();
  }
}
