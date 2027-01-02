import { CardService } from "../../../src/core/orchestrator/cardService";
import { resolveGmCardId } from "../../../src/core/pi/cardTool";
import { CardStore } from "../../../src/core/storage/cardStore";
import { openDatabase } from "../../../src/core/storage/db";
import { TaskService } from "../../../src/core/tasks/taskService";
import type { HomeRead } from "../browserFreshHome";

const ID = "slot-maximize";

export const asked: HomeRead[] = [["gm:cards:thread", [resolveGmCardId(ID)]]];

type Words = { title: string; body: string };

/** One Full GM note, put up through the card service as the host puts a card up. */
export default function seed(userDataDir: string, { title, body }: Words): void {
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
      service.addGmCard({ id: ID, title, body, width: "full", actions: [] });
      service.closeOut({ kind: "gm" }, "turn-end");
    } finally {
      service.dispose();
    }
  } finally {
    db.close();
  }
}
