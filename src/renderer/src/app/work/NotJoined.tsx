import * as m from "@shared/i18n/messages.generated";
import { notJoined, type TaskView } from "@shared/tasks";
import { useState } from "react";
import { Button } from "../../design";

/**
 * Finished work whose changes are not in the game yet (docs/task-record.md,
 * "Work that is not in the game"), and the person's two ways on. Adding asks
 * the GM, who joins it by its own rules and checks; leaving it out deletes
 * nothing. Draws nothing for any other task.
 */
export function NotJoined({
  task,
}: {
  task: Pick<TaskView, "id" | "title" | "status" | "delivery">;
}) {
  const [said, setSaid] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  if (!notJoined(task)) return null;
  const act = async (press: () => Promise<string | null>) => {
    setSaid(await press().catch(() => m.shellWorkJoinFailed()));
  };
  return (
    <div className="fm-not-joined" data-not-joined="">
      <p>
        <b>{m.shellWorkNotJoined()}</b> {m.shellWorkNotJoinedWhy()}
      </p>
      <p role="status">{asked ? m.shellWorkJoinAsked() : said}</p>
      {!asked && (
        <div className="fm-work-acts">
          <Button
            variant="primary"
            data-join=""
            onClick={() =>
              act(async () => {
                await window.heygm.conversation.send({
                  text: m.shellWorkJoinAsk({ title: task.title }),
                  taskId: task.id,
                });
                setAsked(true);
                return null;
              })
            }
          >
            {m.shellWorkJoin()}
          </Button>
          <Button
            variant="ghost"
            data-leave-out=""
            onClick={() =>
              act(async () => {
                const left = await window.heygm.task.leaveOut(task.id);
                return left.ok ? null : left.text;
              })
            }
          >
            {m.shellWorkLeaveOut()}
          </Button>
        </div>
      )}
    </div>
  );
}
