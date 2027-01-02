import { STORES } from "@shared/game/answers";
import type { GameView } from "@shared/game/path";
import { type GuidedStore, hasGuide } from "@shared/game/storeGuides";
import { STORE_UPDATES, STORE_UPDATES_AS_OF, type UpdateStepId } from "@shared/game/storeUpdates";
import { formatDate } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { storeWord } from "./gameWords";
import { OpenPage } from "./StoreGuides";

const TITLES: Record<UpdateStepId, () => string> = {
  try: m.gameUpdateTry,
  send: m.gameUpdateSend,
  notes: m.gameUpdateNotes,
  back: m.gameUpdateBack,
};

const FACTS: Record<GuidedStore, Partial<Record<UpdateStepId, () => string>>> = {
  itch: {
    try: m.gameUpdateTryFile,
    send: m.gameUpdateSendItch,
    notes: m.gameUpdateNotesItch,
    back: m.gameUpdateBackItch,
  },
  steam: {
    try: m.gameUpdateTrySteam,
    send: m.gameUpdateSendSteam,
    notes: m.gameUpdateNotesSteam,
    back: m.gameUpdateBackSteam,
  },
  epic: {
    try: m.gameUpdateTryFile,
    send: m.gameUpdateSendEpic,
    back: m.gameUpdateBackEpic,
  },
  googlePlay: {
    try: m.gameUpdateTryGooglePlay,
    send: m.gameUpdateSendGooglePlay,
    notes: m.gameUpdateNotesGooglePlay,
    back: m.gameUpdateBackGooglePlay,
  },
  website: {
    try: m.gameUpdateTryFile,
    send: m.gameUpdateSendWebsite,
    notes: m.gameUpdateNotesWebsite,
    back: m.gameUpdateBackWebsite,
  },
};

/**
 * How an update reaches each store the person picked, and the way back from a
 * bad one (docs/game-path.md, "An update in each store"). Nothing is ticked,
 * because every update goes through the same steps.
 */
export function StoreUpdates({ game }: { game: GameView }) {
  const { answers, own } = game.journey;
  const picked = STORES.filter((id) => answers.stores?.includes(id));
  const guided = picked.filter(hasGuide);
  if (picked.length === 0 && own.stores === undefined) return null;
  return (
    <section className="fm-store-guides" data-game-updates="">
      <h2 className="fm-game-subtitle">{m.gameUpdateTitle()}</h2>
      {guided.length > 0 && <p className="fm-game-small">{m.gameUpdateFirst()}</p>}
      {guided.map((store) => (
        <details key={store} className="fm-store-guide" data-game-update={store}>
          <summary>
            <b>{storeWord(store)}</b>
          </summary>
          <ol>
            {STORE_UPDATES[store].map(({ id, page }) => (
              <li key={id} data-game-update-step={id}>
                <div>
                  <b>{TITLES[id]()}</b>
                  <small>{FACTS[store][id]?.()}</small>
                  {/* Google Play takes nobody back to the older version, so their saves stay with the new one. */}
                  {id === "back" && store !== "googlePlay" && (
                    <small>{m.gameUpdateBackSaves()}</small>
                  )}
                </div>
                {page && <OpenPage page={page} what={`${storeWord(store)}, ${TITLES[id]()}`} />}
              </li>
            ))}
          </ol>
        </details>
      ))}
      {picked.includes("console") && <p className="fm-game-small">{m.gameUpdateConsole()}</p>}
      {own.stores !== undefined && <p className="fm-game-small">{m.gameGuideOwn()}</p>}
      {guided.some((store) => store !== "website") && (
        <p className="fm-game-small">
          {m.gameUpdateChecked({ date: formatDate(new Date(`${STORE_UPDATES_AS_OF}T12:00:00`)) })}
        </p>
      )}
    </section>
  );
}
