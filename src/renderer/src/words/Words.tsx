import {
  WORD_GROUPS,
  WORD_IDS,
  type WordGroup,
  type WordId,
  wordForms,
  wordName,
  wordsIn,
  wordText,
} from "@shared/heygmWords";
import * as m from "@shared/i18n/messages.generated";
import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useShellStore } from "../app/store";
import { Button, Input, Switch } from "../design";
import { useModalKeys } from "../design/core/modalKeys";
import { useShownWord, WordCard } from "../design/core/WordCard";
import "./words.css";
import { type PointedWord, useWords } from "./wordStore";
import { underlineWords } from "./wordsOnScreen";

const GROUP_WORDS: Record<WordGroup, () => string> = {
  people: m.wordsGroupPeople,
  game: m.wordsGroupGame,
  work: m.wordsGroupWork,
  ai: m.wordsGroupAi,
};

/** What HeyGM's own words mean (docs/words.md): the lines under them, the card one opens, and the list of all of them. */
export function Words() {
  const on = useWords((s) => s.on);
  const list = useWords((s) => s.list);
  const language = useShellStore((s) => s.language);
  // biome-ignore lint/correctness/useExhaustiveDependencies: another language has other words
  useEffect(() => (on ? underlineWords() : undefined), [on, language]);
  return (
    <>
      {on ? <PointedWordCard /> : null}
      {list ? <WordList at={list.at} /> : null}
    </>
  );
}

function PointedWordCard() {
  const pointed = useWords((s) => s.pointed);
  const openList = useWords((s) => s.openList);
  const { shown, point, leave, stay, show, close } = useShownWord<PointedWord>();
  useEffect(() => {
    if (!pointed) leave();
    else if (pointed.press) show(pointed);
    else point(pointed);
  }, [pointed, point, leave, show]);
  // Closed by a key, a press or a scroll, the same word opens again only once the pointer comes back to it.
  const shut = useCallback(() => {
    close();
    useWords.setState({ pointed: null });
  }, [close]);
  if (!shown) return null;
  const { id } = shown;
  return (
    <WordCard
      key={id}
      label={wordName(id)}
      box={shown.box}
      onStay={stay}
      onLeave={leave}
      onClose={shut}
    >
      <div className="word-says" data-word={id}>
        <strong>{wordName(id)}</strong>
        <p>{wordText(id)}</p>
        <div>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              close();
              openList(id);
            }}
          >
            {m.wordsSeeAll()}
          </Button>
        </div>
      </div>
    </WordCard>
  );
}

function matches(id: WordId, search: string): boolean {
  return [...wordForms(id), wordText(id)].some((words) => words.toLowerCase().includes(search));
}

/** Every word and what it means, to search and read by keyboard. */
function WordList({ at }: { at: WordId | null }) {
  const close = useWords((s) => s.closeList);
  const on = useWords((s) => s.on);
  const setOn = useWords((s) => s.setOn);
  const root = useRef<HTMLDivElement>(null);
  const rows = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [typed, setTyped] = useState("");
  const search = typed.trim().toLowerCase();
  useModalKeys(root, close);
  useLayoutEffect(() => {
    if (at) rows.current?.querySelector(`[data-word="${at}"]`)?.scrollIntoView({ block: "center" });
  }, [at]);
  const none = !WORD_IDS.some((id) => matches(id, search));
  return createPortal(
    <div
      className="word-list-over"
      onPointerDown={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div
        ref={root}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="word-list"
        data-no-words=""
        data-words-list=""
      >
        <h2 id={titleId}>{m.wordsTitle()}</h2>
        <Input
          type="search"
          value={typed}
          aria-label={m.wordsSearch()}
          placeholder={m.wordsSearch()}
          onChange={(event) => setTyped(event.target.value)}
        />
        {/* biome-ignore lint/a11y/noNoninteractiveTabindex: the arrows scroll the words */}
        <div ref={rows} className="word-list-rows" tabIndex={0}>
          {WORD_GROUPS.map((group) => {
            const ids = wordsIn(group).filter((id) => matches(id, search));
            return ids.length === 0 ? null : (
              <section key={group}>
                <h3>{GROUP_WORDS[group]()}</h3>
                <dl>
                  {ids.map((id) => (
                    <div key={id} data-word={id} data-at={id === at ? "" : undefined}>
                      <dt>{wordName(id)}</dt>
                      <dd>{wordText(id)}</dd>
                    </div>
                  ))}
                </dl>
              </section>
            );
          })}
          {none ? <p role="status">{m.wordsNone({ search: typed.trim() })}</p> : null}
        </div>
        <div className="word-list-foot">
          <span>{m.wordsUnderline()}</span>
          <Switch aria-label={m.wordsUnderline()} checked={on} onChange={setOn} />
          <Button size="sm" variant="secondary" onClick={close}>
            {m.wordsClose()}
          </Button>
        </div>
      </div>
    </div>,
    document.body,
  );
}
