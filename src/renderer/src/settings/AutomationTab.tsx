import type { AutomationList, AutomationRule } from "@shared/automation";
import {
  automationDateWords,
  automationLooksFailingWords,
  automationNextShort,
  automationRuleTitle,
  automationStateTone,
  automationStateWords,
  automationWhenWords,
  automationZoneOf,
} from "@shared/automationWords";
import * as m from "@shared/i18n/messages.generated";
import type { ProjectView } from "@shared/tasks";
import type React from "react";
import {
  type KeyboardEvent,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
} from "react";
import { useCommandKeys } from "../app/keyHints";
import { useShellStore } from "../app/store";
import { Button, Input, StatusDot, Switch } from "../design";
import { focusWithRing } from "../design/focus";
import { appReadExecutor } from "../plugins/reads/appExecutor";
import { AutomationHistory } from "./AutomationHistory";
import { AutomationNotes } from "./AutomationNotes";
import { AutomationSetup } from "./AutomationSetup";
import { messageOf } from "./automationParts";
import { unsavedOf } from "./automationUnsaved";
import {
  AUTOMATION_SHEET_WORDS,
  automationRunbookName,
  automationRunbookNote,
  automationStoppedNote,
  automationStoppedWhen,
  blankForm,
  formOf,
} from "./automationWords";
import { KEPT_ITEM_PREFIX, KeptRunning } from "./KeptRunning";
import { SettingError } from "./settingRows";
import "./automation.css";

/** A list longer than this gets its own search. */
const FIND_FROM = 6;

/** The parts of a saved automation's page past its header, one at a time. */
type Part = "setup" | "history" | "notes";
const PARTS: readonly Part[] = ["setup", "history", "notes"];

/**
 * Settings → Automatic jobs (docs/automation.md): the schedules the GM runs,
 * as rules. It opens on the list, each with its switch; a job's name opens
 * its page in the list's place: its state in the header, then Setup, History
 * and Notes in tabs (docs/automation.md, "The automation's page"). The same rules are made
 * by asking Firstmate, and the Automation panel opens a rule's page here
 * (`settingsItem`). A computer that controls Firstmate on another shows and
 * changes the same rules, which run over there.
 */
export function AutomationTab() {
  const [rules, setRules] = useState<AutomationRule[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [search, setSearch] = useState("");
  const [selected, setSelected] = useState<string | "new" | null>(null);
  // The tab shown, kept here so a pause or a save, which draws the page anew, keeps it.
  const [part, setPart] = useState<Part>("setup");
  const [error, setError] = useState<string | null>(null);
  const [projects, setProjects] = useState<ProjectView[]>([]);
  const arrival = useShellStore((s) =>
    s.settingsItem?.section === "automation" ? s.settingsItem.item : null,
  );
  const sheetRef = useRef<HTMLDivElement>(null);
  const [focusSheet, setFocusSheet] = useState(0);

  useEffect(
    () =>
      appReadExecutor().subscribe(
        "automation.list",
        {},
        {
          onValue: (value) => {
            const list = value as AutomationList;
            setFailed(list.state === "unavailable");
            // Unreadable is not empty: the rules as last read stay.
            if (list.state === "ready" || list.rules.length > 0) setRules(list.rules);
          },
          onError: () => setFailed(true),
        },
      ),
    [],
  );
  useEffect(
    () =>
      appReadExecutor().subscribe(
        "projects.list",
        {},
        {
          onValue: (value) =>
            setProjects((value as ProjectView[]).filter((project) => !project.archived)),
          onError: () => {},
        },
      ),
    [],
  );

  const select = useCallback((id: string | "new" | null) => {
    setError(null);
    setPart("setup");
    setSelected(id);
    // The row or button pressed is gone, so the keyboard goes to the page's first question.
    if (id !== null) setFocusSheet((count) => count + 1);
  }, []);

  // A rule a panel row opened: select it once the list holds it, and put
  // the keyboard in its Setup.
  useEffect(() => {
    // A kept job's row is Kept running's to open.
    if (arrival === null || rules === null || arrival.startsWith(KEPT_ITEM_PREFIX)) return;
    useShellStore.getState().clearSettingsItem();
    if (!rules.some((rule) => rule.id === arrival)) return;
    setSearch("");
    select(arrival);
  }, [arrival, rules, select]);
  useEffect(() => {
    if (focusSheet === 0) return;
    const first = sheetRef.current?.querySelector<HTMLElement>("input, select, textarea");
    if (first) focusWithRing(first);
  }, [focusSheet]);

  const shown = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return (rules ?? []).filter(
      (rule) =>
        !needle ||
        `${rule.name ?? ""} ${rule.prompt}`.toLowerCase().includes(needle) ||
        automationWhenWords(rule.spec, rule.when).toLowerCase().includes(needle),
    );
  }, [rules, search]);
  const current = rules?.find((rule) => rule.id === selected);
  const running = (rules ?? []).some((rule) => rule.state === "enabled");

  // A save, a turn on or a pause draws the page anew, and the button pressed with it: the keyboard
  // goes to the job's own switch, else its first question.
  const drawn = current ? `${current.id}-${current.revision}-${current.state}` : null;
  useEffect(() => {
    if (drawn === null || document.activeElement !== document.body) return;
    const target =
      sheetRef.current?.querySelector<HTMLElement>("[data-automation-toggle]") ??
      sheetRef.current?.querySelector<HTMLElement>("input, select, textarea");
    if (target) focusWithRing(target);
  }, [drawn]);

  const pauseAllKeys = useCommandKeys("automation.pause-all");
  const pauseAll = () => {
    setError(null);
    window.heygm.automation.pauseAll().catch((caught) => setError(messageOf(caught)));
  };

  const page = selected === "new" || current !== undefined;
  // Leaving a job's page puts the keyboard on its row, once the list holds it, or on Add a job.
  const list = useRef<HTMLDivElement>(null);
  const [landOn, setLandOn] = useState<string | "new" | null>(null);
  const leave = (to: string | "new") => {
    select(null);
    setLandOn(to);
  };
  useEffect(() => {
    if (page || landOn === null || !list.current) return;
    const target =
      landOn === "new"
        ? list.current.querySelector<HTMLElement>("[data-automation-new]")
        : [...list.current.querySelectorAll<HTMLElement>("[data-automation-row]")]
            .find((row) => row.dataset.automationRow === landOn)
            ?.querySelector("button");
    if (!target || (landOn !== "new" && !rules?.some((rule) => rule.id === landOn))) return;
    focusWithRing(target);
    setLandOn(null);
  }, [page, landOn, rules]);

  if (page)
    return (
      <div data-automation ref={sheetRef} className="fm-jobs">
        <Button
          variant="ghost"
          data-automation-back=""
          style={{ alignSelf: "flex-start" }}
          onClick={() => leave(selected ?? "new")}
        >
          {m.settingsAutomationBackToList()}
        </Button>
        <SettingError error={error} />
        {current ? (
          <Sheet
            key={drawn}
            rule={current}
            projects={projects}
            part={part}
            onPart={setPart}
            onSaved={(rule) => setSelected(rule.id)}
            onDeleted={() => leave("new")}
          />
        ) : (
          <Sheet
            key="new"
            rule={undefined}
            projects={projects}
            part="setup"
            onPart={setPart}
            onSaved={(rule) => leave(rule.id)}
            onDeleted={() => leave("new")}
          />
        )}
      </div>
    );

  return (
    <div data-automation ref={list} className="fm-jobs">
      <div className="fm-jobs-head">
        <p>{m.settingsAutomationDescription()}</p>
        <Button variant="secondary" onClick={() => select("new")} data-automation-new>
          {unsavedOf() ? m.settingsAutomationGoOn() : m.settingsAutomationNew()}
        </Button>
      </div>
      <SettingError error={error} />
      {failed && <SettingError error={m.settingsAutomationUnreadable()} />}
      {(rules?.length ?? 0) > FIND_FROM && (
        <Input
          aria-label={m.settingsAutomationSearch()}
          placeholder={m.settingsAutomationSearch()}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      )}
      {shown.length > 0 && (
        <ul aria-label={m.settingsAutomationList()} className="fm-jobs-list">
          {shown.map((rule) => (
            <Job key={rule.id} rule={rule} onOpen={() => select(rule.id)} onError={setError} />
          ))}
        </ul>
      )}
      {rules !== null && rules.length === 0 && (
        <p className="fm-jobs-none">{m.settingsAutomationEmpty()}</p>
      )}
      {rules !== null && rules.length > 0 && shown.length === 0 && (
        <p className="fm-jobs-none">{m.settingsAutomationNoMatch()}</p>
      )}
      {(rules?.length ?? 0) > 1 && (
        <Button
          variant="ghost"
          disabled={!running}
          onClick={pauseAll}
          {...pauseAllKeys}
          data-automation-pause-all
          style={{ alignSelf: "flex-start" }}
        >
          {m.settingsAutomationPauseAll()}
        </Button>
      )}
      <KeptRunning />
    </div>
  );
}

/**
 * One job in the list: its name and when it runs open its page, and its
 * switch turns it on or off. A draft is turned on from its own page, where
 * its first dates and cost are read, and one that ran for good has no switch.
 */
function Job({
  rule,
  onOpen,
  onError,
}: {
  rule: AutomationRule;
  onOpen: () => void;
  onError: (error: string | null) => void;
}) {
  const [busy, setBusy] = useState(false);
  const on = rule.state === "enabled";
  const title = automationRuleTitle(rule);
  const next = automationNextShort(rule);
  const flip = () => {
    if (rule.state === "draft") {
      onOpen();
      return;
    }
    setBusy(true);
    onError(null);
    window.heygm.automation
      .setState(rule.id, on ? "pause" : "resume")
      .catch((caught) => onError(messageOf(caught)))
      .finally(() => setBusy(false));
  };
  return (
    <li data-automation-row={rule.id}>
      <button type="button" className="fm-job" onClick={onOpen}>
        <b>{title}</b>
        <small>
          {rule.stopped ? automationStoppedWhen(rule) : automationWhenWords(rule.spec, rule.when)}
          {on && !rule.failing && next && (
            <>
              {" · "}
              {m.settingsAutomationNextRun()} <span>{next}</span>
            </>
          )}
          {!on && ` · ${automationStateWords(rule)}`}
        </small>
        {unsavedOf(rule) && <small data-unsaved="">{m.settingsAutomationUnsaved()}</small>}
        {rule.failing && <small data-bad="">{automationStateWords(rule)}</small>}
        {rule.runbook && (
          <small>
            {m.settingsAutomationComesWith({ runbook: automationRunbookName(rule.runbook) })}
          </small>
        )}
      </button>
      {rule.state !== "completed" && (
        <Switch checked={on} disabled={busy} aria-label={title} onChange={flip} />
      )}
    </li>
  );
}

const PART_WORDS: Record<Part, () => string> = {
  setup: () => m.settingsAutomationSetup(),
  history: () => m.settingsAutomationHistory(),
  notes: () => m.settingsAutomationNotes(),
};

/**
 * One automation's page: the header with its name, state, schedule, next
 * run and Pause or Resume; one note under it; then Setup, History and Notes
 * in tabs. A new automation, not saved yet, has Setup alone. Every tab stays
 * drawn while hidden, so unsaved edits in Setup or Notes survive a switch.
 */
function Sheet({
  rule,
  projects,
  part,
  onPart,
  onSaved,
  onDeleted,
}: {
  rule: AutomationRule | undefined;
  projects: readonly ProjectView[];
  part: Part;
  onPart: (part: Part) => void;
  onSaved: (rule: AutomationRule) => void;
  onDeleted: () => void;
}) {
  const ids = useId();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // A brought rule has no Setup: its runbook owns it (docs/automation.md, "Rules a runbook brings").
  const parts = rule?.runbook?.brought ? PARTS.filter((one) => one !== "setup") : PARTS;
  const shownPart = !rule ? "setup" : parts.includes(part) ? part : "history";
  const toggle = async () => {
    if (!rule) return;
    setBusy(true);
    setError(null);
    try {
      await window.heygm.automation.setState(
        rule.id,
        rule.state === "enabled" ? "pause" : "resume",
      );
    } catch (caught) {
      setError(messageOf(caught));
    } finally {
      setBusy(false);
    }
  };
  const setup = (
    <AutomationSetup
      initial={rule ? formOf(rule) : blankForm()}
      rule={rule}
      projects={projects}
      onSaved={onSaved}
      onDeleted={onDeleted}
    />
  );
  return (
    <section
      aria-label={rule ? automationRuleTitle(rule) : m.settingsAutomationNew()}
      data-automation-sheet={rule?.id ?? "new"}
      style={{
        background: "var(--bg-1)",
        border: "1px solid var(--line-1)",
        borderRadius: "var(--radius-m)",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          gap: "var(--space-3)",
          padding: "18px 18px var(--space-3)",
        }}
      >
        <Header rule={rule} busy={busy} onToggle={() => void toggle()} />
        <SettingError error={error} />
        <NoteSlot rule={rule} />
      </div>
      {rule ? (
        <>
          <PartTabs ids={ids} parts={parts} part={shownPart} onPart={onPart} />
          {parts.map((one) => (
            <div
              key={one}
              id={`${ids}-panel-${one}`}
              role="tabpanel"
              aria-labelledby={`${ids}-tab-${one}`}
              data-automation-part={one}
              style={{ padding: 18, display: one === shownPart ? "block" : "none" }}
            >
              {one === "setup" ? (
                setup
              ) : one === "history" ? (
                <AutomationHistory id={rule.id} file={rule.source?.md} />
              ) : (
                <AutomationNotes rule={rule} />
              )}
            </div>
          ))}
        </>
      ) : (
        <div style={{ padding: "0 18px 18px" }}>{setup}</div>
      )}
    </section>
  );
}

/** The name as the title; the state with its dot, the schedule, the next run and who set it up. */
function Header({
  rule,
  busy,
  onToggle,
}: {
  rule: AutomationRule | undefined;
  busy: boolean;
  onToggle: () => void;
}) {
  const nextFire = rule?.state === "enabled" && !rule.failing ? rule.nextFire : null;
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: "var(--space-3)" }}>
      <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 4 }}>
        <h3
          style={{
            margin: 0,
            fontSize: "var(--text-md)",
            color: "var(--fg-1)",
            fontWeight: 500,
            overflowWrap: "anywhere",
          }}
        >
          {rule ? automationRuleTitle(rule) : m.settingsAutomationNew()}
        </h3>
        {rule && (
          <div
            data-automation-state
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: "2px 6px",
              fontSize: "var(--text-sm)",
              color: "var(--fg-3)",
            }}
          >
            <StatusDot
              tone={automationStateTone(rule)}
              label={automationStateWords(rule)}
              nativeTitle={false}
            />
            <span style={{ color: rule.failing ? "var(--danger)" : "var(--fg-1)" }}>
              {automationStateWords(rule)}
            </span>
            <span>
              ·{" "}
              {rule.stopped
                ? automationStoppedWhen(rule)
                : automationWhenWords(rule.spec, rule.when)}
            </span>
            {nextFire !== null && (
              <span>
                · {m.settingsAutomationNextRun()}{" "}
                <span style={{ fontFamily: "var(--font-mono)", color: "var(--fg-2)" }}>
                  {automationDateWords(nextFire, automationZoneOf(rule.spec))}
                </span>
              </span>
            )}
            {/* A rule from a repository's files names its file in Setup instead. */}
            {!rule.captainRequested && !rule.source && (
              <span>· {m.settingsAutomationSetUpByFirstMate()}</span>
            )}
          </div>
        )}
      </div>
      {rule && (rule.state === "enabled" || rule.state === "paused") && (
        <Button
          type="button"
          variant="secondary"
          disabled={busy}
          onClick={onToggle}
          data-automation-toggle
        >
          {rule.state === "enabled" ? m.settingsAutomationPause() : m.settingsAutomationResume()}
        </Button>
      )}
    </div>
  );
}

/** The one note under the header: why a rule gets nothing new, a lost integration, or a draft. */
function NoteSlot({ rule }: { rule: AutomationRule | undefined }) {
  const drafting = rule === undefined || rule.state === "draft";
  if (rule?.failing) {
    const [since, answer] = automationLooksFailingWords(rule.failing);
    return (
      <div
        data-automation-failing
        role="status"
        style={{
          ...NOTE_BOX,
          background: "var(--danger-dim)",
          color: "var(--fg-1)",
        }}
      >
        <span>{since}</span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "var(--text-xs)" }}>{answer}</span>
      </div>
    );
  }
  if (rule?.stopped) {
    return (
      <div data-automation-stopped role="status" style={NOTE_BOX}>
        {automationStoppedNote(rule)}
      </div>
    );
  }
  if (rule?.runbook) {
    return (
      <div
        data-automation-brought={rule.runbook.brought ? "" : undefined}
        data-automation-tied={rule.runbook.brought ? undefined : ""}
        role="status"
        style={NOTE_BOX}
      >
        {automationRunbookNote(rule.runbook)}
      </div>
    );
  }
  if (drafting) {
    return (
      <div data-automation-draft-note role="status" style={NOTE_BOX}>
        {AUTOMATION_SHEET_WORDS.draftNote}
      </div>
    );
  }
  return null;
}

const NOTE_BOX: React.CSSProperties = {
  display: "flex",
  flexDirection: "column",
  gap: 2,
  padding: "var(--space-2) var(--space-3)",
  borderRadius: "var(--radius-s)",
  background: "var(--bg-2)",
  fontSize: "var(--text-sm)",
  color: "var(--fg-2)",
};

/** Setup, History and Notes as one Tab stop, moved between with the arrow keys, Home and End. */
function PartTabs({
  ids,
  parts,
  part,
  onPart,
}: {
  ids: string;
  parts: readonly Part[];
  part: Part;
  onPart: (part: Part) => void;
}) {
  const list = useRef<HTMLDivElement>(null);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    const at = parts.indexOf(part);
    const to =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? parts.length - 1
          : (at + (event.key === "ArrowRight" ? 1 : -1) + parts.length) % parts.length;
    const next = parts[to] ?? part;
    onPart(next);
    list.current?.querySelectorAll<HTMLElement>('[role="tab"]')[to]?.focus();
  };
  return (
    <div
      ref={list}
      role="tablist"
      aria-label={m.settingsAutomationTitle()}
      onKeyDown={onKeyDown}
      style={{
        display: "flex",
        gap: "var(--space-3)",
        padding: "0 18px",
        borderBottom: "1px solid var(--line-1)",
      }}
    >
      {parts.map((one) => {
        const chosen = one === part;
        return (
          <button
            key={one}
            id={`${ids}-tab-${one}`}
            type="button"
            role="tab"
            aria-selected={chosen}
            aria-controls={`${ids}-panel-${one}`}
            tabIndex={chosen ? 0 : -1}
            data-automation-tab={one}
            onClick={() => onPart(one)}
            style={{
              padding: "var(--space-2) 0",
              marginBottom: -1,
              border: 0,
              borderBottom: `2px solid ${chosen ? "var(--accent)" : "transparent"}`,
              background: "transparent",
              fontFamily: "var(--font-ui)",
              fontSize: "var(--text-sm)",
              color: chosen ? "var(--fg-1)" : "var(--fg-3)",
              cursor: chosen ? "default" : "pointer",
            }}
          >
            {PART_WORDS[one]()}
          </button>
        );
      })}
    </div>
  );
}
