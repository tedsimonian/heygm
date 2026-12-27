import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { countsAsWorking } from "@shared/nowPanel";
import { useRef } from "react";
import { useShellStore } from "../store";
import { StudioTray } from "./StudioTray";
import { openTray, useStudio, useStudioCards, useStudioTasks } from "./studio";
import "./work.css";

/** The room the row takes above the message box, px, with its gap (work.css). */
export const FACTS_ROW = 36;

/** What the row would say now; `any` is false while there is nothing to say. */
export function useStudioFacts() {
  const { asks, problems, news } = useStudioCards();
  const tasks = useStudioTasks();
  const working = tasks.filter(countsAsWorking);
  const any = asks.length + problems.length + news.length + working.length > 0;
  return { asks, problems, news, working, any };
}

/**
 * The three facts above the message box (docs/renderer.md, "The three
 * facts"): what needs the person, what went wrong, what is finished and what
 * is being worked on. Each is there only while it is true, and opens what it
 * counts.
 */
export function StudioFacts({ facts }: { facts: ReturnType<typeof useStudioFacts> }) {
  const tray = useStudio((s) => s.tray);
  const opener = useRef<HTMLButtonElement>(null);
  const focusCard = useShellStore((s) => s.focusCard);
  const { asks, problems, news, working } = facts;
  const chip = (
    tone: "need" | "bad" | "done" | "work",
    words: string,
    press: () => void,
    opens?: "finished" | "working",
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
      <i className="fm-lamp" data-tone={tone} aria-hidden="true" />
      {words}
    </button>
  );
  const toggle = (which: "finished" | "working") => () =>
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
      {working.length > 0 &&
        chip(
          "work",
          m.shellFactWorking({ count: formatNumber(working.length) }),
          toggle("working"),
          "working",
        )}
    </div>
  );
}

/** The list a fact opened, over the studio and under the message box. */
export function StudioTrays({ facts }: { facts: ReturnType<typeof useStudioFacts> }) {
  const tray = useStudio((s) => s.tray);
  return tray ? <StudioTray tray={tray} news={facts.news} working={facts.working} /> : null;
}
