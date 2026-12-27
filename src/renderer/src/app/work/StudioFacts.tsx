import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useRef } from "react";
import { useShellStore } from "../store";
import { DiaryFact, GameDiaryTray } from "./GameDiary";
import { useShownDiary } from "./gameDiaries";
import { StudioTray } from "./StudioTray";
import { openTray, useStudio, useStudioCards, useStudioTasks } from "./studio";
import { helpersOf } from "./studioCount";
import "./work.css";

/** The room the row takes above the message box, px, with its gap (work.css). */
export const FACTS_ROW = 36;

/** What the row would say now; `any` is false while there is nothing to say. */
export function useStudioFacts() {
  const { asks, problems, news } = useStudioCards();
  const tasks = useStudioTasks();
  const { working, resting } = helpersOf(tasks);
  const diary = useShownDiary(tasks);
  const any =
    diary !== null ||
    asks.length + problems.length + news.length + working.length + resting.length > 0;
  return { asks, problems, news, working, resting, diary, any };
}

/**
 * The three facts above the message box (docs/renderer.md, "The three
 * facts"): what needs the person, what went wrong, what is finished and what
 * is being worked on. Each is there only while it is true, and opens what it
 * counts. A game being built stands after them with its newest picture.
 */
export function StudioFacts({ facts }: { facts: ReturnType<typeof useStudioFacts> }) {
  const tray = useStudio((s) => s.tray);
  const opener = useRef<HTMLButtonElement>(null);
  const focusCard = useShellStore((s) => s.focusCard);
  const { asks, problems, news, working, resting, diary } = facts;
  const chip = (
    tone: "need" | "bad" | "done" | "work" | "rest" | "game",
    words: ReactNode,
    press: () => void,
    opens?: "finished" | "working" | "game",
  ) => (
    <button
      type="button"
      className="studio-fact"
      data-fact={tone}
      aria-haspopup={opens ? "dialog" : undefined}
      aria-expanded={opens ? tray === opens : undefined}
      ref={opens && tray === opens ? opener : undefined}
      onClick={press}
    >
      {tone !== "game" && <i className="fm-lamp" data-tone={tone} aria-hidden="true" />}
      {words}
    </button>
  );
  const toggle = (which: "finished" | "working" | "game") => () =>
    openTray(useStudio.getState().tray === which ? null : which);
  const [ask] = asks;
  const [problem] = problems;
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields, and these are doors
    <div className="studio-facts" role="group" aria-label={m.shellFacts()} data-studio-facts="">
      {ask && chip("need", m.shellFactNeedsYou({ count: asks.length }), () => focusCard(ask.id))}
      {problem &&
        chip("bad", m.shellFactProblem({ count: problems.length }), () => focusCard(problem.id))}
      {news.length > 0 &&
        chip(
          "done",
          m.shellFactFinished({ count: formatNumber(news.length) }),
          toggle("finished"),
          "finished",
        )}
      {working.length + resting.length > 0 &&
        chip(
          working.length > 0 ? "work" : "rest",
          [
            working.length > 0 && m.shellFactWorking({ count: formatNumber(working.length) }),
            resting.length > 0 && m.shellFactResting({ count: formatNumber(resting.length) }),
          ]
            .filter(Boolean)
            .join(" · "),
          toggle("working"),
          "working",
        )}
      {diary && chip("game", <DiaryFact diary={diary} />, toggle("game"), "game")}
    </div>
  );
}

/** The list a fact opened, over the studio and under the message box. */
export function StudioTrays({ facts }: { facts: ReturnType<typeof useStudioFacts> }) {
  const tray = useStudio((s) => s.tray);
  if (tray === "game") return facts.diary && <GameDiaryTray diary={facts.diary} />;
  return tray ? (
    <StudioTray tray={tray} news={facts.news} working={facts.working} resting={facts.resting} />
  ) : null;
}
