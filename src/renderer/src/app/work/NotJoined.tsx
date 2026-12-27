import * as m from "@shared/i18n/messages.generated";
import { notJoined, type TaskView } from "@shared/tasks";
import { useEffect, useRef, useState } from "react";
import { Button } from "../../design";

/**
 * Finished work whose changes are not in the game yet (docs/task-record.md,
 * "Work that is not in the game"), and the person's two ways on. Adding asks
 * the GM, who joins it by its own rules and checks; leaving it out deletes
 * nothing, so work left out can still be added. Draws nothing for any other task.
 */
export function NotJoined({
  task,
}: {
  task: Pick<TaskView, "id" | "title" | "status" | "delivery">;
}) {
  const [said, setSaid] = useState<string | null>(null);
  const [asked, setAsked] = useState(false);
  const status = useRef<HTMLParagraphElement>(null);
  // The pressed button goes away, so the keyboard waits where the answer stands.
  useEffect(() => {
    if (asked || said) status.current?.focus();
  }, [asked, said]);
  const left = notJoined(task, "left");
  if (!left && !notJoined(task)) return null;
  const act = async (press: () => Promise<string | null>) => {
    setSaid(await press().catch(() => m.shellWorkJoinFailed()));
  };
  return (
    <div className="fm-not-joined" data-not-joined="">
      <p>
        <b>{left ? m.shellWorkLeftOut() : m.shellWorkNotJoined()}</b>{" "}
        {left ? m.shellWorkLeftOutWhy() : m.shellWorkNotJoinedWhy()}
      </p>
      <p ref={status} role="status" tabIndex={-1}>
        {asked ? m.shellWorkJoinAsked() : said}
      </p>
      {!asked && (
        <div className="fm-work-acts">
          <Button
            variant={left ? "secondary" : "primary"}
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
          {!left && (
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
          )}
        </div>
      )}
    </div>
  );
}
