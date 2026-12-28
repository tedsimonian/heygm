import { CardStore } from "../../src/core/storage/cardStore";
import { openDatabase } from "../../src/core/storage/db";
import { seedTask, type TaskSeed } from "../../src/core/tasks/seedTask";
import { TaskService } from "../../src/core/tasks/taskService";
import type { CardAction } from "../../src/shared/cards";
import type { Scenario } from "./mockProvider";

export const STUDIO = {
  question: "Which night feels right for Moth Post?",
  second: "How loud is the rain?",
  problem: "The rain helper has stopped",
  news: ["Wing sound is in", "Letters can get wet in rain"],
  areas: ["art", "story"],
  working: ["Drawing the lamp shop", "Writing the ferry talk"],
  done: "Record three wing flaps",
  waiting: "Rain on wood",
  later: "A photo mode for the pier",
} as const;

const MINUTE = 60_000;

/**
 * A studio part way through a game: a question, a problem, news, and work in every state.
 * @journey-area src/renderer/src/app/work/
 */
export function seedStudio(
  userDataDir: string,
  {
    question = true,
    second = false,
    problem = true,
  }: { question?: boolean; second?: boolean; problem?: boolean } = {},
): void {
  const db = openDatabase(userDataDir);
  try {
    const now = Date.now();
    let clock = now - 60 * MINUTE;
    const tasks = new TaskService({ db, strict: true, now: () => clock });
    const work = (value: TaskSeed) => {
      clock += 5 * MINUTE;
      return seedTask(tasks, value);
    };
    // Held until next month, so nothing starts by itself.
    const gate = { kind: "at-time" as const, until: now + 30 * 24 * 60 * MINUTE };
    for (const [index, title] of STUDIO.working.entries())
      work({
        id: `studio-working-${index}`,
        title,
        shape: { kind: "implement", area: STUDIO.areas[index] },
        status: "running",
      });
    work({
      id: "studio-rain",
      title: "Rain is too slow on old laptops",
      shape: { kind: "implement", area: "code" },
      status: "idle",
    });
    work({ id: "studio-waiting", title: STUDIO.waiting, status: "queued", gate });
    work({
      id: "studio-later",
      title: STUDIO.later,
      status: "queued",
      startPolicy: "on-request",
    });
    const done = work({ id: "studio-done", title: STUDIO.done, status: "completed" });
    tasks.close(done.id, { status: "done", reason: "finished", actor: "host" });
    const store = new CardStore(db);
    const card = (
      id: string,
      title: string,
      body: string,
      author: "firstmate" | "crewmate" | "host",
      actions: CardAction[],
      taskId?: string,
    ) => {
      clock += MINUTE;
      store.upsert({
        id,
        title,
        body,
        author,
        ...(taskId ? { taskId } : {}),
        meta: "",
        priority: actions.length > 0 ? 30 : 15,
        status: "ready",
        createdAt: clock,
        actions,
      });
    };
    for (const [index, title] of STUDIO.news.entries())
      card(
        `studio-news-${index}`,
        title,
        "<p>It plays when the moth turns in the air. Try it in the first room.</p>",
        "crewmate",
        [],
        `studio-working-${index}`,
      );
    if (second)
      card(
        "studio-second",
        STUDIO.second,
        "<p>Rain covers small sounds, such as a letter that falls.</p>",
        "firstmate",
        [
          { id: "soft", label: "Keep it soft", default: true, variant: "primary" },
          { id: "loud", label: "Make it loud" },
        ],
      );
    if (question)
      card(
        "studio-question",
        STUDIO.question,
        "<p>The whole game happens in one night, so its color is in every room.</p>",
        "firstmate",
        [
          { id: "blue", label: "Use the blue night", default: true, variant: "primary" },
          { id: "warm", label: "Use the warm night" },
        ],
      );
    if (problem)
      card(
        "studio-problem",
        STUDIO.problem,
        "<p>It has said nothing for an hour. Nudge asks it to go on.</p>",
        "host",
        [
          {
            id: "nudge",
            label: "Nudge",
            default: true,
            variant: "primary",
            effect: { kind: "host", op: "continue-task", arg: "studio-rain" },
          },
        ],
        "studio-rain",
      );
  } finally {
    db.close();
  }
}

/** The studio's helpers go on working, as real ones do for longer than a journey lasts. */
export const studioAtWork: Scenario = () => (request) =>
  request.isFirstmate ? undefined : { held: true };
