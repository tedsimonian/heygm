import type { DecisionModelId, DecisionsSettings, DecisionsView } from "@shared/decisions";
import type { DecisionUseRequest } from "@shared/decisionUses";
import * as m from "@shared/i18n/messages.generated";
import { levelWordInSentence } from "@shared/levelWords";
import type { ModelSlotsView, ReasoningPick, Slot } from "@shared/modelSlots";
import { SLOTS } from "@shared/modelSlots";
import type { RoutingSettings } from "@shared/quota";
import { allowanceProviderOf, restoredPins, servedModelKey } from "@shared/quota";
import type { StudioSpeed } from "@shared/studioSpeed";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Button } from "../design";
import { HoldButton } from "../design/core/HoldButton";
import { DecisionsGroup } from "./DecisionsGroup";
import { useLiveVoiceKeyKept } from "./LiveVoiceGroup";
import { ModelLevels } from "./ModelLevels";
import { MissingModelNote } from "./modelGroups";
import { MODELS_WORDS } from "./modelsWords";
import { SECTION_GAP, SettingError } from "./settingRows";
import { useFocusThroughSave } from "./useFocusThroughSave";

/**
 * "Which of my models may GM use, and as what." Level-first: four
 * levels plus Not in use, each model a pill in every level it is used at
 * (`ModelLevels`). A model may sit in more than one level at once; not in
 * use means in none. A model pin (✱) takes precedence over levels, and so
 * does asking for premium in words. Automatic selection never picks
 * premium. Rejecting a result may climb one bounded rung (at most two per
 * lineage), the only way into premium without a pin or an ask.
 *
 * Since the Instruments relayout the section is a disclosure: the header
 * line carries the whole story ("on demand 2 · hard 4 · 31 not in use · 1
 * pinned ✱") and the board opens on demand, or from a row's "Model
 * slots".
 *
 * Under the levels sits Decisions (S7b, design section 5.2), a setting of
 * its own rather than a fifth level. It holds exactly ONE model, because
 * ranking makes no sense for a question - there is no quota ladder to walk
 * for one bounded call, and the adapted path's own walk is the slot ladder
 * already. Its rules are different from a level's in every way that
 * matters: it never runs work, routing cannot see it, and the one native
 * option reaches its own endpoint only after the person pastes their own
 * key and turns it on. Its Uses list, one switch per way HeyGM asks a
 * decision model, and its consent dialog are `DecisionsGroup`.
 */

export function ModelsSection({
  saving = false,
  slots,
  routing,
  decisions,
  onSaveRouting,
  routingError,
  onSetSlotMembership,
  onSetReasoning,
  onSetSpeed,
  onResetSlots,
  onSetDecisions,
  onSetDecisionKey,
  onRemoveDecisionKey,
  onSetDecisionUse,
  accountsKey,
  decisionsError,
}: {
  /** The accounts as they stand, whose change has Live voice read its list again. */
  accountsKey: string;
  /** A refused decisions write's words, which the Decisions group draws beside its rows. */
  decisionsError?: string | null;
  saving?: boolean;
  slots: ModelSlotsView | null;
  routing: RoutingSettings | null;
  /** The Decisions group's whole state; null until the first read lands. */
  decisions: DecisionsView | null;
  onSaveRouting: (settings: RoutingSettings) => void;
  routingError?: string | null;
  /**
   * Adds or removes one slot from an offering's membership - it may hold
   * more than one. Resolves false when the write was refused.
   */
  onSetSlotMembership: (key: string, slot: Slot, on: boolean) => Promise<boolean>;
  onSetSpeed?: (key: string, speed: StudioSpeed) => Promise<boolean>;
  onSetReasoning?: (key: string, slot: Slot, value: ReasoningPick | null) => Promise<boolean>;
  onResetSlots: () => void;
  /** The row, never a key. */
  onSetDecisions: (decisions: DecisionsSettings) => unknown;
  /** Write-only: the key goes down, the row's new state comes back. */
  onSetDecisionKey: (id: DecisionModelId, key: string) => Promise<boolean>;
  onRemoveDecisionKey: (id: DecisionModelId) => void;
  /** One use switched, after the consent dialog when it asks first. */
  onSetDecisionUse: (request: DecisionUseRequest) => void;
}) {
  const models = slots?.models ?? [];
  const byName = slots?.byName ?? [];
  const [resetArmed, setResetArmed] = useState(false);
  /** Read from Live voice's own view, so Decisions' Gemini row speaks of the key Live voice shows. */
  const liveVoiceGeminiKept = useLiveVoiceKeyKept(accountsKey);
  const resetButton = useRef<HTMLButtonElement>(null);
  const group = useFocusThroughSave(saving);

  const dormant = [
    ...new Map((routing?.dormantPins ?? []).map((pin) => [servedModelKey(pin), pin])).values(),
  ];
  // Nothing to place on the board yet: Decisions is not drawn then, so its error shows here.
  if (models.length === 0 && dormant.length === 0)
    return (
      <>
        <p data-models-none="" style={{ margin: 0, color: "var(--fg-2)" }}>
          {m.settingsModelsNone()}
        </p>
        <SettingError error={decisionsError ?? null} surface="decisions" />
      </>
    );

  const restorePins = () => {
    if (!routing) return;
    onSaveRouting(restoredPins(routing));
  };

  const pinRefFor = (model: { provider: string; id: string }) => ({
    provider: allowanceProviderOf(model.provider) ?? model.provider,
    id: model.id,
  });

  const isPinned = (model: { provider: string; id: string }): boolean =>
    routing?.pins.some((pin) => servedModelKey(pin) === servedModelKey(model)) ?? false;

  const togglePin = (model: { provider: string; id: string }) => {
    if (!routing) return;
    onSaveRouting({
      ...routing,
      pins: isPinned(model)
        ? routing.pins.filter((pin) => servedModelKey(pin) !== servedModelKey(model))
        : [...routing.pins, pinRefFor(model)],
    });
  };

  const inLevel = (slot: Slot) => models.filter((model) => model.slots.includes(slot)).length;
  const notInUse = models.filter((model) => model.slots.length === 0).length;
  // In the order routing tries them: the first that can take the work wins.
  const alwaysUse = (routing?.pins ?? []).flatMap((pin) => {
    const model = models.find((row) => servedModelKey(row) === servedModelKey(pin));
    return model ? [model] : [];
  });
  const newCount = models.filter((model) => model.isNew).length;
  const summary = slots?.usingDefaults
    ? MODELS_WORDS.startingLevelsSummary
    : [
        ...SLOTS.map((slot) =>
          inLevel(slot) > 0 ? `${levelWordInSentence(slot)} ${inLevel(slot)}` : "",
        ),
        notInUse > 0 ? m.settingsModelsSummaryNotInUse({ count: String(notInUse) }) : "",
        alwaysUse.length
          ? m.settingsModelsSummaryAlwaysUse({ count: String(alwaysUse.length) })
          : "",
        newCount ? m.settingsModelsSummaryNew({ count: String(newCount) }) : "",
      ]
        .filter(Boolean)
        .join(" · ");

  const board = (
    <section
      id="gm-subs-models-panel"
      aria-label={m.settingsModelsHeading()}
      style={{ display: "flex", flexDirection: "column", gap: "var(--space-3)" }}
    >
      <div data-studio-model-choice="" style={{ display: "grid", gap: "var(--space-2)" }}>
        <p data-models-summary="" style={{ margin: 0, color: "var(--fg-1)", fontWeight: 500 }}>
          {summary}
        </p>
        <p>{m.settingsModelsAutomaticChoice()}</p>
        {/* The board is disabled while a write is out, so it says why. */}
        <p
          role="status"
          data-models-saving=""
          style={{
            margin: 0,
            fontFamily: "var(--font-mono)",
            fontSize: "var(--text-xs)",
            color: "var(--fg-2)",
          }}
        >
          {saving ? m.settingsModelsSaving() : null}
        </p>
        {dormant.length > 0 && (
          <div data-dormant-pins="">
            <p>{m.settingsModelsDormantPins()}</p>
            <ol>
              {dormant.map((pin) => (
                <li className="gm-models-mono" key={servedModelKey(pin)}>
                  {models.find((model) => servedModelKey(model) === servedModelKey(pin))?.label ??
                    servedModelKey(pin)}
                </li>
              ))}
            </ol>
            <Button size="sm" variant="ghost" disabled={saving} onClick={restorePins}>
              {m.settingsModelsRestorePins()}
            </Button>
          </div>
        )}
        <SettingError error={routingError ?? null} surface="model-pins" />
        {/* The Decisions section draws its own error, but only once both views are read: a failed read shows here instead. */}
        {!(decisions && slots) && (
          <SettingError error={decisionsError ?? null} surface="decisions" />
        )}
      </div>
      <MissingModelNote />
      <ModelLevels
        models={models}
        byName={byName}
        alwaysUse={alwaysUse}
        isPinned={isPinned}
        onTogglePin={togglePin}
        onSetSlotMembership={onSetSlotMembership}
        onSetReasoning={onSetReasoning}
        onSetSpeed={onSetSpeed}
      />
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
        {resetArmed ? (
          <Button
            variant="danger"
            size="sm"
            autoFocus
            onClick={() => {
              onResetSlots();
              setResetArmed(false);
            }}
          >
            {m.settingsModelsResetConfirm()}
          </Button>
        ) : (
          <HoldButton
            name="models-reset"
            ref={resetButton}
            variant="ghost"
            size="sm"
            onAsk={() => setResetArmed(true)}
            onDone={onResetSlots}
          >
            {m.settingsModelsReset()}
          </HoldButton>
        )}
        {resetArmed && (
          <>
            {/* Cancel leaves the levels as they are and hands focus back to the reset. */}
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                flushSync(() => setResetArmed(false));
                resetButton.current?.focus();
              }}
            >
              {m.settingsModelsResetCancel()}
            </Button>
            <span style={{ fontSize: "var(--text-xs)", color: "var(--fg-3)" }}>
              {m.settingsModelsResetNote()}
            </span>
          </>
        )}
      </div>
    </section>
  );
  return (
    <fieldset
      ref={group}
      disabled={saving}
      aria-busy={saving}
      style={{
        margin: 0,
        padding: 0,
        border: 0,
        minWidth: 0,
        display: "flex",
        flexDirection: "column",
        gap: SECTION_GAP,
      }}
    >
      {board}
      {decisions && slots && (
        <DecisionsGroup
          decisions={decisions}
          slots={slots}
          saving={saving}
          error={decisionsError ?? null}
          liveVoiceGeminiKept={liveVoiceGeminiKept}
          onSetDecisions={onSetDecisions}
          onSetDecisionKey={onSetDecisionKey}
          onRemoveDecisionKey={onRemoveDecisionKey}
          onSetDecisionUse={onSetDecisionUse}
        />
      )}
    </fieldset>
  );
}
