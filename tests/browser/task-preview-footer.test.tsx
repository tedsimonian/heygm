import { isPseudoLanguage } from "@shared/i18n/languages";
import { CATALOG_LANGUAGES } from "@shared/i18n/messages.generated";
import type { TaskDetail } from "@shared/tasks";
import { WORK_AREA_IDS } from "@shared/workAreas";
import { flushSync } from "react-dom";
import { createRoot } from "react-dom/client";
import { afterEach, expect, test } from "vitest";
import { RestCard } from "../../src/renderer/src/character/studio/StudioSummary";
import "../../src/renderer/src/design/styles.css";
import "../../src/renderer/src/character/studio/summary.css";
import { speak } from "./languageSweep";
import { within } from "./layout";

/**
 * A job's pop-up in every language and every state (Ted, 2 January 2027: "A.
 * Picture first"): how it goes and who works on it read whole inside it, and
 * none of the facts of the footer it had before - the AI's name, the branch,
 * the checks - stand on it. The person's report that footer came from: a
 * task's branch, longer than the preview has room for, ran past its right edge.
 */

/** The branch in the person's picture. */
const BRANCH = "heygm/continue-key-reminder-for-controls-inside-a-030e";
const MODEL = "openrouter/google/gemini-3-pro-image";

const STATES: Record<string, Partial<TaskDetail>> = {
  working: { status: "active", workPosture: { state: "active", reason: "turn" } },
  checks: { status: "active", workPosture: { state: "active", reason: "checks" } },
  resting: { status: "active", workPosture: { state: "idle", reason: "inactive" } },
  starting: { status: "active", activity: "starting" },
  midway: { status: "active", activity: "interrupted" },
  asks: { status: "active", waitingCardId: "gone" },
  later: { status: "open", startPolicy: "on-request" },
  turn: { status: "open", startPolicy: "when-ready", blockedBy: ["SCR-2"] },
  done: { status: "done" },
  dropped: { status: "dropped" },
} as never;

function job(state: Partial<TaskDetail>, area: string): TaskDetail {
  const now = Date.now();
  return {
    id: "t1",
    key: "HGM-4608",
    title: "Continue: Key reminder for controls inside a panel's page",
    activity: "idle",
    area,
    flags: { blocked: false, held: false, needsYou: false, ready: false },
    children: { total: 0, closed: 0 },
    blockedBy: [],
    place: { name: "Mac mini in the studio", where: "on Mac mini in the studio" },
    pinnedAt: now,
    model: MODEL,
    tier: "high",
    delivery: { mode: "queue-pr", changeLabel: BRANCH, ci: "pending", ciAt: now - 60_000 },
    cards: [],
    activityLog: [],
    ...state,
  } as unknown as TaskDetail;
}

const unmounts: (() => void)[] = [];
afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount();
  speak("en");
});

test("in every language and state the words read whole inside the pop-up, without the AI, branch or checks", async () => {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  unmounts.push(() => {
    root.unmount();
    host.remove();
  });
  await document.fonts.ready;
  const faults: string[] = [];
  for (const language of CATALOG_LANGUAGES.filter((tag) => !isPseudoLanguage(tag))) {
    speak(language);
    for (const [name, state] of Object.entries(STATES))
      for (const area of WORK_AREA_IDS) {
        const task = job(state, area);
        flushSync(() =>
          root.render(<RestCard key={language} row={task} detail={task} board={[]} />),
        );
        const fault = (words: string) => faults.push(`${language}, ${name}, ${area}: ${words}`);
        const panel = host.querySelector<HTMLElement>("[data-studio-summary]");
        if (!panel) throw new Error("No pop-up");
        for (const part of panel.querySelectorAll("*")) {
          const past = within(part.getBoundingClientRect(), panel.getBoundingClientRect());
          if (past.length) fault(`${part.textContent} runs past it: ${past.join(", ")}`);
          if (part.scrollWidth > part.clientWidth + 1 && part.clientWidth > 0)
            fault(`${part.textContent} is cut`);
        }
        if (!panel.querySelector('[data-task-fact="status"]')?.textContent) fault("says no state");
        for (const gone of [BRANCH, "gemini", "Nano", "HGM-4608"])
          if (panel.textContent?.includes(gone)) fault(`names ${gone}`);
      }
  }
  expect(faults).toEqual([]);
});
