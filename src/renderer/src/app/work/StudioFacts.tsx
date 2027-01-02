import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { type ReactNode, useMemo, useRef } from "react";
import { useShellStore } from "../store";
import { useFinishedSeen } from "./finishedSeen";
import { GameCorner } from "./GameCorner";
import { DiaryFact, GameDiaryTray } from "./GameDiary";
import { hideCorner, useCornerHidden, usePicturesWanted, useShownDiary } from "./gameDiaries";
import { StudioTray } from "./StudioTray";
import {
  openTray,
  type TrayKind,
  useStudio,
  useStudioCards,
  useStudioTasks,
  useWholeBoard,
} from "./studio";
import { finishedFacts, helpersOf } from "./studioCount";
import "./work.css";

/** The room the row takes above the message box, px, with its gap (work.css). */
export const FACTS_ROW = 36;

/** What the row would say now; `any` is false while there is nothing to say. */
export function useStudioFacts() {
  const { asks, problems, news } = useStudioCards();
  const tasks = useStudioTasks();
  const board = useWholeBoard();
  const seen = useFinishedSeen();
  const { working, resting } = helpersOf(tasks);
  const { finished, earlier, underway } = useMemo(
    () => finishedFacts(news, board ?? [], seen),
    [news, board, seen],
  );
  const diary = useShownDiary(tasks);
  const any =
    diary !== null ||
    asks.length + problems.length + finished.length + working.length + resting.length > 0;
  return { asks, problems, finished, earlier, underway, working, resting, diary, any };
}

/**
 * The three facts above the message box (docs/renderer.md, "The three
 * facts"): what needs the person, what went wrong, what is finished and what
 * is being worked on. Each is there only while it is true, and opens what it
 * counts: the card itself when there is one, else the list. A game being built
 * stands after them with its newest picture.
 */
export function StudioFacts({ facts }: { facts: ReturnType<typeof useStudioFacts> }) {
  const tray = useStudio((s) => s.tray);
  const opener = useRef<HTMLButtonElement>(null);
  const focusCard = useShellStore((s) => s.focusCard);
  const { asks, problems, finished, working, resting, diary } = facts;
  // The pictures stand in the corner, which this hides and brings back; turned off, they open large.
  const hidden = useCornerHidden();
  const inCorner = usePicturesWanted() !== false;
  const chip = (
    tone: "need" | "bad" | "done" | "work" | "rest" | "game",
    words: ReactNode,
    press: () => void,
    opens?: TrayKind | "game",
  ) => (
    <button
      type="button"
      className="studio-fact"
      data-fact={tone}
      aria-haspopup={opens && !(opens === "game" && inCorner) ? "dialog" : undefined}
      aria-expanded={
        opens ? tray === opens || (opens === "game" && inCorner && !hidden && !tray) : undefined
      }
      ref={opens && tray === opens ? opener : undefined}
      onClick={press}
    >
      {tone !== "game" && <i className="gm-lamp" data-tone={tone} aria-hidden="true" />}
      {words}
    </button>
  );
  const toggle = (which: TrayKind | "game") => () =>
    openTray(useStudio.getState().tray === which ? null : which);
  const pressGame = () => {
    if (!inCorner) return toggle("game")();
    hideCorner(!hidden && tray === null);
    openTray(null);
  };
  // One card opens itself; several open the list of them, so each can be found and picked.
  const cardsChip = (tone: "need" | "bad", words: string, cards: readonly { id: string }[]) => {
    const [first] = cards;
    if (!first) return null;
    return cards.length === 1
      ? chip(tone, words, () => focusCard(first.id))
      : chip(tone, words, toggle(tone), tone);
  };
  return (
    // biome-ignore lint/a11y/useSemanticElements: a fieldset is for a form's fields, and these are doors
    <div className="studio-facts" role="group" aria-label={m.shellFacts()} data-studio-facts="">
      {cardsChip("need", m.shellFactNeedsYou({ count: asks.length }), asks)}
      {cardsChip("bad", m.shellFactProblem({ count: problems.length }), problems)}
      {finished.length > 0 &&
        chip(
          "done",
          m.shellFactFinished({ count: formatNumber(finished.length) }),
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
      {diary && chip("game", <DiaryFact diary={diary} />, pressGame, "game")}
    </div>
  );
}

/** The list a fact opened, over the studio and under the message box. */
export function StudioTrays({ facts }: { facts: ReturnType<typeof useStudioFacts> }) {
  const tray = useStudio((s) => s.tray);
  if (tray === "game") return facts.diary && <GameDiaryTray diary={facts.diary} />;
  if (tray) return <StudioTray tray={tray} {...facts} />;
  return facts.diary && <GameCorner diary={facts.diary} />;
}
