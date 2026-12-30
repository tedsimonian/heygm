import {
  connectionsFor,
  PLACE_FIELDS,
  PLAYER_GATHERS,
  PLAYER_PLACE_NAMES,
  PLAYER_PLACES_MAX,
  type PlayerGathers,
  type PlayerMailView,
  type PlayerPlace,
  type PlayerPlaceKind,
} from "@shared/game/playerPlaces";
import { PLAYER_TOOLS } from "@shared/gameTools";
import { formatTime } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { IntegrationsView, IntegrationView } from "@shared/integrations";
import { useEffect, useId, useState } from "react";
import { Button, Input } from "../design";
import { DiscordSetup } from "../settings/DiscordSetup";
import { McpAddForm, type McpFormPreset, McpSignInWait } from "../settings/McpAddForm";
import { SlackSetup } from "../settings/SlackSetup";
import { openPlaceSettings } from "./PlayerMail";
import { openSetup, saveMail, usePlayerMail } from "./playerMailStore";

const GROUPS: { title: () => string; kinds: PlayerPlaceKind[] }[] = [
  { title: () => m.gameMailTalk(), kinds: ["discord", "slack", "gmail", "steam"] },
  { title: () => m.gameMailCrashes(), kinds: ["sentry", "bugsplat", "crashlytics", "tool"] },
];
const ABOUT: Record<PlayerPlaceKind, () => string> = {
  discord: () => m.gameMailAboutDiscord(),
  slack: () => m.gameMailAboutSlack(),
  gmail: () => m.gameMailAboutGmail(),
  steam: () => m.gameMailAboutSteam(),
  sentry: () => m.gameMailAboutSentry(),
  bugsplat: () => m.gameMailAboutBugSplat(),
  crashlytics: () => m.gameMailAboutCrashlytics(),
  tool: () => m.gameMailAboutTool(),
};
/** What each field asks for, with an example where it stands empty. */
const FIELDS: Record<string, { label: () => string; example?: string }> = {
  "discord.channel": {
    label: () => m.gameMailFieldDiscord(),
    example: "https://discord.com/channels/…",
  },
  "slack.channel": { label: () => m.gameMailFieldSlack(), example: "C0123ABCD" },
  // i18n-exempt: Gmail's own search words
  "gmail.search": { label: () => m.gameMailFieldGmail(), example: "to:help@example.com" },
  "steam.app": {
    label: () => m.gameMailFieldSteam(),
    example: "https://store.steampowered.com/app/…",
  },
  "sentry.organization": { label: () => m.gameMailFieldOrganization() },
  "sentry.project": { label: () => m.gameMailFieldProject() },
  "bugsplat.database": { label: () => m.gameMailFieldDatabase() },
  "crashlytics.app": { label: () => m.gameMailFieldFirebase(), example: "1:1234567890:android:…" },
  "tool.read": { label: () => m.gameMailFieldRead() },
  "tool.input": { label: () => m.gameMailFieldInput(), example: "{}" },
};
const OFTEN: Record<PlayerGathers, () => string> = {
  daily: () => m.gameMailDaily(),
  twice: () => m.gameMailTwice(),
  weekly: () => m.gameMailWeekly(),
};

const HOURS = Array.from({ length: 24 }, (_, hour) => hour);

const nameOf = (kind: PlayerPlaceKind) =>
  kind === "tool"
    ? m.settingsPlayerPlacesOther()
    : kind === "steam"
      ? m.gameMailSteam()
      : PLAYER_PLACE_NAMES[kind];

const filled = (place: PlayerPlace) =>
  PLACE_FIELDS[place.kind].every(({ name, needed }) => !needed || place.where[name]?.trim());

/**
 * Where a game's player messages come from and how often (docs/game-path.md,
 * "Player messages"). A place not connected yet connects here, in the same
 * forms as Settings; Google's setup is longer, so it opens there.
 */
export function PlayerMailSetup({ mail }: { mail: PlayerMailView }) {
  const ids = useId();
  const busy = usePlayerMail((s) => s.busy);
  const [places, setPlaces] = useState<PlayerPlace[]>(() => mail.setup?.places ?? []);
  const [often, setOften] = useState<PlayerGathers>(mail.setup?.often ?? "daily");
  const [hour, setHour] = useState(mail.setup?.hour ?? 9);
  const [rows, setRows] = useState<IntegrationsView | null>(null);
  const [connecting, setConnecting] = useState<PlayerPlaceKind | null>(null);
  useEffect(() => {
    let here = true;
    void window.heygm.integrations.list().then(
      (view) => here && setRows(view),
      () => undefined,
    );
    const off = window.heygm.integrations.onChange((view) => setRows(view));
    return () => {
      here = false;
      off();
    };
  }, []);
  const add = (kind: PlayerPlaceKind, integration?: string) =>
    setPlaces((now) => [
      ...now,
      {
        id: crypto.randomUUID().slice(0, 8),
        kind,
        ...(integration ? { integration } : {}),
        where: {},
      },
    ]);
  const change = (id: string, to: Partial<PlayerPlace>) =>
    setPlaces((now) => now.map((place) => (place.id === id ? { ...place, ...to } : place)));
  const ready = places.length > 0 && places.every(filled);
  const save = () => {
    if (!ready) return;
    void saveMail(mail.repoId, {
      places: places.map(({ id, kind, integration, where }) => ({
        id,
        kind,
        ...(integration ? { integration } : {}),
        where: Object.fromEntries(
          Object.entries(where)
            .map(([name, value]) => [name, value.trim()])
            .filter(([, value]) => value),
        ),
      })),
      often,
      hour,
    });
  };
  return (
    // A place connects through a form of its own in here, so the sheet itself is none.
    <section
      className="fm-game-mail-sheet"
      aria-labelledby={`${ids}-title`}
      data-game-mail-sheet=""
    >
      <h3 id={`${ids}-title`} className="fm-game-subtitle">
        {m.gameMailSheetTitle()}
      </h3>
      <p className="fm-game-small">{m.gameMailPromise()}</p>
      {GROUPS.map(({ title, kinds }) => (
        <section key={kinds[0]} aria-label={title()}>
          <h4 className="fm-game-label">{title()}</h4>
          <ul className="fm-game-mail-sources">
            {kinds.map((kind) => (
              <Source
                key={kind}
                kind={kind}
                rows={connectionsFor(kind, rows?.integrations ?? [])}
                view={rows}
                places={places.filter((place) => place.kind === kind)}
                full={places.length >= PLAYER_PLACES_MAX}
                connecting={connecting === kind}
                onConnecting={(open) => setConnecting(open ? kind : null)}
                onAdd={(integration) => add(kind, integration)}
                onChange={change}
                onRemove={(id) => setPlaces((now) => now.filter((place) => place.id !== id))}
                onView={setRows}
              />
            ))}
          </ul>
        </section>
      ))}
      <div className="fm-game-mail-when">
        <label htmlFor={`${ids}-often`}>{m.gameMailOften()}</label>
        <select
          id={`${ids}-often`}
          value={often}
          onChange={({ target }) =>
            setOften(PLAYER_GATHERS.find((one) => one === target.value) ?? "daily")
          }
        >
          {PLAYER_GATHERS.map((one) => (
            <option key={one} value={one}>
              {OFTEN[one]()}
            </option>
          ))}
        </select>
        <label htmlFor={`${ids}-hour`}>{m.gameMailHour()}</label>
        <select
          id={`${ids}-hour`}
          value={hour}
          onChange={({ target }) => setHour(Number(target.value))}
        >
          {HOURS.map((one) => (
            <option key={one} value={one}>
              {formatTime(new Date(2026, 0, 5, one), { hour: "numeric", minute: "2-digit" })}
            </option>
          ))}
        </select>
      </div>
      <p className="fm-game-small">{m.gameMailCost()}</p>
      <div className="fm-game-mail-foot">
        <Button pending={busy} disabled={!ready} data-game-mail-save="" onClick={save}>
          {m.gameMailSave()}
        </Button>
        <Button variant="ghost" disabled={busy} onClick={() => openSetup(false)}>
          {m.gameMailCancel()}
        </Button>
        {mail.setup && (
          <Button
            variant="ghost"
            disabled={busy}
            data-game-mail-stop=""
            onClick={() => void saveMail(mail.repoId, null)}
          >
            {m.gameMailStop()}
          </Button>
        )}
      </div>
    </section>
  );
}

function Source({
  kind,
  rows,
  view,
  places,
  full,
  connecting,
  onConnecting,
  onAdd,
  onChange,
  onRemove,
  onView,
}: {
  kind: PlayerPlaceKind;
  rows: IntegrationView[];
  view: IntegrationsView | null;
  places: PlayerPlace[];
  full: boolean;
  connecting: boolean;
  onConnecting: (open: boolean) => void;
  onAdd: (integration?: string) => void;
  onChange: (id: string, to: Partial<PlayerPlace>) => void;
  onRemove: (id: string) => void;
  onView: (view: IntegrationsView) => void;
}) {
  const name = nameOf(kind);
  const connected = kind === "steam" || rows.length > 0;
  return (
    <li data-game-mail-source={kind}>
      <div className="fm-game-mail-source">
        <span>
          <b>{name}</b>
          <small className="fm-game-small">{ABOUT[kind]()}</small>
        </span>
        {!connecting && (
          <Button
            variant="secondary"
            size="sm"
            disabled={full || !view}
            aria-label={
              connected ? m.gameMailAddFor({ place: name }) : m.gameMailConnectFor({ place: name })
            }
            data-game-mail-add={kind}
            onClick={() => {
              if (connected) onAdd(rows[0]?.id);
              else if (kind === "gmail") openPlaceSettings();
              else onConnecting(true);
            }}
          >
            {connected ? m.gameMailAdd() : m.gameMailConnect()}
          </Button>
        )}
      </div>
      {connecting && (
        <Connect
          kind={kind}
          view={view}
          onView={onView}
          onAdded={(id) => {
            onConnecting(false);
            onAdd(id);
          }}
          onCancel={() => onConnecting(false)}
        />
      )}
      {places.map((place) => (
        <PlaceFields
          key={place.id}
          place={place}
          rows={rows}
          onChange={(to) => onChange(place.id, to)}
          onRemove={() => onRemove(place.id)}
        />
      ))}
    </li>
  );
}

function PlaceFields({
  place,
  rows,
  onChange,
  onRemove,
}: {
  place: PlayerPlace;
  rows: IntegrationView[];
  onChange: (to: Partial<PlayerPlace>) => void;
  onRemove: () => void;
}) {
  const ids = useId();
  const row = rows.find(({ id }) => id === place.integration);
  const reads = (row?.actions ?? []).filter(({ effect }) => effect === "reads");
  const put = (name: string, value: string) =>
    onChange({ where: { ...place.where, [name]: value } });
  return (
    <div className="fm-game-mail-fields" data-game-mail-fields={place.kind}>
      {rows.length > 1 && (
        <div>
          <label htmlFor={`${ids}-row`}>{m.gameMailAccount()}</label>
          <select
            id={`${ids}-row`}
            value={place.integration}
            onChange={({ target }) => onChange({ integration: target.value })}
          >
            {rows.map(({ id, name, account }) => (
              <option key={id} value={id}>
                {account ? `${name} (${account})` : name}
              </option>
            ))}
          </select>
        </div>
      )}
      {PLACE_FIELDS[place.kind].map(({ name, needed }) => {
        const field = FIELDS[`${place.kind}.${name}`];
        const id = `${ids}-${name}`;
        return (
          <div key={name}>
            <label htmlFor={id}>
              {field?.label()}
              {!needed && ` ${m.gameMailOptional()}`}
            </label>
            {place.kind === "tool" && name === "read" ? (
              <select
                id={id}
                value={place.where.read ?? ""}
                onChange={({ target }) => put(name, target.value)}
              >
                <option value="">{m.gameMailPickRead()}</option>
                {reads.map((action) => (
                  <option key={action.name} value={action.name}>
                    {action.label}
                  </option>
                ))}
              </select>
            ) : (
              <Input
                id={id}
                value={place.where[name] ?? ""}
                placeholder={field?.example}
                onChange={({ target }) => put(name, target.value)}
              />
            )}
          </div>
        );
      })}
      <Button
        variant="ghost"
        size="sm"
        aria-label={m.gameMailRemoveFor({ place: nameOf(place.kind) })}
        data-game-mail-remove=""
        onClick={onRemove}
      >
        {m.gameMailRemove()}
      </Button>
    </div>
  );
}

/** The form that connects a place, the same one Settings opens for it. */
function Connect({
  kind,
  view,
  onView,
  onAdded,
  onCancel,
}: {
  kind: PlayerPlaceKind;
  view: IntegrationsView | null;
  onView: (view: IntegrationsView) => void;
  onAdded: (id: string) => void;
  onCancel: () => void;
}) {
  const [waits, setWaits] = useState(false);
  const [bot, setBot] = useState<string | null>(null);
  const shown = view?.signingIn;
  const attempt = shown?.attempt ? { attempt: shown.attempt } : undefined;
  const waiting = waits && shown && (
    <McpSignInWait
      signingIn={shown}
      onAgain={() => void window.heygm.integrations.openSignInPage(attempt).then(onView)}
      onCancel={() => void window.heygm.integrations.cancelSignIn(attempt).then(onView)}
    />
  );
  if (kind === "discord")
    return (
      <DiscordSetup
        connected={view?.integrations.find(({ id }) => id === bot)}
        onAdded={(id, next) => {
          onView(next);
          setBot(id);
        }}
        onView={onView}
        onDone={() => (bot ? onAdded(bot) : onCancel())}
      />
    );
  const form = {
    attempts: true,
    waiting,
    onSigningIn: (on: unknown) => setWaits(on !== null),
    onAdded,
    onCancel,
  };
  if (kind === "slack") return <SlackSetup name={undefined} {...form} />;
  return <McpAddForm preset={presetOf(kind)} ownApps {...form} />;
}

function presetOf(kind: PlayerPlaceKind): McpFormPreset | null {
  const tool = PLAYER_TOOLS.find(({ id }) => id === kind);
  return (
    (tool && {
      server: { name: tool.name, runs: tool.runs },
      go: tool.setup === "connect",
      tool,
    }) ??
    null
  );
}
