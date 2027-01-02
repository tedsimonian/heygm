import * as m from "@shared/i18n/messages.generated";
import type { TaskView } from "@shared/tasks";
import { useState } from "react";
import { Button } from "../design";
import { openGameToPlay } from "./gamePathStore";
import { useCanPlay } from "./useCanPlay";

/**
 * Opens the build of one piece of work, beside whatever asks about it, so the
 * person can try it before they answer. Draws nothing while there is no build
 * to open, and says why when one does not open.
 */
export function PlayWork({
  task,
}: {
  task: Pick<TaskView, "id" | "title" | "projectId" | "status">;
}) {
  const what = { projectId: task.projectId, taskId: task.id };
  const can = useCanPlay(what, task.status);
  const [opening, setOpening] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  if (!can) return null;
  return (
    <>
      {problem && (
        <span role="alert" className="gm-play-problem">
          {problem}
        </span>
      )}
      <Button
        variant="secondary"
        // Never disabled while it opens: the keyboard stays on it.
        aria-busy={opening || undefined}
        data-play-work=""
        aria-label={m.gamePlayNamed({ name: task.title })}
        onClick={() => {
          if (opening) return;
          setOpening(true);
          setProblem(null);
          void openGameToPlay(what)
            .then(setProblem)
            .finally(() => setOpening(false));
        }}
      >
        {m.gamePlayShort()}
      </Button>
    </>
  );
}
