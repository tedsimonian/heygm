import type { GmRow, GmsView, ShowGmRefusal } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { useEffect, useState } from "react";
import { useShellStore } from "../app/store";
import { Button } from "../design";
import { HoldButton } from "../design/core/HoldButton";
import { reachTone, reachWords, refusedWords, showGm, takeOverWhy } from "../devices/GmSwitcher";
import { JoinAnotherMac } from "../devices/JoinAnotherMac";
import { isView, type ViewMac } from "../devices/viewWords";
import "./devices.css";
import { SECTION_GAP, SectionLabel } from "./settingRows";
import { TakeOverCopyLines, TakeOverRowView, useTakeOver } from "./TakeOverSection";

/**
 * Settings -> Devices' first section (design skill
 * `components/devices/DevicesTab`, "Your GMs"; docs/view.md,
 * "Several GMs"): each GM this computer keeps, with Switch on
 * every one the window does not show, saying why when a switch was refused,
 * and Leave on every one that is another computer's, shown or not, Take
 * over on one that cannot be switched to while it
 * offers it (docs/view.md, "A computer that cannot control"), then Add
 * another GM. A computer that keeps
 * only one other computer's GM shows today's Controlling row
 * instead, and this section holds only Add another GM.
 */
export function GmsSection({ addOnly = false }: { addOnly?: boolean }) {
  const view = useShellStore((s) => s.gms);
  const thisMac = useShellStore((s) => s.thisMac);
  const refused = useShellStore((s) => s.gmRefused);
  // Opening the section reads the list fresh: each one's reach from its live link, and whether a join keeps the others.
  useEffect(() => {
    void window.heygm.devices
      .gms()
      .then((gms) => useShellStore.setState({ gms }))
      .catch(() => {});
  }, []);
  if (!view) return null;
  return (
    <GmsSectionView
      view={view}
      mac={isView(thisMac) ? thisMac : null}
      addOnly={addOnly}
      refused={refused}
      onShow={(id) => void showGm(id, { menu: false })}
      onLeave={(id) => window.heygm.devices.leave(id)}
    />
  );
}

export type GmsSectionViewProps = {
  view: GmsView;
  /** The shown GM's state where it is another computer's, which its Leave question reads. */
  mac: ViewMac | null;
  addOnly?: boolean;
  /** The GM a switch was just refused for, with why, which its row says. */
  refused?: { id: string; refused: ShowGmRefusal } | null;
  onShow: (id: string) => void;
  /** Leaves one kept GM by its id, shown or not. */
  onLeave: (id: string) => Promise<unknown>;
};

export function GmsSectionView({
  view,
  mac,
  addOnly = false,
  refused = null,
  onShow,
  onLeave,
}: GmsSectionViewProps) {
  const add = (
    <div data-gms-add="" style={{ marginTop: addOnly ? SECTION_GAP : "var(--space-3)" }}>
      <JoinAnotherMac
        another
        followStatus={{
          afterAdd: "keeps",
          joins: view.joinsByAddress,
          pastes: true,
          outside: false,
        }}
      />
    </div>
  );
  if (addOnly) return add;
  return (
    <div data-gms="" style={{ marginBottom: SECTION_GAP }}>
      <SectionLabel>{m.settingsGmsLabel()}</SectionLabel>
      <div className="gm-devices-say">{m.settingsGmsSay()}</div>
      <div className="gm-devices-box">
        {view.rows.map((row) => (
          <GmRowView
            key={row.id}
            row={row}
            shown={row.id === view.shown}
            mac={row.id === view.shown ? mac : null}
            refused={refused?.id === row.id ? refused.refused : null}
            onShow={() => onShow(row.id)}
            onLeave={() => onLeave(row.id)}
          />
        ))}
      </div>
      {add}
    </div>
  );
}

function GmRowView({
  row,
  shown,
  mac,
  refused,
  onShow,
  onLeave,
}: {
  row: GmRow;
  shown: boolean;
  mac: ViewMac | null;
  refused: ShowGmRefusal | null;
  onShow: () => void;
  onLeave: () => Promise<unknown>;
}) {
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  // Picked in the switcher, the row opens with its Take over question asked.
  const [pickedInSwitcher] = useState(() => useShellStore.getState().gmTakeOver === row.id);
  useEffect(() => {
    if (pickedInSwitcher) useShellStore.setState({ gmTakeOver: null });
  }, [pickedInSwitcher]);
  // Only an offer that can take over opens asked, as the switcher offers only that one.
  const askedFromSwitcher = pickedInSwitcher && row.takeOver?.ready === true;
  const take = useTakeOver(row.id, askedFromSwitcher);
  const leave = () => {
    setLeaving(true);
    // The window starts over on the GM it shows next.
    void onLeave().catch(() => setLeaving(false));
  };
  // The shown one by its window's contact, one in the background by its link's reach.
  const away =
    mac !== null
      ? mac.contact === "lost" || mac.contact === "closed"
      : row.reach === "not-answering";
  const tone = away ? "warn" : reachTone(row);
  const detail = [
    reachWords(row),
    row.runsWork ? m.settingsGmsRunsWork() : null,
    row.listedAsWork ? m.settingsGmsListedAsWork({ name: row.name }) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  if (asking)
    return (
      <div
        className="gm-devices-row"
        data-gm-row={row.id}
        data-gm-shown={shown || undefined}
        data-leaving={row.name}
      >
        <span className="gm-devices-dot" data-tone={away ? undefined : "ok"} />
        <span className="gm-devices-text">
          <span className="gm-devices-question">
            {row.runsWork
              ? m.settingsControllingLeaveRunsWork({ name: row.name })
              : m.settingsControllingLeave({ name: row.name })}
          </span>
          {row.runsWork && !away && (
            <span className="gm-devices-question">
              {m.settingsControllingWorkGoes({ name: row.name })}
            </span>
          )}
          <span className="gm-devices-question">
            {away ? m.settingsControllingAway({ name: row.name }) : m.settingsControllingNewLink()}
          </span>
        </span>
        <Button
          variant="ghost"
          size="sm"
          autoFocus
          disabled={leaving}
          onClick={() => setAsking(false)}
        >
          {m.settingsControllingStay()}
        </Button>
        <Button
          variant="danger"
          size="sm"
          pending={leaving}
          pendingLabel={m.settingsControllingLeaving()}
          onClick={leave}
        >
          {m.settingsControllingLeaveButton()}
        </Button>
      </div>
    );
  if (
    row.takeOver &&
    (take.asking || take.taking || take.said !== null || row.takeOver.asked !== null)
  )
    return <TakeOverRowView name={row.name} offer={row.takeOver} gm={row.id} {...take} />;
  return (
    <div className="gm-devices-row" data-gm-row={row.id} data-gm-shown={shown || undefined}>
      <span className="gm-devices-dot" data-tone={row.takeOver ? "warn" : tone} />
      <span className="gm-devices-text">
        <span className="gm-devices-name">{row.name}</span>
        <span className="gm-devices-detail">{detail}</span>
        {refused && (
          <span className="gm-devices-question" role="status" data-gm-refused={refused}>
            {refusedWords(refused)}
          </span>
        )}
        {row.takeOver && (
          <>
            <span className="gm-devices-question">{takeOverWhy(row.name, row.takeOver)}</span>
            <TakeOverCopyLines name={row.name} offer={row.takeOver} now={take.now} />
          </>
        )}
      </span>
      {row.takeOver && (
        <Button
          variant="secondary"
          size="sm"
          aria-label={m.settingsGmsTakeOverNamed({ name: row.name })}
          disabled={!row.takeOver.ready}
          onClick={() => take.onAsk(true)}
        >
          {m.settingsTakeOverButton()}
        </Button>
      )}
      {!shown && row.reach !== "cannot-control" && (
        <Button
          variant="secondary"
          size="sm"
          aria-label={m.settingsGmsSwitchNamed({ name: row.name })}
          onClick={onShow}
        >
          {m.settingsGmsSwitch()}
        </Button>
      )}
      {!row.own && (
        <HoldButton
          name="leave-gm"
          size="sm"
          pending={leaving}
          pendingLabel={m.settingsControllingLeaving()}
          aria-label={m.settingsControllingLeaveNamed({ name: row.name })}
          onAsk={() => setAsking(true)}
          onDone={leave}
        >
          {m.settingsControllingLeaveButton()}
        </HoldButton>
      )}
    </div>
  );
}
