import { CardService } from "../../../src/core/orchestrator/cardService";
import { resolveGmCardId } from "../../../src/core/pi/cardTool";
import type { EmittedAction } from "../../../src/core/session/tools";
import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import { TaskService } from "../../../src/core/tasks/taskService";
import { revisedLineWords } from "../../../src/shared/threadLines";
import type { HomeRead } from "../browserFreshHome";

/** The GM's one card, revised in place under its stable id. */
const STABLE_ID = "revision-demo";

/** One write of the card: its words, and the choices it offers. */
type Write = { title: string; body: string; actions?: EmittedAction[] };

/**
 * What a card-changes test's story reads back: the card's first write, the
 * person's line under it, then either each revision the GM wrote
 * with its answer to that line, or - a card from before revisions carried
 * their links - the host's plain note of an earlier revision, by its title.
 */
type Input = {
  first: Write;
  person: string;
  revisions?: { write: Write; reply: string }[];
  earlier?: string;
};

/** The card's thread, read when it shows. */
export const asked: HomeRead[] = [["gm:cards:thread", [resolveGmCardId(STABLE_ID)]]];

/**
 * The card's history, written through the real producer, storage and
 * publication seams (`CardService`), as the GM's turn leaves it; the
 * window reads its saved result.
 */
export default function seed(userDataDir: string, input: Input): void {
  const db = openDatabase(userDataDir);
  try {
    const service = new CardService({
      now: () => Date.now(),
      tasks: new TaskService({ db, strict: true }),
      cardStore: new CardStore(db),
      syncPersonGate: () => {},
      closeAnsweredTask: () => false,
      settleFacts: () => undefined,
      followupNotice: () => undefined,
      broadcastStudioCounts: () => {},
      broadcastEvent: () => {},
      broadcastCards: () => {},
    });
    try {
      const first = { id: STABLE_ID, actions: [], ...input.first };
      const id = service.addGmCard(first);
      const question = service.addMessage(id, "person", input.person);
      // A revision saved before revisions kept their links: its line, as the
      // host wrote it then, with no links.
      if (input.earlier !== undefined)
        service.addMessage(id, "host", revisedLineWords(input.earlier));
      // The person's line waits on the GM, so each revision answers it,
      // naming it: only a line that names the person's message answers it.
      for (const { write, reply } of input.revisions ?? [])
        service.addGmCard({
          ...first,
          actions: [],
          ...write,
          reply,
          answersMessage: question.id,
        });
      service.closeOut({ kind: "gm" }, "turn-end");
    } finally {
      service.dispose();
    }
  } finally {
    db.close();
  }
}
