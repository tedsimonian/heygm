import { HERE } from "@shared/deviceNames";
import type { ThisMac } from "@shared/devices";
import {
  type DictationKey,
  type DictationSettings,
  dictationKeyCap,
  dictationKeySchema,
} from "@shared/dictation";
import * as m from "@shared/i18n/messages.generated";
import { keyCapFaces, markKey } from "@shared/keyCaps";
import { modelDisplayName } from "@shared/modelDisplayName";
import { catalogServesRole } from "@shared/providers";
import type { PiModelRefView } from "@shared/quota";
import type { PresenceSettings } from "@shared/update";
import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { useShellStore } from "../app/store";
import { Button, Input, KeyCap, KeyWords, Switch } from "../design";
import { thisDesktop } from "../design/core/desktop";
import { isView } from "../devices/viewWords";
import { purgedTasksText, YOUR_PANELS_WORDS } from "./generalWords";
import { HomeUpdateRow } from "./HomeUpdateRow";
import { InfoMark } from "./InfoMark";
import { MissingModelNote, ModelGroups, modelProviderName, modelsByProvider } from "./modelGroups";
import { OffPanelList } from "./OffPanelList";
import { SettingRow } from "./settingRows";
import { HomeChannelRow, UpdateChannelRow } from "./UpdateChannelRow";
import { useSettingSave } from "./useSettingSave";
import { VersionRow } from "./VersionRow";

// Re-exported for the sections that grew up importing them from here.
export { SectionLabel, SettingRow } from "./settingRows";

/**
 * The rows of Settings that belong to no larger subject (phase 7 persisted
 * settings, D-17 presence, D-13 purge). Which page shows each is
 * `settingsLayout.ts`'s; `pages/bodies.tsx` draws them.
 */

/**
 * Whether emails, network addresses and keys show on screen
 * (docs/private-details.md). Off from the start; kept in this window's look.
 */
export function PrivateDetailsRow() {
  const shown = useShellStore((s) => s.privateDetailsShown);
  const setShown = useShellStore((s) => s.setPrivateDetailsShown);
  const error = useShellStore((s) =>
    s.appearanceError?.choice === "privateDetailsShown" ? s.appearanceError.message : null,
  );
  return (
    <SettingRow
      id="private-details"
      error={error}
      title={m.settingsGeneralPrivateDetails()}
      titleTag={<InfoMark words={m.settingsGeneralPrivateDetailsNote()} />}
      description={m.settingsGeneralPrivateDetailsDescription()}
      control={
        <Switch
          aria-label={m.settingsGeneralPrivateDetails()}
          checked={shown}
          onChange={setShown}
        />
      }
    />
  );
}

/**
 * The host-owned switch over the captain's panels (talk-to-personalize
 * Step 5): his own and, since one plugin vehicle (Phase A, A3a), the ones
 * he added. It is the ONE control that takes back the trust a panel runs
 * on: off, the core stops every one of them and the module behind it, in
 * one tick. It follows the core's push rather than its own state,
 * because a safe-mode boot writes the same row - which is why the row says
 * WHY they are off instead of reading as a setting the captain forgot.
 */
export function YourPanelsRow() {
  const save = useSettingSave(async () => (await window.heygm.settings.getPreferences()).panels);
  const panels = save.value;
  const switchRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    void save.refresh();
    try {
      return window.heygm.settings.onPreferences((preferences) => {
        save.apply(preferences.panels);
      });
    } catch {
      // Without a push the row keeps what it read; its own writes still apply.
      return undefined;
    }
  }, [save.refresh, save.apply]);

  const description =
    panels && !panels.enabled && panels.offReason === "safe-mode"
      ? YOUR_PANELS_WORDS.safeMode
      : YOUR_PANELS_WORDS.on;

  return (
    <SettingRow
      id="your-panels"
      error={save.error}
      title={YOUR_PANELS_WORDS.title}
      description={description}
      // Off, it lists every panel to remove; on, only those the organization's
      // policy blocks (docs/managed-policy.md, "Install sources").
      below={
        panels && (
          <OffPanelList focusSwitch={() => switchRef.current?.querySelector("button")?.focus()} />
        )
      }
      control={
        <div ref={switchRef}>
          <Switch
            aria-label={YOUR_PANELS_WORDS.title}
            checked={panels?.enabled ?? true}
            disabled={!panels || save.saving}
            onChange={(checked) => {
              void save.save(() => window.heygm.settings.setPanels(checked));
            }}
          />
        </div>
      }
    />
  );
}

export function firstmateModelKey(model: PiModelRefView): string {
  return `${model.provider}/${model.id}`;
}

/** Provider catalog name and model id; never the raw provider id. */
export function firstmateModelOptionLabel(
  model: PiModelRefView,
  /** The name each model's Settings row gives it, by key; its id until those rows are read. */
  names?: ReadonlyMap<string, string>,
): string {
  const label = names?.get(firstmateModelKey(model));
  const name = modelProviderName(model.provider);
  // "Claude Opus 5.5" names its provider already.
  if (label?.startsWith(`${name} `)) return label;
  return `${name} · ${label ?? model.id}`;
}

/**
 * The Firstmate picker uses the catalog's role gate; custom providers pass
 * it. A provider off for now lists no models, since the core runs none.
 */
export function firstmateModelChoices(models: readonly PiModelRefView[]): PiModelRefView[] {
  return models.filter((model) => catalogServesRole(model.provider, "firstmate"));
}

export function firstmatePinIsOffered(
  chosen: PiModelRefView | null,
  choices: readonly PiModelRefView[],
): boolean {
  if (!chosen) return true;
  const key = firstmateModelKey(chosen);
  return choices.some((model) => firstmateModelKey(model) === key);
}

/** Auto is empty string and always clears. A stranded pin stays selectable. */
export function nextFirstmateModel(
  value: string,
  chosen: PiModelRefView | null,
  choices: readonly PiModelRefView[],
): PiModelRefView | null {
  if (value === "") return null;
  const pool =
    chosen && !firstmatePinIsOffered(chosen, choices) ? [chosen, ...choices] : [...choices];
  return pool.find((model) => firstmateModelKey(model) === value) ?? null;
}

/** How wide a settings row's dropdown may grow; its look is design/controls.css. */
export const FIRSTMATE_SELECT_STYLE = {
  maxWidth: "calc(var(--space-9) * 3)",
} as const;

/** The select's value for "Another model by name…" - never a model key. */
const BY_NAME_VALUE = "\u0000by-name";

/**
 * How many older models one account may add to the list itself. An account
 * with more, such as OpenRouter's hundreds, keeps them behind the by-name
 * field, which finds them by typing.
 */
const OLDER_IN_LIST = 30;

/** An unlisted model a subscription serves, as the by-name field offers it. */
export type ByNameModel = PiModelRefView & { label: string };

/**
 * The model the by-name field names: a typed or picked `provider/id` that
 * one of the offered unlisted models answers to, else nothing. A name no
 * subscription serves is never set.
 */
export function firstmateModelByName(
  value: string,
  byName: readonly ByNameModel[],
): PiModelRefView | null {
  const key = value.trim();
  const match = byName.find((model) => firstmateModelKey(model) === key);
  return match ? { provider: match.provider, id: match.id } : null;
}

export function FirstmateModelSelect({
  chosen,
  available,
  byName = [],
  names,
  disabled = false,
  onChange,
}: {
  chosen: PiModelRefView | null;
  /** null while the model list is still loading - a pin is not judged yet. */
  available: readonly PiModelRefView[] | null;
  /**
   * What the subscriptions serve beyond the listed models (docs/model-lists
   * .md): options under their account's listed models, or by name alone for
   * an account that serves too many (`OLDER_IN_LIST`).
   */
  byName?: readonly ByNameModel[];
  /** Each model's own name by its key, once its Settings row is read. */
  names?: ReadonlyMap<string, string>;
  /** While the saved choice is unread or a change is still being saved. */
  disabled?: boolean;
  onChange: (model: PiModelRefView | null) => void;
}) {
  const [naming, setNaming] = useState(false);
  const [draft, setDraft] = useState("");
  const newest = firstmateModelChoices(available ?? []);
  const older = modelsByProvider(
    byName.filter((model) => catalogServesRole(model.provider, "firstmate")),
  );
  const choices: PiModelRefView[] = [
    ...newest,
    ...older.flatMap(({ models }) =>
      models.length > OLDER_IN_LIST ? [] : models.map(({ provider, id }) => ({ provider, id })),
    ),
  ];
  const nameable = older.flatMap(({ models }) => (models.length > OLDER_IN_LIST ? models : []));
  // "Cannot run Firstmate" is a verdict, not a loading state: until the
  // list arrives the pin renders plainly rather than flashing the label.
  const stranded = available !== null && chosen !== null && !firstmatePinIsOffered(chosen, choices);
  const pending = available === null && chosen !== null;
  // A model chosen by name is kept, so the next list read carries it; until
  // then it renders as itself rather than as a stranded pin.
  const namedPin =
    chosen !== null && !firstmatePinIsOffered(chosen, choices)
      ? nameable.some((model) => firstmateModelKey(model) === firstmateModelKey(chosen))
      : false;
  if (naming) {
    const commit = () => {
      const model = firstmateModelByName(draft, nameable);
      if (!model) return;
      onChange(model);
      setNaming(false);
      setDraft("");
    };
    return (
      <span style={{ display: "inline-flex", maxWidth: "calc(var(--space-9) * 3)", width: "100%" }}>
        <Input
          mono
          autoFocus
          aria-label={m.settingsGeneralModelByNameLabel()}
          // i18n-exempt: a code sample of a model key
          placeholder="provider/model-id"
          list="fm-firstmate-by-name"
          value={draft}
          onChange={(event) => {
            setDraft(event.target.value);
            // A pick from the list is a whole key: take it at once.
            const picked = firstmateModelByName(event.target.value, nameable);
            if (picked) {
              onChange(picked);
              setNaming(false);
              setDraft("");
            }
          }}
          onKeyDown={(event) => {
            if (event.key === "Enter") commit();
            if (event.key === "Escape") {
              event.stopPropagation();
              setNaming(false);
              setDraft("");
            }
          }}
          style={{ fontSize: "var(--text-sm)", padding: "var(--space-2) var(--space-3)" }}
        />
        <datalist id="fm-firstmate-by-name">
          {nameable.map((model) => (
            <option key={firstmateModelKey(model)} value={firstmateModelKey(model)}>
              {model.label}
            </option>
          ))}
        </datalist>
      </span>
    );
  }
  return (
    <select
      aria-label={m.settingsGeneralFirstMateModel()}
      disabled={disabled}
      value={chosen ? firstmateModelKey(chosen) : ""}
      onChange={(event) => {
        if (event.target.value === BY_NAME_VALUE) {
          setNaming(true);
          return;
        }
        onChange(nextFirstmateModel(event.target.value, chosen, choices));
      }}
      style={FIRSTMATE_SELECT_STYLE}
    >
      <option value="">{m.settingsGeneralModelAuto()}</option>
      {stranded && chosen && !namedPin ? (
        <option value={firstmateModelKey(chosen)}>
          {m.settingsGeneralModelStranded({ model: firstmateModelOptionLabel(chosen, names) })}
        </option>
      ) : null}
      {namedPin && chosen ? (
        <option value={firstmateModelKey(chosen)}>
          {firstmateModelOptionLabel(chosen, names)}
        </option>
      ) : null}
      {pending && chosen ? (
        <option value={firstmateModelKey(chosen)}>
          {firstmateModelOptionLabel(chosen, names)}
        </option>
      ) : null}
      <ModelGroups models={choices}>
        {(model) => (
          <option key={firstmateModelKey(model)} value={firstmateModelKey(model)}>
            {firstmateModelOptionLabel(model, names)}
          </option>
        )}
      </ModelGroups>
      {nameable.length > 0 ? (
        <option value={BY_NAME_VALUE}>{m.settingsGeneralModelByName()}</option>
      ) : null}
    </select>
  );
}

/**
 * Firstmate's account picker, when there is a choice, which sits beside the
 * model's in the same row (the captain, FI3-215): its select, the provider
 * it chooses within, and a refusal to show.
 */
export type FirstmateAccountSlot = {
  select: ReactNode;
  providerName: string;
  error: string | null;
};

export function firstmateSeatDescription(providerName?: string): string {
  return providerName
    ? m.settingsGeneralModelAccountDescription({ provider: providerName })
    : m.settingsGeneralModelDescription();
}

/**
 * The fixed Firstmate model (captain decision Q2): one explicit pick, with
 * a subscription-derived default the agent persists on first use - never
 * dynamic routing for the orchestrator's own turns. When there is an
 * account to choose, its picker is a second dropdown beside the model.
 */
export function FirstmateModelRow({ account }: { account?: FirstmateAccountSlot } = {}) {
  const [available, setAvailable] = useState<PiModelRefView[] | null>(null);
  const [byName, setByName] = useState<ByNameModel[]>([]);
  const [names, setNames] = useState<ReadonlyMap<string, string>>();
  // Auto is a saved choice too, so the saved value is boxed: null is "not read yet".
  const save = useSettingSave(async () => ({
    model: await window.heygm.settings.getFirstmateModel(),
  }));
  const chosen = save.value?.model ?? null;

  const readLists = useCallback(() => {
    void window.heygm.models.available().then(setAvailable);
    void window.heygm.models.slots().then((view) => {
      setNames(
        new Map(
          [...view.byName, ...view.models].map((model) => [
            firstmateModelKey(model),
            modelDisplayName(model),
          ]),
        ),
      );
      setByName(
        view.byName.map((model) => ({
          provider: model.provider,
          id: model.id,
          label: `${model.providerLabel} · ${model.label}`,
        })),
      );
    });
  }, []);

  useEffect(() => {
    const refresh = () => {
      readLists();
      void save.refresh();
    };
    refresh();
    return window.heygm.models.onChanged(refresh);
  }, [readLists, save.refresh]);

  const choose = (model: PiModelRefView | null) => {
    void save
      .save(async () => ({ model: await window.heygm.settings.setFirstmateModel(model) }))
      .then((saved) => {
        if (!saved) return;
        // A model chosen by name is kept now, so it joins the listed choices.
        readLists();
        void useShellStore.getState().loadFirstRun();
      });
  };

  const model = (
    <FirstmateModelSelect
      chosen={chosen}
      available={available}
      byName={byName}
      names={names}
      disabled={!save.value || save.saving}
      onChange={choose}
    />
  );
  const error = [save.error, account?.error].filter(Boolean).join(" ");
  return (
    <SettingRow
      id="firstmate-model"
      title={account ? m.settingsGeneralFirstMateModelAccount() : m.settingsGeneralFirstMateModel()}
      description={firstmateSeatDescription(account?.providerName)}
      error={error || null}
      below={<MissingModelNote />}
      control={
        account ? (
          // Side by side at every window width; the words beside them wrap.
          <span style={{ display: "inline-flex", gap: "var(--space-2)", flexShrink: 0 }}>
            {model}
            {account.select}
          </span>
        ) : (
          model
        )
      }
    />
  );
}

export function DictationRow() {
  const remote = useShellStore((s) => isView(s.thisMac));
  const desktop = thisDesktop();
  const key = useShellStore((s) => s.dictation?.key) ?? desktop.dictationKey;
  const cap = (each: DictationKey) => markKey(dictationKeyCap(each, desktop.keys));
  const dictation = useShellStore((s) => s.dictation);
  const picking = useShellStore((s) => s.pickingDictationKey);
  const save = useSettingSave(async () => {
    const saved = await window.heygm.settings.getDictation();
    useShellStore.getState().applyDictation(saved);
    return saved;
  });
  const write = useCallback(
    (next: DictationSettings) => {
      void save.save(async () => {
        const saved = await window.heygm.settings.setDictation(next);
        useShellStore.getState().applyDictation(saved);
        return saved;
      });
    },
    [save.save],
  );

  useEffect(() => {
    void save.refresh();
    return () => useShellStore.setState({ pickingDictationKey: false });
  }, [save.refresh]);
  useEffect(() => {
    if (!picking || !dictation) return;
    const pick = (event: KeyboardEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.key === "Escape") {
        useShellStore.setState({ pickingDictationKey: false });
        return;
      }
      const key = dictationKeySchema.safeParse(event.code);
      if (!key.success || event.repeat) return;
      useShellStore.setState({ pickingDictationKey: false });
      write({ ...dictation, key: key.data });
    };
    // Capture before the app's dictation and Escape listeners.
    window.addEventListener("keydown", pick, true);
    return () => window.removeEventListener("keydown", pick, true);
  }, [picking, dictation, write]);

  // What the button shows, which its spoken name says too: the Windows key is "Win" there.
  const keyLabel = dictationKeyCap(key, desktop.keys);
  const keyName = keyCapFaces(keyLabel, desktop.windows)[0]?.[0]?.text || keyLabel;
  const shown = picking
    ? m.settingsGeneralDictationPickingKey()
    : `${m.settingsGeneralDictationRight()} ${keyName}`;
  const holdNote =
    desktop.windows && key === "ShiftRight" ? ` ${m.settingsGeneralDictationShiftWindows()}` : "";
  const about = picking
    ? m.settingsGeneralDictationPicking({
        first: cap("AltRight"),
        second: cap("ControlRight"),
        third: cap("ShiftRight"),
        fourth: cap("MetaRight"),
        key: cap(key),
      })
    : remote
      ? m.settingsGeneralDictationOnView()
      : `${m.settingsGeneralDictationDescription({ place: HERE.this })}${holdNote}`;

  return (
    <SettingRow
      id="dictation"
      title={m.settingsGeneralDictation()}
      error={save.error}
      description={<KeyWords>{about}</KeyWords>}
      control={
        <div
          style={{ display: "flex", alignItems: "center", gap: "var(--space-3)", flexShrink: 0 }}
        >
          <Button
            variant="secondary"
            size="sm"
            aria-label={`${m.settingsGeneralDictationKey()}: ${shown}`}
            disabled={!dictation?.enabled || save.saving}
            onClick={() => useShellStore.setState({ pickingDictationKey: true })}
          >
            {picking ? (
              shown
            ) : (
              <>
                {m.settingsGeneralDictationRight()}{" "}
                <KeyCap size="sm">{dictationKeyCap(key, desktop.keys)}</KeyCap>
              </>
            )}
          </Button>
          <Switch
            aria-label={m.settingsGeneralDictation()}
            checked={dictation?.enabled ?? true}
            disabled={!dictation || save.saving}
            onChange={(enabled) => dictation && write({ ...dictation, enabled })}
          />
        </div>
      }
    />
  );
}

/**
 * Stop, beside HeyGM started by a command (docs/run.md, "Quit and
 * Stop"): quitting closes only the window, so this row is where the person
 * ends the first mate and crew. A first press arms it, as Purge does.
 */
function StopCommandRow() {
  const [armed, setArmed] = useState(false);
  const [stopping, setStopping] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const stop = () => {
    if (!armed) {
      setArmed(true);
      return;
    }
    setStopping(true);
    void window.heygm.app
      .stopCommand()
      .then((stopped) => setNote(stopped ? null : m.settingsCommandStopFailed()))
      .catch((caught: unknown) =>
        setNote(caught instanceof Error ? caught.message : String(caught)),
      )
      .finally(() => {
        setStopping(false);
        setArmed(false);
      });
  };
  return (
    <SettingRow
      id="stop-command"
      error={note}
      title={m.settingsCommandStopTitle()}
      description={m.settingsCommandStopDescription()}
      control={
        <Button
          variant={armed ? "danger" : "secondary"}
          size="sm"
          onClick={stop}
          pending={stopping}
          pendingLabel={m.settingsCommandStopping()}
        >
          {armed ? m.settingsCommandStopConfirm() : m.settingsCommandStop()}
        </Button>
      }
    />
  );
}

function HomeLoginRow({ computer }: { computer: string }) {
  const login = useSettingSave(() => window.heygm.presence.homeLogin());
  useEffect(() => {
    void login.refresh();
  }, [login.refresh]);
  const platform = login.value?.platform;
  const change = (enabled: boolean) =>
    login.save(async () => {
      const actual = await window.heygm.presence.setHomeLogin(enabled).catch(() => null);
      if (actual?.startAtLogin !== enabled) throw new Error(m.settingsSaveFailed());
      return actual;
    });
  return (
    <SettingRow
      id="start-at-login"
      title={m.settingsGeneralStartAtLogin()}
      description={
        <>
          {m.settingsHomeLogin({ computer })}
          {platform === "darwin" && <div>{m.settingsHomeLoginMac()}</div>}
          {platform === "linux" && <div>{m.settingsHomeLoginLinux()}</div>}
        </>
      }
      error={login.error}
      control={
        <Switch
          aria-label={m.settingsGeneralStartAtLogin()}
          checked={login.value?.startAtLogin ?? false}
          disabled={!login.value || login.saving}
          onChange={(enabled) => void change(enabled)}
        />
      }
    />
  );
}

/** Beside a command that runs (`ThisMac.byCommand`), quitting closes only the window. */
function runsByCommand(thisMac: ThisMac | null): boolean {
  return thisMac?.role === "home" && thisMac.byCommand === true && !thisMac.command;
}

/** Stop, offered only beside a command that runs. */
export function StopRow() {
  const thisMac = useShellStore((s) => s.thisMac);
  return runsByCommand(thisMac) ? <StopCommandRow /> : null;
}

/** One of the switches main keeps with the system (D-17): Start at login, or the Dock. */
function PresenceRow({
  field,
  title,
  description,
  before,
}: {
  field: keyof PresenceSettings;
  title: string;
  description: string | null;
  /** What it reads as until main answers. */
  before: boolean;
}) {
  const save = useSettingSave(() => window.heygm.presence.get());
  useEffect(() => {
    void save.refresh();
  }, [save.refresh]);
  return (
    <SettingRow
      id={"start-at-login"}
      error={save.error}
      title={title}
      description={description}
      control={
        <Switch
          aria-label={title}
          checked={save.value?.[field] ?? before}
          disabled={!save.value || save.saving}
          onChange={(checked) =>
            void save.save(async () => {
              // The other switch may have changed since this row read both,
              // so only this one's value is ever this row's to write.
              const current = await window.heygm.presence.get();
              return window.heygm.presence.set({ ...current, [field]: checked });
            })
          }
        />
      }
    />
  );
}

/**
 * Start at login. Beside a command that runs it starts the GM; on a computer
 * that controls another's GM it is that computer's.
 */
export function StartAtLoginRow() {
  const thisMac = useShellStore((s) => s.thisMac);
  if (isView(thisMac))
    return thisMac.homeSettings ? <HomeLoginRow computer={thisMac.name} /> : null;
  return (
    <PresenceRow
      field="startAtLogin"
      title={m.settingsGeneralStartAtLogin()}
      description={
        runsByCommand(thisMac) ? m.settingsCommandStartAtLogin() : m.settingsStartAtLoginAbout()
      }
      before={false}
    />
  );
}

export function NotificationsRow() {
  const save = useSettingSave(() => window.heygm.settings.getNotifications());
  useEffect(() => {
    void save.refresh();
  }, [save.refresh]);
  return (
    <SettingRow
      id="notifications"
      error={save.error}
      title={m.settingsGeneralNotify()}
      titleTag={<InfoMark words={m.settingsGeneralNotifyDescription()} />}
      description={null}
      control={
        <Switch
          aria-label={m.settingsGeneralNotify()}
          checked={save.value ?? true}
          disabled={save.value === null || save.saving}
          onChange={(enabled) =>
            void save.save(() => window.heygm.settings.setNotifications(enabled))
          }
        />
      }
    />
  );
}

export function PurgeRow() {
  const [armed, setArmed] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [purging, setPurging] = useState(false);
  const inFlight = useRef(false);
  // Knowledge, where this build keeps it, goes with a purge: the row says so
  // before the first click (docs/knowledge.md).
  const [takesKnowledge, setTakesKnowledge] = useState(false);
  useEffect(() => {
    let live = true;
    void window.heygm.retention
      .scope()
      .then(({ knowledge }) => live && setTakesKnowledge(knowledge))
      .catch(() => {});
    return () => {
      live = false;
    };
  }, []);
  const purge = () => {
    if (inFlight.current) return;
    if (!armed) {
      setArmed(true);
      return;
    }
    inFlight.current = true;
    setPurging(true);
    setNote(null);
    void window.heygm.retention
      .purge()
      .then(({ purgedTasks }) => setNote(purgedTasksText(purgedTasks)))
      .catch((caught) => setNote(caught instanceof Error ? caught.message : String(caught)))
      .finally(() => {
        inFlight.current = false;
        setPurging(false);
        setArmed(false);
      });
  };
  return (
    <SettingRow
      id="purge-task-data"
      title={m.settingsGeneralPurge()}
      description={
        note ??
        (takesKnowledge
          ? m.settingsGeneralPurgeDescriptionKnowledge()
          : m.settingsGeneralPurgeDescription())
      }
      control={
        // Only the armed press starts a purge, so only Confirm purge keeps
        // room for Purging...: at rest that hidden room would centre
        // Purge left of every other row's control on the right edge.
        <Button
          variant="danger"
          onClick={purge}
          pending={armed ? purging : undefined}
          pendingLabel={m.settingsGeneralPurging()}
        >
          {armed ? m.settingsGeneralPurgeConfirm() : m.settingsGeneralPurgeButton()}
        </Button>
      }
    />
  );
}

/** The version, its updates and which ones arrive: an inner page of Basics. */
export function VersionPage() {
  const thisMac = useShellStore((s) => s.thisMac);
  // On a computer that controls another, the GM's computer's update leads,
  // and this computer only follows its version (INF-14651's plan).
  if (isView(thisMac) && thisMac.homeUpdates)
    return (
      <div data-settings-rows="">
        <HomeUpdateRow mac={thisMac} checks={thisMac.homeUpdateChecks === true} />
        <HomeChannelRow
          mac={thisMac}
          changes={thisMac.homeUpdateChecks === true && thisMac.readOnly === null}
        />
        {/* A GM's computer from before followers were named: this computer's
            own row says how it follows, never past that computer. */}
        {thisMac.homeUpdateChecks !== true && <VersionRow />}
      </div>
    );
  return (
    <div data-settings-rows="">
      <VersionRow />
      <UpdateChannelRow />
    </div>
  );
}
