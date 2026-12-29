import type { PlayerMailView, PlayerPlaceView } from "@shared/game/playerPlaces";
import { PLAYER_KINDS, type PlayerKind, type PlayerNoteView } from "@shared/game/players";
import { formatDateTime, formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { settingsPlaceState } from "../plugins/point/settingsPlace";
import { Mark, type Tone } from "./Mark";
import { PlayerMailSetup } from "./PlayerMailSetup";
import { gatherMail, openSetup, useMailOf, usePlayerMail } from "./playerMailStore";

export const kindWords = (kind: PlayerKind): string =>
  ({
    crash: m.gameMailKindCrash,
    bug: m.gameMailKindBug,
    question: m.gameMailKindQuestion,
    wish: m.gameMailKindWish,
    praise: m.gameMailKindPraise,
  })[kind]();

const STATES: Record<PlayerPlaceView["state"], { tone: Tone; words: () => string }> = {
  ok: { tone: "done", words: () => m.gameMailStateOk() },
  new: { tone: "off", words: () => m.gameMailStateNew() },
  paused: { tone: "off", words: () => m.gameMailStatePaused() },
  "sign-in": { tone: "need", words: () => m.gameMailStateSignIn() },
  gone: { tone: "need", words: () => m.gameMailStateGone() },
  asks: { tone: "need", words: () => m.gameMailStateAsks() },
  failed: { tone: "need", words: () => m.gameMailStateFailed() },
};

/** Settings, at the connection a place reads through, or at the ones to connect. */
export const openPlaceSettings = (integration?: string): void =>
  useShellStore.setState(
    settingsPlaceState({
      section: "integrations",
      ...(integration ? { item: integration } : {}),
    }),
  );

/**
 * What the app gathers from players on New Game+ (docs/game-path.md, "Player
 * messages"): the places, how each stands, what came by kind and when. The
 * notes themselves are the rows under it (`PlayerNotes.tsx`).
 */
export function PlayerMail({
  repoId,
  notes,
}: {
  repoId: string;
  notes: readonly PlayerNoteView[];
}) {
  useMailOf(repoId);
  const { mail, error, setup } = usePlayerMail();
  return (
    <div className="fm-game-mail" data-game-mail={mail?.setup ? (mail.on ? "on" : "off") : "new"}>
      {error && (
        <p role="alert" className="fm-game-error">
          {error}
        </p>
      )}
      {setup && mail ? (
        <PlayerMailSetup mail={mail} />
      ) : mail?.setup ? (
        <Gathered mail={mail} notes={notes} />
      ) : (
        <div className="fm-game-mail-new">
          <b>{m.gameMailNewTitle()}</b>
          <p className="fm-game-small">{m.gameMailNewText()}</p>
          <Button
            variant="primary"
            disabled={!mail}
            data-game-mail-setup=""
            onClick={() => openSetup(true)}
          >
            {m.gameMailSetUp()}
          </Button>
        </div>
      )}
    </div>
  );
}

function Gathered({ mail, notes }: { mail: PlayerMailView; notes: readonly PlayerNoteView[] }) {
  const busy = usePlayerMail((s) => s.busy);
  const gathering = mail.gathering || busy;
  const open = notes.filter(({ kind, to, ended }) => kind && to === "open" && !ended);
  const count = (kind: PlayerKind) => open.filter((note) => note.kind === kind).length;
  return (
    <>
      <ul className="fm-game-mail-places" aria-label={m.gameMailPlaces()}>
        {mail.places.map((place) => (
          <PlaceRow key={place.id} place={place} repoId={mail.repoId} />
        ))}
      </ul>
      {open.length > 0 && (
        <ul
          className="fm-game-mail-counts"
          aria-label={m.gameMailCounts()}
          data-game-mail-counts=""
        >
          {PLAYER_KINDS.filter((kind) => count(kind) > 0).map((kind) => (
            <li key={kind} data-kind={kind}>
              {kindWords(kind)} <b>{formatNumber(count(kind))}</b>
            </li>
          ))}
        </ul>
      )}
      {open.length === 0 && !gathering && (
        <p className="fm-game-small" data-game-mail-empty="">
          {mail.gatheredAt ? m.gameMailEmpty() : m.gameMailNotYet()}
        </p>
      )}
      {mail.problem && !gathering && (
        <p role="alert" className="fm-game-error">
          {m.gameMailProblem({ problem: mail.problem })}
        </p>
      )}
      <div className="fm-game-mail-foot">
        <Button
          variant="secondary"
          pending={gathering}
          data-game-mail-now=""
          onClick={() => void gatherMail(mail.repoId)}
        >
          {m.gameMailNow()}
        </Button>
        <Button
          variant="ghost"
          disabled={gathering}
          data-game-mail-change=""
          onClick={() => openSetup(true)}
        >
          {m.gameMailChange()}
        </Button>
        <span className="fm-game-small" role="status">
          {gathering
            ? m.gameMailGathering()
            : [
                mail.gatheredAt && m.gameMailGathered({ when: shown(mail.gatheredAt) }),
                mail.on ? mail.next && m.gameMailNext({ when: shown(mail.next) }) : m.gameMailOff(),
              ]
                .filter(Boolean)
                .join(" ")}
        </span>
      </div>
    </>
  );
}

const shown = (at: string) =>
  formatDateTime(new Date(at), { dateStyle: "medium", timeStyle: "short" });

function PlaceRow({ place, repoId }: { place: PlayerPlaceView; repoId: string }) {
  const busy = usePlayerMail((s) => s.busy);
  const { tone, words } = STATES[place.state];
  const settings = place.state === "sign-in" || place.state === "paused";
  return (
    <li data-game-mail-place={place.kind} data-state={place.state}>
      <span className="fm-game-mail-name">{place.name}</span>
      <Mark tone={tone}>{words()}</Mark>
      {settings && (
        <Button
          variant="secondary"
          size="sm"
          aria-label={m.gameMailOpenSettingsFor({ place: place.name })}
          data-game-mail-settings=""
          onClick={() => openPlaceSettings(place.integration)}
        >
          {m.gameMailOpenSettings()}
        </Button>
      )}
      {place.problem && <small className="fm-game-small">{place.problem}</small>}
      {place.asks && (
        <fieldset className="fm-game-mail-asks" aria-label={place.name}>
          <p className="fm-game-small">{m.gameMailAsks()}</p>
          <p>{place.asks.message}</p>
          <div>
            {place.asks.options.map(({ value, label }) => (
              <Button
                key={value}
                variant="secondary"
                size="sm"
                disabled={busy}
                data-game-mail-answer={value}
                onClick={() =>
                  void gatherMail(repoId, {
                    place: place.id,
                    state: place.asks?.state ?? "",
                    choice: value,
                  })
                }
              >
                {label}
              </Button>
            ))}
          </div>
        </fieldset>
      )}
    </li>
  );
}
