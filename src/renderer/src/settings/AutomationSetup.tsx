import {
  type AutomationRule,
  type AutomationSave,
  type AutomationSpec,
  scheduleDetailsFor,
} from "@shared/automation";
import {
  automationClockWords,
  automationDateWords,
  automationZoneOf,
  automationZoneWords,
} from "@shared/automationWords";
import * as m from "@shared/i18n/messages.generated";
import type { ProjectView } from "@shared/tasks";
import type React from "react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, GroupedChecks, IconButton, Input } from "../design";
import { DayPicker } from "../design/core/DayPicker";
import { focusWithRing } from "../design/focus";
import type { AddedFile } from "../game/addedFiles";
import { TextBox } from "../game/TextBox";
import { FileRulePending, FileRuleSource } from "./AutomationFileRule";
import { WatchPreview } from "./AutomationWatchPreview";
import {
  Facts,
  FIELD_STYLE,
  LABEL_STYLE,
  type Listenable,
  messageOf,
  NOTE_STYLE,
  useListenable,
  useWhere,
} from "./automationParts";
import { dropUnsaved, keepUnsaved, unsavedOf } from "./automationUnsaved";
import {
  ANSWER_CHANGED,
  AUTOMATION_MIN_MINUTES,
  automationCostWords,
  eventRunsWords,
  hereZone,
  knownZones,
  localClockWords,
  previewPrompt,
  type RuleForm,
  reviewCanTurnOn,
  reviewFacts,
  saveOf,
  specOf,
  weekdayToggles,
} from "./automationWords";
import { ROW_GAP, SettingError } from "./settingRows";

/** The fields as one group a rule from a project file reads but never edits. */
const FIELDS_STYLE: React.CSSProperties = {
  border: 0,
  padding: 0,
  margin: 0,
  minWidth: 0,
  display: "flex",
  flexDirection: "column",
  gap: ROW_GAP,
};
/** A file rule's fields: dimmed so they read as not editable, less than a disabled control's 0.4 so the text stays readable. */
const READ_ONLY_FIELDS_STYLE: React.CSSProperties = { ...FIELDS_STYLE, opacity: 0.6 };

/** The next dates the schedule makes, read for the spec they were read for. */
export type Dates = { key: string; dates: number[]; refused?: string };

/**
 * Preview's body: what is in the way of a run, or what a run would send.
 * A refused schedule says why, as the When caption does, never that its
 * time passed.
 */
export function PreviewBody({
  spec,
  prompt,
  shown,
  projectId,
  listened,
  projects,
  where,
}: {
  spec: AutomationSpec | string;
  prompt: string;
  shown: Dates | null;
  projectId: string | undefined;
  listened: Listenable | undefined;
  projects: readonly ProjectView[];
  where: string | null;
}) {
  if (typeof spec === "string") return <span style={NOTE_STYLE}>{spec}</span>;
  if (shown?.refused) return <span style={NOTE_STYLE}>{shown.refused}</span>;
  if (!prompt.trim()) return <span style={NOTE_STYLE}>{m.settingsAutomationWritePrompt()}</span>;
  const dates = shown?.dates ?? null;
  if (spec.kind !== "event" && dates === null) return null;
  const watch =
    spec.kind === "event" && spec.event === ANSWER_CHANGED ? (
      <WatchPreview spec={spec} projectId={projectId} />
    ) : null;
  return (
    <>
      <Facts
        preview
        facts={reviewFacts(
          {
            spec,
            dates: dates ?? [],
            prompt: previewPrompt(spec, prompt, dates ?? [], Date.now()),
            projectId,
            listened,
          },
          projects,
          where,
          { zoneNote: true },
        )}
      />
      {watch}
    </>
  );
}

/** The Turn on step: the save it turns on, and what the rule will do. */
type Review = { save: AutomationSave; spec: AutomationSpec; dates: number[]; prompt: string };

/**
 * An automation's Setup (docs/automation.md, "The automation's page"): its
 * name and project, one When group whose caption reads the schedule live,
 * the prompt with its detail buttons, Preview, and a foot with Save or a
 * draft's Turn on…, and Delete at the far end. Turn on… replaces the body
 * with what turning it on means, Turn on and Back.
 */
export function AutomationSetup({
  initial,
  rule,
  projects,
  onSaved,
  onDeleted,
}: {
  initial: RuleForm;
  rule: AutomationRule | undefined;
  projects: readonly ProjectView[];
  onSaved: (rule: AutomationRule) => void;
  onDeleted: () => void;
}) {
  const [form, setForm] = useState(() => unsavedOf(rule) ?? initial);
  const page = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const promptRef = useRef<HTMLTextAreaElement>(null);
  const enableRef = useRef<HTMLButtonElement>(null);
  // Further times are part of when it runs, so a job that has some opens with them in sight.
  const [more, setMore] = useState(initial.alsoTimes.length > 0);
  const deleteRef = useRef<HTMLButtonElement>(null);
  // Back returns the keyboard to Turn on… once the foot is back.
  const [backToEnable, setBackToEnable] = useState(0);
  useEffect(() => {
    if (backToEnable > 0 && enableRef.current) focusWithRing(enableRef.current);
  }, [backToEnable]);
  const where = useWhere();
  const listenable = useListenable();
  const listened = listenable.find((one) => one.value === form.event);
  // A new rule and a draft are saved as drafts and turned on after a review.
  const drafting = rule === undefined || rule.state === "draft";
  // A rule whose connection was lost saves unchanged to listen to what is picked under When; one
  // Use on keeps out has nothing an unchanged save would change, so it needs an edit first.
  const changed = JSON.stringify(form) !== JSON.stringify(initial);
  const saveable = drafting || changed || initial.reconnect;
  // Leaving in any way keeps the words until they are saved or discarded.
  useEffect(() => {
    if (changed) keepUnsaved(rule, form);
    else dropUnsaved(rule);
  }, [changed, form, rule]);
  // A rule from a repository's files changes only in that file (docs/project-files.md).
  const fromFile = rule?.source !== undefined;
  const set = <K extends keyof RuleForm>(key: K, value: RuleForm[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
    setReview(null);
    setError(null);
  };

  const spec = useMemo(() => specOf(form), [form]);
  // The schedule as text, so an edit elsewhere in the form reads no dates again.
  const schedule = typeof spec === "string" || spec.kind === "event" ? null : JSON.stringify(spec);
  const [dates, setDates] = useState<Dates | null>(null);
  // An unchanged interval runs from the saved rule's own next run, so the
  // dates are read again whenever that run moves: a run, a pause or a resume
  // with the same schedule.
  const saved = rule ? JSON.stringify([rule.id, rule.state, rule.nextFire]) : null;
  useEffect(() => {
    if (schedule === null) return;
    let live = true;
    const [ruleId] = saved === null ? [] : (JSON.parse(saved) as [string]);
    window.heygm.automation
      .preview(JSON.parse(schedule) as AutomationSpec, ruleId ? { rule: ruleId } : undefined)
      .then(({ dates: next }) => live && setDates({ key: schedule, dates: next }))
      .catch(
        (caught) => live && setDates({ key: schedule, dates: [], refused: messageOf(caught) }),
      );
    return () => {
      live = false;
    };
  }, [schedule, saved]);
  const shown = dates !== null && dates.key === schedule ? dates : null;
  const shownDates = shown ? shown.dates : null;

  // A refused press puts the keyboard on what is missing, once the form takes keys again.
  const [trouble, setTrouble] = useState(0);
  const passed = shown !== null && !shown.refused && shown.dates.length === 0;
  const lacking =
    typeof spec === "string" ? "when" : !form.prompt.trim() ? "prompt" : passed ? "time" : null;
  // biome-ignore lint/correctness/useExhaustiveDependencies: only a refusal moves the keyboard
  useEffect(() => {
    if (trouble === 0) return;
    const when = page.current?.querySelectorAll<HTMLElement>(
      "[data-automation-asks] :is(input, select, [data-day-open])",
    );
    const target =
      lacking === "prompt"
        ? promptRef.current
        : lacking === "when"
          ? (when?.[1] ?? when?.[0])
          : lacking === "time"
            ? when?.[when.length - 1]
            : enableRef.current;
    if (target) focusWithRing(target);
  }, [trouble]);

  const run = async (work: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await work();
    } catch (caught) {
      setError(messageOf(caught));
      setTrouble((count) => count + 1);
    } finally {
      setBusy(false);
    }
  };
  /** Hands the saved rule on; nothing typed is left behind. */
  const landed = (next: AutomationRule) => {
    dropUnsaved(rule);
    onSaved(next);
  };
  const discard = () => {
    setForm(initial);
    // The button hides once nothing differs, so focus moves to the words, not the page body.
    if (promptRef.current) focusWithRing(promptRef.current);
  };
  const save = () =>
    run(async () => {
      if (!saveable) return;
      const request = saveOf(form);
      if (typeof request === "string") throw new Error(request);
      landed(await window.heygm.automation.save(request));
    });
  const remove = () =>
    run(async () => {
      if (!rule) return;
      await window.heygm.automation.delete(rule.id);
      dropUnsaved(rule);
      onDeleted();
    });
  const openReview = () =>
    run(async () => {
      const request = saveOf(form, true);
      if (typeof request === "string") throw new Error(request);
      const { dates: next } = await window.heygm.automation.preview(
        request.spec,
        rule ? { rule: rule.id } : undefined,
      );
      // A time that has passed is changed here; the next page could only refuse it.
      if (request.spec.kind !== "event" && next.length === 0)
        throw new Error(m.settingsAutomationPassed());
      setReview({
        save: request,
        spec: request.spec,
        dates: next,
        prompt: previewPrompt(request.spec, form.prompt, next, Date.now()),
      });
    });
  const closeReview = () => {
    setReview(null);
    setBackToEnable((count) => count + 1);
  };
  const turnOn = () =>
    run(async () => {
      if (!review) return;
      landed(await window.heygm.automation.save(review.save));
    });

  // A job runs later and again, so it names the file where it is; a pasted picture is in no place.
  const attach = (files: readonly AddedFile[]) => {
    const paths = files.flatMap(({ path }) => (path ? [`"${path}"`] : []));
    setError(paths.length < files.length ? m.settingsAutomationFileNeedsPlace() : null);
    if (paths.length)
      set(
        "prompt",
        [form.prompt.trimEnd(), ...paths].filter(Boolean).join(form.prompt ? "\n" : " "),
      );
  };

  // A detail goes in at the caret, and the caret lands after it in the prompt.
  const insertDetail = (token: string) => {
    const field = promptRef.current;
    const at = field?.selectionStart ?? form.prompt.length;
    const end = field?.selectionEnd ?? at;
    set("prompt", form.prompt.slice(0, at) + token + form.prompt.slice(end));
    requestAnimationFrame(() => {
      if (!field) return;
      field.focus();
      field.setSelectionRange(at + token.length, at + token.length);
    });
  };

  if (review !== null) {
    return (
      <ReviewPanel
        review={review}
        listened={listened}
        projects={projects}
        where={where}
        busy={busy}
        error={error}
        onTurnOn={() => void turnOn()}
        onBack={closeReview}
      />
    );
  }

  const caption =
    typeof spec === "string"
      ? spec
      : spec.kind === "event"
        ? (automationCostWords(spec, listened) ?? eventRunsWords(listened?.every))
        : shownDates === null
          ? ""
          : shown?.refused
            ? shown.refused
            : shownDates.length === 0
              ? m.settingsAutomationPassed()
              : m.settingsAutomationPreviewNext({
                  dates: shownDates
                    .map((at) => automationDateWords(at, automationZoneOf(spec)))
                    .join(" · "),
                });
  // A clock rule's cost sits under its next runs; a watch's is its caption.
  const cost =
    typeof spec === "string" || spec.kind === "event" || shown?.refused
      ? null
      : automationCostWords(spec, listened);
  const calendar = form.kind === "daily" || form.kind === "weekly";
  return (
    <form
      ref={page}
      aria-label={m.settingsAutomationSetup()}
      onSubmit={(event) => {
        event.preventDefault();
        void save();
      }}
      style={{ display: "flex", flexDirection: "column", gap: ROW_GAP }}
    >
      {rule && fromFile && (
        <>
          <FileRuleSource rule={rule} />
          <FileRulePending
            rule={rule}
            onApplied={(applied) => (applied ? onSaved(applied) : onDeleted())}
          />
        </>
      )}
      <fieldset disabled={fromFile} style={fromFile ? READ_ONLY_FIELDS_STYLE : FIELDS_STYLE}>
        <When
          form={form}
          setForm={(next) => {
            setForm(next);
            setReview(null);
            setError(null);
          }}
          set={set}
          listenable={listenable}
          listened={listened}
          calendar={calendar}
          caption={caption}
          cost={cost}
        />
        <div style={FIELD_STYLE}>
          <label htmlFor="automation-prompt" style={LABEL_STYLE}>
            {m.settingsAutomationPrompt()}
          </label>
          <TextBox
            id="automation-prompt"
            marker="job"
            fieldRef={promptRef}
            value={form.prompt}
            rows={4}
            max={Number.POSITIVE_INFINITY}
            hint={m.settingsAutomationPromptPlaceholder()}
            onChange={(text) => set("prompt", text)}
            onAttach={attach}
          />
        </div>
        <details
          data-automation-more=""
          className="fm-job-more"
          open={more}
          onToggle={(event) => {
            if (event.target === event.currentTarget) setMore(event.currentTarget.open);
          }}
        >
          <summary>{m.settingsAutomationMore()}</summary>
          <div className="fm-job-more-body">
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "minmax(0, 1fr) minmax(0, 1fr)",
                gap: "var(--space-3)",
              }}
            >
              <div style={FIELD_STYLE}>
                <label htmlFor="automation-name" style={LABEL_STYLE}>
                  {m.settingsAutomationName()}
                </label>
                <Input
                  id="automation-name"
                  value={form.name}
                  maxLength={80}
                  placeholder={m.settingsAutomationNamePlaceholder()}
                  onChange={(event) => set("name", event.target.value)}
                />
              </div>
              <div style={FIELD_STYLE}>
                <label htmlFor="automation-project" style={LABEL_STYLE}>
                  {m.settingsAutomationProject()}
                </label>
                <select
                  id="automation-project"
                  value={form.projectId}
                  onChange={(event) => set("projectId", event.target.value)}
                >
                  <option value="">{m.settingsAutomationNoProject()}</option>
                  {projects.map((project) => (
                    <option key={project.id} value={project.id}>
                      {project.name}
                    </option>
                  ))}
                  {form.projectId && !projects.some((project) => project.id === form.projectId) && (
                    <option value={form.projectId}>{m.settingsAutomationRemovedProject()}</option>
                  )}
                </select>
              </div>
            </div>
            {calendar && (
              <div style={FIELD_STYLE}>
                <span style={LABEL_STYLE}>{m.settingsAutomationTimeZone()}</span>
                <ZoneSelect
                  value={form.timeZone}
                  where={where}
                  onChange={(zone) => set("timeZone", zone)}
                />
              </div>
            )}
            {calendar && (
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                <AlsoTimes times={form.alsoTimes} onChange={(times) => set("alsoTimes", times)} />
              </div>
            )}
            <DetailButtons
              details={scheduleDetailsFor(form.kind)}
              onInsert={(token) => insertDetail(token)}
            />
            <details data-automation-preview style={{ fontSize: "var(--text-sm)" }}>
              <summary style={{ cursor: "pointer", width: "fit-content", color: "var(--fg-2)" }}>
                {m.settingsAutomationPreview()}
              </summary>
              <div style={{ marginTop: "var(--space-2)" }}>
                <PreviewBody
                  spec={spec}
                  prompt={form.prompt}
                  shown={shown}
                  projectId={form.projectId || undefined}
                  listened={listened}
                  projects={projects}
                  where={where}
                />
              </div>
            </details>
          </div>
        </details>
      </fieldset>
      <SettingError error={error} />
      <div
        style={{
          display: "flex",
          gap: 8,
          flexWrap: "wrap",
          alignItems: "center",
          paddingTop: "var(--space-3)",
          borderTop: "1px solid var(--line-1)",
        }}
      >
        {drafting ? (
          <>
            <Button
              ref={enableRef}
              type="button"
              variant="primary"
              disabled={busy}
              onClick={() => void openReview()}
              data-automation-enable
            >
              {m.settingsAutomationEnable()}
            </Button>
            {!fromFile && (
              <Button type="submit" variant="secondary" disabled={busy} data-automation-save>
                {m.settingsAutomationSaveDraft()}
              </Button>
            )}
            {changed && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={discard}
                data-automation-discard
              >
                {m.settingsAutomationDiscard()}
              </Button>
            )}
          </>
        ) : fromFile ? null : (
          <>
            <Button
              type="submit"
              variant="primary"
              disabled={busy || !saveable}
              data-automation-save
            >
              {m.settingsAutomationSave()}
            </Button>
            {changed && (
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={discard}
                data-automation-discard
              >
                {m.settingsAutomationDiscard()}
              </Button>
            )}
          </>
        )}
        <span style={{ flex: 1 }} />
        {rule &&
          !fromFile &&
          (confirmDelete ? (
            <DeleteForGood
              busy={busy}
              onDelete={() => void remove()}
              onCancel={(refocus) => {
                setConfirmDelete(false);
                if (refocus) requestAnimationFrame(() => deleteRef.current?.focus());
              }}
            />
          ) : (
            <Button
              ref={deleteRef}
              type="button"
              variant="ghost"
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
              data-automation-delete
            >
              {m.settingsAutomationDelete()}
            </Button>
          ))}
      </div>
    </form>
  );
}

/** When a job runs once: its day and its time, kept as one local date-time; empty until a day is picked. */
function OnceAt({ value, onChange }: { value: string; onChange: (value: string) => void }) {
  const [day = "", saved] = value.split("T");
  const [time, setTime] = useState(saved ?? "09:00");
  return (
    <>
      <DayPicker
        label={m.settingsAutomationPickDay()}
        value={day}
        onChange={(next) => onChange(`${next}T${time}`)}
      />
      <Input
        aria-label={m.settingsAutomationTimeOfDay()}
        type="time"
        value={time}
        onChange={(event) => {
          setTime(event.target.value);
          if (day) onChange(`${day}T${event.target.value}`);
        }}
        style={{ width: 140 }}
      />
    </>
  );
}

/** Delete's one question: it takes the keyboard, and Escape or leaving it takes it back. */
function DeleteForGood({
  busy,
  onDelete,
  onCancel,
}: {
  busy: boolean;
  onDelete: () => void;
  onCancel: (refocus: boolean) => void;
}) {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (ref.current) focusWithRing(ref.current);
  }, []);
  return (
    <Button
      ref={ref}
      type="button"
      variant="danger"
      disabled={busy}
      onClick={onDelete}
      onKeyDown={(event) => {
        // Escape here answers the question, never closes Settings.
        if (event.key !== "Escape") return;
        event.preventDefault();
        event.stopPropagation();
        onCancel(true);
      }}
      onBlur={() => onCancel(false)}
      data-automation-delete-for-good
    >
      {m.settingsAutomationDeleteForGood()}
    </Button>
  );
}

/**
 * When, as one group: the kind and its parameters on one line with the time
 * zone, the weekdays, an event's filters and Only if, and one caption that
 * says what is missing, else the next runs, else how often HeyGM looks,
 * with a clock rule's first mate turns under it.
 */
function When({
  form,
  setForm,
  set,
  listenable,
  listened,
  calendar,
  caption,
  cost,
}: {
  form: RuleForm;
  setForm: (form: RuleForm) => void;
  set: <K extends keyof RuleForm>(key: K, value: RuleForm[K]) => void;
  listenable: Listenable[];
  listened: Listenable | undefined;
  calendar: boolean;
  caption: string;
  cost: string | null;
}) {
  return (
    <fieldset
      aria-labelledby="automation-when-label"
      style={{
        display: "flex",
        flexDirection: "column",
        gap: "var(--space-2)",
        margin: 0,
        padding: 0,
        border: 0,
        minWidth: 0,
      }}
    >
      <label id="automation-when-label" htmlFor="automation-when" style={LABEL_STYLE}>
        {m.settingsAutomationWhen()}
      </label>
      <div
        data-automation-asks=""
        style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}
      >
        <select
          id="automation-when"
          value={form.kind}
          onChange={(event) => {
            const kind = event.target.value as AutomationSpec["kind"];
            // Chosen days always keep a zone: a rule that followed this
            // computer's clock takes this computer's zone, shown.
            setForm({
              ...form,
              kind,
              ...(kind === "weekly" && !form.timeZone ? { timeZone: hereZone() } : {}),
              // Something happening starts at the first event listed.
              ...(kind === "event" && !form.event ? { event: listenable[0]?.value ?? "" } : {}),
            });
          }}
        >
          <option value="every">{m.settingsAutomationKindEvery()}</option>
          <option value="daily">{m.settingsAutomationKindDaily()}</option>
          <option value="weekly">{m.settingsAutomationKindWeekly()}</option>
          <option value="once">{m.settingsAutomationKindOnce()}</option>
          {(listenable.length > 0 || form.kind === "event") && (
            <option value="event">{m.settingsAutomationKindEvent()}</option>
          )}
        </select>
        {form.kind === "event" && (
          <select
            aria-label={m.settingsAutomationWhatHappens()}
            data-automation-event
            value={form.event}
            onChange={(event) => setForm({ ...form, event: event.target.value, filter: {} })}
          >
            {listenable.map((one) => (
              <option key={one.value} value={one.value}>
                {one.label}
              </option>
            ))}
            {!listened && (
              <option value={form.event}>
                {form.event
                  ? m.settingsAutomationEventNotConnected()
                  : m.settingsAutomationNoEvents()}
              </option>
            )}
          </select>
        )}
        {form.kind === "every" && (
          <>
            <Input
              aria-label={m.settingsAutomationMinutesBetween()}
              type="number"
              min={AUTOMATION_MIN_MINUTES}
              value={form.minutes}
              onChange={(event) => set("minutes", event.target.value)}
              style={{ width: 90 }}
            />
            <span style={{ color: "var(--fg-3)", fontSize: "var(--text-sm)" }}>
              {m.settingsAutomationMinutes()}
            </span>
          </>
        )}
        {calendar && (
          <Input
            aria-label={m.settingsAutomationTimeOfDay()}
            type="time"
            value={form.time}
            onChange={(event) => set("time", event.target.value)}
            style={{ width: 140 }}
          />
        )}
        {form.kind === "once" && <OnceAt value={form.at} onChange={(at) => set("at", at)} />}
      </div>
      {form.kind === "weekly" && (
        <Weekdays days={form.days} onChange={(days) => set("days", days)} />
      )}
      {form.kind === "event" && listened?.filters && listened.filters.length > 0 && (
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
            gap: "var(--space-2) var(--space-3)",
          }}
        >
          {listened.filters.map((field) => (
            <label
              key={field.name}
              htmlFor={`automation-filter-${field.name}`}
              style={{ ...FIELD_STYLE, ...LABEL_STYLE }}
            >
              {field.label}
              {field.choices ? (
                <select
                  id={`automation-filter-${field.name}`}
                  aria-label={field.label}
                  value={form.filter[field.name] || field.defaultValue || ""}
                  onChange={(event) =>
                    set("filter", { ...form.filter, [field.name]: event.target.value })
                  }
                >
                  {field.choices.map((choice) => (
                    <option key={choice.value} value={choice.value}>
                      {choice.label}
                    </option>
                  ))}
                </select>
              ) : (
                <Input
                  id={`automation-filter-${field.name}`}
                  aria-label={field.label}
                  placeholder={field.defaultValue}
                  value={form.filter[field.name] ?? ""}
                  onChange={(event) =>
                    set("filter", { ...form.filter, [field.name]: event.target.value })
                  }
                />
              )}
            </label>
          ))}
        </div>
      )}
      {form.kind === "event" && (
        <div style={FIELD_STYLE}>
          <label htmlFor="automation-waits-for" style={LABEL_STYLE}>
            {m.automationWaitsFor()}
          </label>
          <Input
            id="automation-waits-for"
            placeholder={m.automationWaitsForPlaceholder()}
            value={form.waitsFor}
            onChange={(event) => set("waitsFor", event.target.value)}
          />
        </div>
      )}
      <span data-automation-when-caption aria-live="polite" style={NOTE_STYLE}>
        {caption}
      </span>
      {cost && (
        <span data-automation-when-cost aria-live="polite" style={NOTE_STYLE}>
          {cost}
        </span>
      )}
    </fieldset>
  );
}

/**
 * A calendar rule's further times of day, each with its Remove, then Add a
 * time (INF-7712 part 4: one rule runs a job several times a day). The
 * keyboard lands on what a press made: a new time's field, or after a
 * removal the field before it, else Add a time.
 */
function AlsoTimes({ times, onChange }: { times: string[]; onChange: (times: string[]) => void }) {
  const fields = useRef<(HTMLInputElement | null)[]>([]);
  const add = useRef<HTMLButtonElement | null>(null);
  const [focus, setFocus] = useState<number | "add" | null>(null);
  useEffect(() => {
    if (focus === null) return;
    const target = focus === "add" ? add.current : fields.current[focus];
    if (target) focusWithRing(target);
    setFocus(null);
  }, [focus]);
  return (
    <>
      {times.map((time, index) => (
        // A field's place is its identity: two fields may briefly hold the same time.
        // biome-ignore lint/suspicious/noArrayIndexKey: see above
        <span key={index} style={{ display: "inline-flex", alignItems: "center", gap: 2 }}>
          <Input
            ref={(field) => {
              fields.current[index] = field;
            }}
            aria-label={m.settingsAutomationTimeOfDay()}
            data-automation-also-time={index}
            type="time"
            value={time}
            onChange={(event) =>
              onChange(times.map((one, at) => (at === index ? event.target.value : one)))
            }
            style={{ width: 140 }}
          />
          <IconButton
            label={m.settingsAutomationRemoveTime({ time: clockOf(time) })}
            data-automation-remove-time={index}
            size={24}
            onClick={() => {
              onChange(times.filter((_, at) => at !== index));
              setFocus(index > 0 ? index - 1 : "add");
            }}
          >
            ×
          </IconButton>
        </span>
      ))}
      <Button
        ref={add}
        type="button"
        variant="ghost"
        size="sm"
        data-automation-add-time
        onClick={() => {
          onChange([...times, ""]);
          setFocus(times.length);
        }}
      >
        {m.settingsAutomationAddTime()}
      </Button>
    </>
  );
}

/** A `time` field's value as the person's clock reads it, or the value itself when it is no time yet. */
function clockOf(value: string): string {
  const match = /^(\d{1,2}):(\d{2})$/.exec(value);
  return match ? automationClockWords(Number(match[1]), Number(match[2])) : value;
}

/**
 * One button per schedule detail, one Tab stop with the arrow keys, Home and
 * End between them; a press puts the detail in the prompt at its caret.
 */
function DetailButtons({
  details,
  onInsert,
}: {
  details: readonly { id: string; label: string; token: string }[];
  onInsert: (token: string) => void;
}) {
  const [at, setAt] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  const current = Math.min(at, details.length - 1);
  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const keys = ["ArrowLeft", "ArrowRight", "Home", "End"];
    if (!keys.includes(event.key) || event.metaKey || event.ctrlKey || event.altKey) return;
    event.preventDefault();
    const last = details.length - 1;
    const to =
      event.key === "Home"
        ? 0
        : event.key === "End"
          ? last
          : (current + (event.key === "ArrowRight" ? 1 : -1) + details.length) % details.length;
    setAt(to);
    row.current?.querySelectorAll<HTMLElement>("button")[to]?.focus();
  };
  if (details.length === 0) return null;
  return (
    <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
      <span style={NOTE_STYLE}>{m.settingsAutomationInsert()}</span>
      <div
        ref={row}
        role="toolbar"
        aria-label={m.settingsAutomationInsertDetail()}
        data-automation-detail
        onKeyDown={onKeyDown}
        style={{ display: "flex", gap: 6, flexWrap: "wrap" }}
      >
        {details.map((detail, index) => (
          <Button
            key={detail.id}
            type="button"
            variant="secondary"
            size="sm"
            tabIndex={index === current ? 0 : -1}
            onFocus={() => setAt(index)}
            onClick={() => onInsert(detail.token)}
            data-automation-detail-insert={detail.id}
          >
            {detail.label}
          </Button>
        ))}
      </div>
    </div>
  );
}

/**
 * The Turn on step (docs/automation.md, "Drafts"): before a rule runs, the
 * captain reads its schedule, zone, project, the exact prompt, the next
 * dates, what it sends and what happens to a missed time. Turn on runs it;
 * Back returns to Setup with nothing changed.
 */
function ReviewPanel({
  review,
  listened,
  projects,
  where,
  busy,
  error,
  onTurnOn,
  onBack,
}: {
  review: Review;
  listened: Listenable | undefined;
  projects: readonly ProjectView[];
  where: string | null;
  busy: boolean;
  error: string | null;
  onTurnOn: () => void;
  onBack: () => void;
}) {
  // The step opens with the keyboard on Turn on, so Enter turns it on.
  const turnOnRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (turnOnRef.current) focusWithRing(turnOnRef.current);
  }, []);
  return (
    <section
      aria-label={m.settingsAutomationTurnOnLabel()}
      data-automation-review
      style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}
    >
      <div style={{ fontSize: "var(--text-md)", color: "var(--fg-1)", fontWeight: 500 }}>
        {m.settingsAutomationTurnOnQuestion()}
      </div>
      <Facts
        facts={reviewFacts(
          { ...review, projectId: review.save.projectId, listened },
          projects,
          where,
          { zoneNote: true },
        )}
      />
      <SettingError error={error} />
      <div
        style={{
          display: "flex",
          gap: 8,
          paddingTop: "var(--space-3)",
          borderTop: "1px solid var(--line-1)",
        }}
      >
        <Button
          ref={turnOnRef}
          type="button"
          variant="primary"
          disabled={busy || !reviewCanTurnOn(review.spec, review.dates)}
          onClick={onTurnOn}
          data-automation-turn-on
        >
          {m.settingsAutomationTurnOn()}
        </Button>
        <Button type="button" variant="ghost" disabled={busy} onClick={onBack}>
          {m.settingsAutomationBack()}
        </Button>
      </div>
    </section>
  );
}

function Weekdays({ days, onChange }: { days: number[]; onChange: (days: number[]) => void }) {
  return (
    <div data-automation-days style={{ alignSelf: "flex-start" }}>
      <GroupedChecks
        name="Days"
        values={days.map(String)}
        options={weekdayToggles().map(({ day, label, name }) => ({
          value: String(day),
          label,
          ariaLabel: name,
        }))}
        onChange={(values) => onChange(values.map(Number))}
      />
    </div>
  );
}

/**
 * Every zone the platform knows, by city, this computer's first; a rule
 * that follows this computer's clock keeps that choice until another is
 * picked.
 */
function ZoneSelect({
  value,
  where,
  onChange,
}: {
  value: string;
  where: string | null;
  onChange: (zone: string) => void;
}) {
  const here = hereZone();
  const zones = useMemo(
    () =>
      knownZones()
        .filter((zone) => zone !== here)
        .map((zone) => ({ zone, words: automationZoneWords(zone) }))
        .sort((a, b) => a.words.localeCompare(b.words)),
    [here],
  );
  return (
    <select
      id="automation-zone"
      aria-label={m.settingsAutomationTimeZone()}
      value={value}
      onChange={(event) => onChange(event.target.value)}
    >
      {value === "" && <option value="">{localClockWords(where)}</option>}
      <option value={here}>
        {m.settingsAutomationZoneThisComputer({ zone: automationZoneWords(here) })}
      </option>
      {value !== "" && value !== here && !zones.some((one) => one.zone === value) && (
        <option value={value}>{automationZoneWords(value)}</option>
      )}
      {zones.map(({ zone, words }) => (
        <option key={zone} value={zone}>
          {words}
        </option>
      ))}
    </select>
  );
}
