import { useState } from "react";
import { Button } from "../design";
import { HoldButton } from "../design/core/HoldButton";
import { changesOff, type ViewMac } from "../devices/viewWords";
import { joinedWhen } from "./devicesWords";
import { ReachAnotherAddress } from "./ReachAnotherAddress";
import "./devices.css";
import * as m from "@shared/i18n/messages.generated";
import { SECTION_GAP, SectionLabel } from "./settingRows";
import { SteppedDownNote, TakeOverSection, TwoHomesNote } from "./TakeOverSection";

/**
 * Settings -> Devices on a Mac that controls GM on another (design
 * skill `components/devices/RemoteControl`, docs/view.md): which Mac, when
 * this one joined it and at what address, and Leave, which asks once in
 * place with Stay focused so Enter never leaves. While it is out of reach,
 * Reach <name> at another address sits under the row.
 */
export function ControllingTab({
  mac,
  rowHidden = false,
}: {
  mac: ViewMac;
  /** Your GMs lists this one with its Leave above, so only its notes show here. */
  rowHidden?: boolean;
}) {
  const [asking, setAsking] = useState(false);
  const [leaving, setLeaving] = useState(false);
  return (
    <>
      {!rowHidden && (
        <ControllingTabView
          mac={mac}
          now={Date.now()}
          asking={asking}
          leaving={leaving}
          onAsk={setAsking}
          onLeave={() => {
            setLeaving(true);
            // The window starts over as this Mac's own first launch.
            void window.heygm.devices.leave().catch(() => setLeaving(false));
          }}
        />
      )}
      {mac.reachesAnother && (
        <ReachAnotherAddress
          name={mac.name}
          away={mac.contact === "lost" || mac.contact === "closed"}
        />
      )}
      {mac.carriedOn && <CarriedOnNote name={mac.name} />}
      {/* The link remembers a split even after it was resolved. In reach, only the live question stands. */}
      {mac.twoHomes && (!mac.moveFromView || changesOff(mac)) && (
        <TwoHomesNote name={mac.name} other={mac.twoHomes.name} />
      )}
      {mac.steppedDown && <SteppedDownNote steppedDown={mac.steppedDown} now={Date.now()} />}
      {mac.takeOver && <TakeOverSection name={mac.name} offer={mac.takeOver} />}
    </>
  );
}

/**
 * The GM's computer removed the row this window held - by a fold
 * into the row this Mac's work keeps, or the person's Remove - while that
 * work still runs for it, and the window carries on as that row
 * (docs/view.md, "A Mac that runs work").
 */
function CarriedOnNote({ name }: { name: string }) {
  return (
    <div className="gm-devices-box" data-carried-on="" style={{ marginTop: SECTION_GAP }}>
      <div className="gm-devices-row">
        <span className="gm-devices-dot" data-tone="ok" />
        <span className="gm-devices-text">
          <span className="gm-devices-question" role="status">
            {m.settingsControllingCarriedOn({ name })}
          </span>
        </span>
      </div>
    </div>
  );
}

export type ControllingTabViewProps = {
  mac: ViewMac;
  now: number;
  asking: boolean;
  leaving: boolean;
  onAsk: (asking: boolean) => void;
  onLeave: () => void;
};

export function ControllingTabView({
  mac,
  now,
  asking,
  leaving,
  onAsk,
  onLeave,
}: ControllingTabViewProps) {
  const away = mac.contact === "lost" || mac.contact === "closed";
  return (
    <div data-controlling="">
      <SectionLabel>{m.settingsControllingLabel()}</SectionLabel>
      <div className="gm-devices-say">{m.settingsControllingSay({ name: mac.name })}</div>
      <div className="gm-devices-box">
        {asking ? (
          <div className="gm-devices-row" data-leaving={mac.name}>
            <span className="gm-devices-dot" data-tone={away ? undefined : "ok"} />
            <span className="gm-devices-text">
              <span className="gm-devices-question">
                {mac.runsWork
                  ? m.settingsControllingLeaveRunsWork({ name: mac.name })
                  : m.settingsControllingLeave({ name: mac.name })}
              </span>
              {mac.runsWork && !away && (
                <span className="gm-devices-question">
                  {m.settingsControllingWorkGoes({ name: mac.name })}
                </span>
              )}
              <span className="gm-devices-question">
                {away
                  ? m.settingsControllingAway({ name: mac.name })
                  : m.settingsControllingNewLink()}
              </span>
            </span>
            <Button
              variant="ghost"
              size="sm"
              autoFocus
              disabled={leaving}
              onClick={() => onAsk(false)}
            >
              {m.settingsControllingStay()}
            </Button>
            <Button
              variant="danger"
              size="sm"
              pending={leaving}
              pendingLabel={m.settingsControllingLeaving()}
              onClick={onLeave}
            >
              {m.settingsControllingLeaveButton()}
            </Button>
          </div>
        ) : (
          <div className="gm-devices-row" data-controlling-row="">
            <span className="gm-devices-dot" data-tone={away ? "warn" : "ok"} />
            <span className="gm-devices-text">
              <span className="gm-devices-name">{mac.name}</span>
              <span className="gm-devices-detail">
                {m.settingsControllingJoined({
                  when: joinedWhen(mac.joinedAt, now),
                  address: mac.address,
                })}
              </span>
            </span>
            <HoldButton
              name="leave-gm"
              size="sm"
              pending={leaving}
              pendingLabel={m.settingsControllingLeaving()}
              aria-label={m.settingsControllingLeaveNamed({ name: mac.name })}
              onAsk={() => onAsk(true)}
              onDone={onLeave}
            >
              {m.settingsControllingLeaveButton()}
            </HoldButton>
          </div>
        )}
      </div>
    </div>
  );
}
