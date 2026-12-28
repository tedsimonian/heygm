import { CARD_ANSWER_TEXT_MAX } from "@shared/cardAnswers";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { FramePage } from "@shared/plugins/bridge";
import { type RefObject, useEffect, useId, useRef, useState } from "react";
import { useShellStore } from "../app/store";
import { replyDestination } from "../attachments/destinations";
import { giveFiles } from "../attachments/intake";
import { Button } from "../design";
import type { AddedFile } from "../game/addedFiles";
import { fits, TextBox, useTalking } from "../game/TextBox";
import { fillShownBodies } from "./draftFill";
import type { CollectAnswers } from "./PrototypeBody";
import {
  type Ask,
  askAuthor,
  goToPage,
  markAsked,
  openField,
  stepPage,
  usePage,
} from "./questionPaging";
import "../game/gamePath.css";
import "./questionPages.css";

/** A choice's words longer than this say more than a button can. */
const BUTTON_WORDS = 24;

/** Above the body: where the person is in the questions. */
export function QuestionPagesHead({ cardId, pages }: { cardId: string; pages: number }) {
  const { at } = usePage(cardId);
  if (at === "all")
    return (
      <div className="fm-pages-head" data-card-page="all">
        <strong>{m.cardPagesAll()}</strong>
        <span>{m.cardPagesAllWhy()}</span>
      </div>
    );
  return (
    <div className="fm-pages-head" data-card-page={at + 1}>
      <span role="status">
        {m.gameQuestionOf({ number: formatNumber(at + 1), total: formatNumber(pages) })}
      </span>
      <span className="fm-pages-blocks" aria-hidden="true">
        {Array.from({ length: pages }, (_, n) => (
          // biome-ignore lint/suspicious/noArrayIndexKey: a block is its place in the row.
          <i key={n} data-on={n === at ? "now" : n < at ? "" : undefined} />
        ))}
      </span>
    </div>
  );
}

/**
 * Under the body, for the question it shows: a box for the person's own
 * words, the yellow button that takes the choice and goes on, and the ways
 * out of not knowing. The body holds every answer; this only fills it.
 */
export function QuestionPagesFoot({
  cardId,
  offerId,
  pages,
  collect,
  canAsk,
  hasField,
}: {
  cardId: string;
  /** The card's body as it stands; a revised one can be asked again. */
  offerId: string;
  pages: readonly FramePage[];
  collect: CollectAnswers;
  /** Whether the card's author can answer: help and new choices come from there. */
  canAsk: boolean;
  /** The card's reply field stands elsewhere on screen. */
  hasField: boolean;
}) {
  const { at, field, focus } = usePage(cardId);
  const page = at === "all" ? undefined : pages[Math.min(at, pages.length - 1)];
  const place = useRef<HTMLDivElement>(null);
  if (at === "all")
    return (
      <div className="fm-pages-row">
        <Button
          variant="ghost"
          data-card-page-back=""
          onClick={() => goToPage(cardId, pages.length - 1, true)}
        >
          {m.gameBack()}
        </Button>
        {canAsk && !field && !hasField && (
          <Button variant="ghost" data-card-page-add="" onClick={() => openField(cardId)}>
            {m.cardPagesAdd()}
          </Button>
        )}
      </div>
    );
  if (!page) return null;
  return (
    <div ref={place} className="fm-pages-foot">
      <PageAnswer
        key={page.words?.name ?? page.pick?.name ?? at}
        cardId={cardId}
        offerId={offerId}
        page={page}
        pages={pages.length}
        collect={collect}
        canAsk={canAsk}
        first={at === 0}
        focus={focus}
        place={place}
      />
    </div>
  );
}

function PageAnswer({
  cardId,
  offerId,
  page,
  pages,
  collect,
  canAsk,
  first,
  focus,
  place,
}: {
  cardId: string;
  offerId: string;
  page: FramePage;
  pages: number;
  collect: CollectAnswers;
  canAsk: boolean;
  first: boolean;
  /** A press brought this page: a question with no choices puts the keyboard in its box. */
  focus: boolean;
  place: RefObject<HTMLDivElement | null>;
}) {
  const id = useId();
  const { pick, words } = page;
  const talking = useTalking();
  // The box leads and the body follows, so a slow frame never takes a letter back.
  const [typed, setTyped] = useState(words?.value ?? "");
  const [asking, setAsking] = useState<Ask | null>(null);
  // Each is asked once, and the last one says what comes.
  const question = `${offerId} ${page.words?.name ?? page.pick?.name ?? page.title}`;
  const asked = usePage(cardId).asked[question] ?? [];
  const said = useRef(typed);
  useEffect(() => {
    // Words another window wrote arrive through the body.
    if (!words || words.value === said.current) return;
    if (place.current?.contains(document.activeElement)) return;
    said.current = words.value;
    setTyped(words.value);
  }, [words, place]);
  const type = (value: string) => {
    if (!words) return;
    said.current = value;
    setTyped(value);
    // Words past the limit stay in the box and never leave it cut.
    if (fits(value, CARD_ANSWER_TEXT_MAX))
      fillShownBodies(cardId, [{ name: words.name, values: [value], changed: true }]);
  };
  const attach = (files: AddedFile[]) => {
    void giveFiles(
      replyDestination(cardId, () => null),
      files.map(({ file }) => file),
      window.heygm.files,
    );
    // The file goes with the card's button; its name here says which question it is for.
    type([typed.trimEnd(), ...files.map(({ name }) => `[${name}]`)].filter(Boolean).join(" "));
  };
  const mine = typed.trim() !== "";
  const ready = fits(typed, CARD_ANSWER_TEXT_MAX) && !talking;
  const chosen = pick?.picked[0] ?? (mine ? undefined : pick?.suggested?.label);
  const use = () => {
    if (!ready) return;
    if (pick?.suggested && pick.picked.length === 0 && !mine)
      fillShownBodies(cardId, [
        { name: pick.name, values: [pick.suggested.value], changed: false },
      ]);
    stepPage(cardId, pages, 1, true);
  };
  const useWords = () => {
    if (!pick) return m.gameContinue();
    if (!chosen) return mine ? m.cardPagesUseMine() : m.gameContinue();
    if (mine) return m.cardPagesUseBoth();
    return chosen.length > BUTTON_WORDS ? m.cardPagesUseThis() : m.cardPagesUse({ choice: chosen });
  };
  const remote = useShellStore((s) => s.sendingReplies[cardId] === true);
  const ask = (what: Ask) => {
    setAsking(what);
    const about = { question: page.title };
    const said = what === "new" ? m.cardPagesNewAsk(about) : m.cardPagesHelpAsk(about);
    void askAuthor(cardId, said, typed, collect).then((went) => {
      setAsking(null);
      if (went) markAsked(cardId, question, what);
    });
  };
  return (
    <>
      {words && (
        <>
          <label htmlFor={id} className="fm-pages-hidden">
            {m.gameOwnLabel()}
          </label>
          <TextBox
            id={id}
            marker="card-words"
            max={CARD_ANSWER_TEXT_MAX}
            autoFocus={focus && !pick}
            hint={words.hint || m.gameOwnHint()}
            value={typed}
            onChange={type}
            onEnter={use}
            onAttach={attach}
          />
        </>
      )}
      <div className="fm-pages-row">
        <Button disabled={!ready} data-card-page-use="" onClick={use}>
          {useWords()}
        </Button>
        {canAsk && (
          <Button
            variant="ghost"
            pending={asking === "help"}
            disabled={asked.includes("help") || (remote && !asking)}
            data-card-page-help=""
            onClick={() => ask("help")}
          >
            {m.gameAskHelp()}
          </Button>
        )}
        {!first && (
          <Button
            variant="ghost"
            data-card-page-back=""
            onClick={() => stepPage(cardId, pages, -1, true)}
          >
            {m.gameBack()}
          </Button>
        )}
        <span className="fm-pages-grow" />
        <Button
          variant="ghost"
          data-card-page-rest=""
          disabled={!ready}
          onClick={() => goToPage(cardId, "all", true)}
        >
          {m.cardPagesRest()}
        </Button>
      </div>
      {canAsk && (pick || asked.length > 0) && (
        <div className="fm-pages-row">
          {pick && (
            <Button
              variant="ghost"
              size="sm"
              pending={asking === "new"}
              disabled={asked.includes("new") || (remote && !asking)}
              data-card-page-new=""
              onClick={() => ask("new")}
            >
              {m.gameOwnNew()}
            </Button>
          )}
          <span role="status" className="fm-pages-said">
            {asked.length > 0 &&
              (asked.at(-1) === "new" ? m.cardPagesNewSent() : m.cardPagesHelpSent())}
          </span>
        </div>
      )}
    </>
  );
}
