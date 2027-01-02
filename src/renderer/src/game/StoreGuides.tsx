import { STORES } from "@shared/game/answers";
import type { GameView } from "@shared/game/path";
import {
  type GuidedStore,
  hasGuide,
  STORE_GUIDES,
  STORE_GUIDES_AS_OF,
  type StoreStep,
  type StoreStepId,
} from "@shared/game/storeGuides";
import { formatDate, formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { Button } from "../design";
import { changeGame, useGamePath } from "./gamePathStore";
import { storeWord } from "./gameWords";
import { Mark } from "./Mark";

const STEP_TITLES: Record<StoreStepId, () => string> = {
  account: m.gameStoreStepAccount,
  fee: m.gameStoreStepFee,
  forms: m.gameStoreStepForms,
  page: m.gameStoreStepPage,
  questions: m.gameStoreStepQuestions,
  soon: m.gameStoreStepSoon,
  upload: m.gameStoreStepUpload,
  testers: m.gameStoreStepTesters,
  check: m.gameStoreStepCheck,
  publish: m.gameStoreStepPublish,
  download: m.gameStoreStepDownload,
};

/** What one store asks in a step, where it differs from the others. */
const FACTS: Record<GuidedStore, Partial<Record<StoreStepId, () => string>>> = {
  itch: {
    page: m.gameStorePageItch,
    forms: m.gameStoreFormsItch,
    questions: m.gameStoreQuestionsItch,
    upload: m.gameStoreUploadItch,
  },
  steam: {
    fee: m.gameStoreFeeSteam,
    forms: m.gameStoreFormsSteam,
    page: m.gameStorePageSteam,
    questions: m.gameStoreQuestionsSteam,
    soon: m.gameStoreSoonSteam,
  },
  epic: {
    fee: m.gameStoreFeeEpic,
    forms: m.gameStoreFormsEpic,
    questions: m.gameStoreQuestionsEpic,
    check: m.gameStoreCheckEpic,
  },
  googlePlay: {
    fee: m.gameStoreFeeGooglePlay,
    forms: m.gameStoreFormsGooglePlay,
    page: m.gameStorePageGooglePlay,
    questions: m.gameStoreQuestionsGooglePlay,
    testers: m.gameStoreTestersGooglePlay,
  },
  website: {},
};

const CUTS: Record<GuidedStore, () => string> = {
  itch: m.gameCutItch,
  steam: m.gameCutSteam,
  epic: m.gameCutEpic,
  googlePlay: m.gameCutGooglePlay,
  website: m.gameCutWebsite,
};

/**
 * The steps in each store the person picked (docs/game-path.md, "The store
 * steps"). Each store is closed until it is pressed, so the page stays short.
 */
export function StoreGuides({ game }: { game: GameView }) {
  const { answers, own } = game.journey;
  const picked = STORES.filter((id) => answers.stores?.includes(id));
  const guided = picked.filter(hasGuide);
  if (picked.length === 0 && own.stores === undefined) return null;
  return (
    <section className="gm-store-guides" data-game-guides="">
      <h2 className="gm-game-subtitle">{m.gameGuideTitle()}</h2>
      {guided.map((store) => (
        <Guide key={store} store={store} game={game} />
      ))}
      {picked.includes("console") && <p className="gm-game-small">{m.gameGuideConsole()}</p>}
      {own.stores !== undefined && <p className="gm-game-small">{m.gameGuideOwn()}</p>}
      {guided.some((store) => store !== "website") && (
        <p className="gm-game-small">
          {m.gameGuideChecked({ date: formatDate(new Date(`${STORE_GUIDES_AS_OF}T12:00:00`)) })}
        </p>
      )}
    </section>
  );
}

function Guide({ store, game }: { store: GuidedStore; game: GameView }) {
  const { cut, cutFromNews, steps } = STORE_GUIDES[store];
  const did = game.journey.storeSteps[store] ?? [];
  const done = steps.filter(({ id }) => did.includes(id)).length;
  const name = storeWord(store);
  return (
    <details className="gm-store-guide" data-game-guide={store}>
      <summary>
        <b>{name}</b>
        <Mark tone={done === steps.length ? "done" : "off"}>
          {m.gameGuideDone({ done: formatNumber(done), total: formatNumber(steps.length) })}
        </Mark>
      </summary>
      <div className="gm-store-cut">
        <p>
          <b>{m.gameGuideCut()}</b> {CUTS[store]()}
        </p>
        {cut && (
          <OpenPage
            page={cut}
            what={`${name}, ${m.gameGuideCut()}`}
            words={cutFromNews ? m.gameGuideOpenNews() : undefined}
          />
        )}
      </div>
      <ol>
        {steps.map((step) => (
          <Step key={step.id} step={step} store={store} done={did.includes(step.id)} />
        ))}
      </ol>
    </details>
  );
}

function Step({
  step: { id, page },
  store,
  done,
}: {
  step: StoreStep;
  store: GuidedStore;
  done: boolean;
}) {
  const busy = useGamePath((s) => s.busy);
  const title = STEP_TITLES[id]();
  const fact = id === "download" ? m.gameStoreStepDownloadWhy() : FACTS[store][id]?.();
  return (
    <li data-game-store-step={id} data-done={done || undefined}>
      <label>
        <input
          type="checkbox"
          checked={done}
          // A save in flight ignores the press and keeps the keyboard where it is.
          aria-disabled={busy || undefined}
          onChange={() => {
            if (!busy) void changeGame({ storeStep: { store, step: id, done: !done } });
          }}
        />
        <span>
          <b>{title}</b>
          {fact && <small>{fact}</small>}
          {id === "forms" && <small>{m.gameStoreFormsTax()}</small>}
        </span>
      </label>
      {page && <OpenPage page={page} what={`${storeWord(store)}, ${title}`} />}
    </li>
  );
}

/** Many such buttons stand on one page, so the spoken name adds what each opens after the words it shows. */
export const OpenPage = ({
  page,
  what,
  words = m.gameGuideOpen(),
}: {
  page: string;
  what: string;
  words?: string;
}) => (
  <Button
    variant="secondary"
    size="sm"
    aria-label={`${words}: ${what}`}
    data-game-store-page={page}
    onClick={() => void window.heygm.app.openExternal(page)}
  >
    {words}
  </Button>
);
