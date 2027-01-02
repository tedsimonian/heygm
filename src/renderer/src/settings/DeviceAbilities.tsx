import type {
  DeviceAbilities as Abilities,
  AbilityFixed,
  DeviceAbility,
} from "@shared/deviceAbilities";
import {
  approvesSecretUses,
  type DeviceView,
  namesInWords,
  userDisplayName,
  wordedDeviceLabel,
} from "@shared/devices";
import { type GmRole, lastSwitch, type MoveLeave, switchStep } from "@shared/gmRoles";
import * as m from "@shared/i18n/messages.generated";
import type { StandbyView } from "@shared/standby";
import { useEffect, useRef, useState } from "react";
import { useShellStore } from "../app/store";
import { Button, Switch } from "../design";
import { useGmName, useHereAs } from "../devices/useGmPlace";
import { leaveLine } from "./HomeMove";
import { StandbyLine } from "./Standby";

const ORDER: readonly GmRole[] = ["control", "work", "run", "runs"];

/**
 * Why a switch cannot turn: a part the device lacks (`AbilityFixed`); on
 * the computer that runs the GM, that no other computer could run
 * it, so it has nowhere to move to; or, for Can run and Runs on another
 * computer, that it is being removed or is settling, which the GM
 * never moves to or names a copy on (`GmSwitches.held`).
 */
type Fixed = AbilityFixed | "no-other-computer" | "removing" | "settling";
type OneSwitch = { on: boolean; fixed?: Fixed | undefined };

/** The row's first two switches for the GM's own computer: Can take work is fixed on. */
export const HOME_ABILITIES: Abilities = {
  control: { on: true },
  work: { on: true, fixed: "runner-work" },
};

/**
 * Can run and Runs your GM are absent on a pairing without
 * `move-from-a-view` (docs/devices.md, "What a computer can do").
 */
export type GmSwitches = {
  /** Can run: a copy kept there, or this computer itself where it runs the GM. */
  run: OneSwitch;
  runs: boolean;
  /** Where its copy stands, shown under Can run while it keeps one, as of `now`. */
  standby?: StandbyView | undefined;
  now: number;
  /** The computers the GM could move to, for the computer that runs it. */
  candidates?: readonly DeviceView[];
  /** Turns Can run on another computer: keeps a copy there, or stops it. */
  onRun?: (on: boolean) => Promise<{ ok: boolean; text?: string }>;
  /** Opens the move's Ready list for `deviceId`, leaving this computer as `leave` says. */
  onMove: (deviceId: string, leave: MoveLeave) => void;
  /** Opens its Ready to take over list. */
  onReady?: () => void;
  /** Being removed, when Can run and Runs read off, or settling as its row says: neither turns. */
  held?: "removing" | "settling" | undefined;
};

/** `user` names another user on this computer by its macOS user, as its row's summary does. */
function fixedLine(fixed: Fixed, label: string, user: string | undefined): string {
  switch (fixed) {
    case "phone":
      return m.settingsDevicesAbilityFixedPhone();
    case "another-user":
      return m.settingsDevicesAbilityFixedAnotherUser({
        device: user ? userDisplayName(user) : label,
      });
    case "own-gm":
      return m.settingsDevicesAbilityFixedOwnGm();
    case "same-computer":
      return m.settingsDevicesAbilityFixedSameComputer();
    case "joined-before":
      return m.settingsDevicesAbilityFixedJoinedBefore();
    case "runs-gm":
      return m.settingsDevicesAbilityFixedRunsGm();
    case "runner-work":
      return m.settingsDevicesAbilityFixedRunnerWork();
    case "no-other-computer":
      return m.settingsDevicesAbilityFixedNoOtherComputer();
    case "removing":
      return m.settingsDevicesAbilityFixedRemoving();
    case "settling":
      return m.settingsDevicesAbilityFixedSettling();
    case "policy":
      return m.settingsDevicesAbilityFixedPolicy();
  }
}

/**
 * What the row leads its summary with when only one of Can control, Can
 * take work and Can run is on (docs/devices.md, "What a computer can do");
 * nothing while more are on or a switch is off only because the device
 * lacks the part. `keepsCopy`: Can run is on, a copy kept there.
 */
export function abilitiesLead(abilities: Abilities | undefined, keepsCopy: boolean): string | null {
  if (!abilities) return null;
  const { control, work } = abilities;
  if (keepsCopy) return control.on || work.on ? null : m.settingsDevicesKeepsCopyOnly();
  if (control.on && !work.on && !work.fixed) return m.settingsDevicesControlsOnly();
  if (work.on && !control.on && !control.fixed) return m.settingsDevicesTakesWorkOnly();
  return null;
}

type Asking =
  | { role: GmRole; kind: "off" }
  | { role: GmRole; kind: "last" }
  | { role: GmRole; kind: "where"; leave: MoveLeave };

/**
 * A device's switches in view on its row, under its facts (docs/devices.md,
 * "What a computer can do"): Can control your GM and Can take work,
 * then, where the pairing supports it, Can run your GM and Runs
 * your GM, each with one line. A switch the device lacks the part
 * for is fixed, says why, and stays a Tab stop. Turning one on asks
 * nothing, except Runs, which opens the move's Ready list; turning one off
 * asks in place first, turning off the last one asks to remove the device
 * instead, and on the computer that runs the GM, turning off Runs,
 * Can run or Can control asks which computer it moves to
 * (`switchStep`). Escape closes a question and gives focus back to its
 * switch.
 */
export function DeviceAbilities({
  device,
  abilities,
  gm,
  askFirst,
  onAskedFirst,
  onAskRemove,
  keepsCopy = false,
}: {
  /** Absent for the GM's own computer. */
  device?: DeviceView;
  abilities: Abilities;
  /** Can run and Runs; absent in another computer's window. */
  gm?: GmSwitches | undefined;
  /** A card's button arrived to turn this switch off: its question opens at once. */
  askFirst?: DeviceAbility | undefined;
  /** Its question opened: the arrival is spent, so going back to Devices asks nothing. */
  onAskedFirst?: (() => void) | undefined;
  onAskRemove?: (deviceId: string) => void;
  /** Can run is on there: a copy kept, as every window's list of copies says. */
  keepsCopy?: boolean;
}) {
  const gmName = useGmName();
  const here = useHereAs();
  // Only asked in that computer's own window is it the one in use now.
  const ownEntry = useShellStore((s) =>
    s.thisMac?.role === "view" ? s.thisMac.deviceId : undefined,
  );
  const place = gmName ?? m.placeThisComputer();
  const label = device ? wordedDeviceLabel(device) : place;
  const runsHere = !device;
  // This computer takes its own sentence: a language bends it where it leaves a name alone.
  const ownRow = runsHere && gmName === null;
  const candidates = gm?.candidates ?? [];
  const [asking, setAsking] = useState<Asking | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [pending, setPending] = useState<GmRole | null>(null);
  const switches = useRef<Partial<Record<GmRole, HTMLDivElement | null>>>({});
  const refocus = useRef<GmRole | null>(null);

  // The computer that runs the GM turns off a switch only by moving it.
  const nowhere: Fixed | undefined =
    runsHere && gm && candidates.length === 0 ? "no-other-computer" : undefined;
  const shown: Partial<Record<GmRole, OneSwitch>> = {
    // A window on an older home cannot move it to turn control off.
    control: runsHere ? { on: true, fixed: gm ? nowhere : "runs-gm" } : abilities.control,
    work: abilities.work,
    ...(gm
      ? {
          run: runsHere
            ? { on: true, fixed: nowhere }
            : {
                on: gm.run.on && gm.held !== "removing",
                fixed: gm.held ?? gm.run.fixed,
              },
          runs: runsHere
            ? { on: true, fixed: nowhere }
            : { on: gm.runs, fixed: gm.held ?? gm.run.fixed },
        }
      : {}),
  };
  const roles = ORDER.filter((role) => shown[role] !== undefined);

  const lastIf = (role: GmRole): boolean =>
    !runsHere &&
    lastSwitch({ control: abilities.control.on, work: abilities.work.on, run: keepsCopy }, role);

  // Opened once per arrival, which is then spent; a later list read keeps the question as it is.
  // biome-ignore lint/correctness/useExhaustiveDependencies: the arrival alone opens it.
  useEffect(() => {
    if (!askFirst) return;
    onAskedFirst?.();
    if (!device || !abilities[askFirst].on || abilities[askFirst].fixed) return;
    setAsking(
      lastIf(askFirst) ? { role: askFirst, kind: "last" } : { role: askFirst, kind: "off" },
    );
  }, [askFirst]);

  useEffect(() => {
    if (asking || !refocus.current) return;
    const role = refocus.current;
    refocus.current = null;
    switches.current[role]?.querySelector<HTMLElement>('[role="switch"]')?.focus();
  }, [asking]);

  const close = (role: GmRole) => {
    refocus.current = role;
    setAsking(null);
  };

  const turnAbility = (ability: DeviceAbility, on: boolean) => {
    if (!device) return;
    setProblem(null);
    setPending(ability);
    void window.heygm.devices
      .setAbility(device.id, ability, on)
      .then((answer) => {
        if (answer.ok) return;
        if (answer.refused === "last") setAsking({ role: ability, kind: "last" });
        else if (answer.refused === "unreadable") setProblem(m.settingsDevicesAbilityUnreadable());
      })
      // A window turning off its own control is cut as the GM keeps
      // it, before the answer can come back: that lost answer is the change.
      .catch(() => {
        if (!(ability === "control" && !on && device.id === ownEntry))
          setProblem(m.settingsSaveFailed());
      })
      .finally(() => setPending(null));
  };

  const turnRun = (on: boolean) => {
    if (!gm?.onRun) return;
    setProblem(null);
    setPending("run");
    void gm
      .onRun(on)
      .then((answer) => {
        if (!answer.ok) setProblem(answer.text ?? m.settingsSaveFailed());
      })
      .catch(() => setProblem(m.settingsSaveFailed()))
      .finally(() => setPending(null));
  };

  const turn = (role: GmRole, on: boolean) => {
    if (role === "run") turnRun(on);
    else if (role !== "runs") turnAbility(role, on);
  };

  const press = (role: GmRole, on: boolean) => {
    const step = switchStep({ id: device?.id ?? "", runs: runsHere }, role, on);
    if (step.kind === "none") return;
    if (step.kind === "move") {
      gm?.onMove(step.to, step.leave);
      return;
    }
    if (step.kind === "ask-where") {
      setAsking({ role, kind: "where", leave: step.leave });
      return;
    }
    if (on) turn(role, true);
    else setAsking(lastIf(role) ? { role, kind: "last" } : { role, kind: "off" });
  };

  const question = (open: Asking): string[] => {
    if (open.kind === "last") return [m.settingsDevicesLastAbilityAsk({ device: label })];
    if (open.kind === "where")
      return [
        gmName ? m.settingsDevicesMoveFrom({ device: gmName }) : m.settingsDevicesMoveWhereAsk(),
        here(leaveLine(open.leave)),
      ];
    if (open.role === "run") return [m.settingsDevicesRunOffAsk({ device: label, home: place })];
    if (open.role === "work") {
      const runs = device?.runs ?? [];
      return [
        m.settingsDevicesWorkOffAsk({ device: label }),
        ...(runs.length > 0
          ? [m.settingsDevicesWorkOffProjects({ projects: namesInWords(runs), home: place })]
          : []),
      ];
    }
    return [
      m.settingsDevicesControlOffAsk({ device: label }),
      ...(device && approvesSecretUses(device) ? [m.settingsDevicesControlOffSecrets()] : []),
      ...(device && device.id === ownEntry ? [m.settingsDevicesControlOffHere()] : []),
    ];
  };

  const words = (role: GmRole, one: OneSwitch) => {
    switch (role) {
      case "control":
        return {
          title: m.settingsDevicesAbilityControl(),
          named: ownRow
            ? m.settingsDevicesAbilityControlNamedHere()
            : m.settingsDevicesAbilityControlNamed({ device: label }),
          line: m.settingsDevicesAbilityControlLine(),
        };
      case "work":
        return {
          title: m.settingsDevicesAbilityWork(),
          named: ownRow
            ? m.settingsDevicesAbilityWorkNamedHere()
            : m.settingsDevicesAbilityWorkNamed({ device: label }),
          line: m.settingsDevicesAbilityWorkLine(),
        };
      case "run":
        return {
          title: m.settingsDevicesAbilityRun(),
          named: ownRow
            ? m.settingsDevicesAbilityRunNamedHere()
            : m.settingsDevicesAbilityRunNamed({ device: label }),
          line: runsHere
            ? m.settingsDevicesAbilityRunHereLine()
            : m.settingsDevicesAbilityRunLine(),
        };
      case "runs":
        return {
          title: m.settingsDevicesAbilityRuns(),
          named: ownRow
            ? m.settingsDevicesAbilityRunsNamedHere()
            : m.settingsDevicesAbilityRunsNamed({ device: label }),
          line: gmName
            ? one.on
              ? m.settingsDevicesAbilityRunsOn({ device: label })
              : m.settingsDevicesAbilityMoveTo({ device: label })
            : one.on
              ? m.settingsDevicesAbilityRunsHereLine()
              : m.settingsDevicesAbilityRunsLine(),
        };
    }
  };

  return (
    <fieldset className="gm-device-abilities" data-device-abilities={device?.id ?? "this"}>
      <legend className="gm-device-abilities-label">{m.settingsDevicesAbilities()}</legend>
      {roles.map((role) => {
        const one = shown[role] as OneSwitch;
        const said = words(role, one);
        const line = one.fixed ? fixedLine(one.fixed, label, device?.user) : said.line;
        const open = asking?.role === role ? asking : null;
        const standby = role === "run" && !runsHere ? gm?.standby : undefined;
        return (
          // biome-ignore lint/a11y/noStaticElementInteractions: Escape bubbles from the question's buttons.
          <div
            key={role}
            className="gm-device-ability"
            data-ability={role}
            data-on={one.on ? "" : undefined}
            data-fixed={one.fixed}
            ref={(node) => {
              switches.current[role] = node;
            }}
            onKeyDown={(event) => {
              if (event.key !== "Escape" || !open) return;
              event.stopPropagation();
              close(role);
            }}
          >
            <span className="gm-device-ability-text">
              <span className="gm-device-ability-title">{said.title}</span>
              {!open && (
                <span className="gm-device-ability-line" data-ability-line="">
                  {line}
                </span>
              )}
              {!open && standby && (
                <span className="gm-device-ability-standby">
                  <StandbyLine view={standby} now={gm?.now ?? 0} />
                  {gm?.onReady && (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={m.settingsDevicesStandbyReadyNamed({ device: label })}
                      data-standby-ready-open={device?.id}
                      onClick={gm.onReady}
                    >
                      {m.settingsDevicesStandbyReady()}
                    </Button>
                  )}
                </span>
              )}
            </span>
            <Switch
              checked={one.on}
              aria-label={said.named}
              off={one.fixed !== undefined || (!device && !gm)}
              note={one.fixed ? line : undefined}
              disabled={pending !== null}
              onChange={(on) => press(role, on)}
            />
            {open && (
              <div className="gm-device-ability-question" data-ability-question={role}>
                {question(open).map((text) => (
                  <span key={text} className="gm-devices-question">
                    {text}
                  </span>
                ))}
                <span className="gm-device-ability-acts">
                  <Button variant="ghost" size="sm" autoFocus onClick={() => close(role)}>
                    {open.kind === "last"
                      ? m.settingsDevicesKeepIt()
                      : m.settingsDevicesAbilityKeepOn()}
                  </Button>
                  {open.kind === "last" ? (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setAsking(null);
                        if (device) onAskRemove?.(device.id);
                      }}
                    >
                      {m.settingsDevicesRemoveButton()}
                    </Button>
                  ) : open.kind === "where" ? (
                    candidates.map((candidate) => (
                      <Button
                        key={candidate.id}
                        variant="secondary"
                        size="sm"
                        data-move-to={candidate.id}
                        aria-label={m.settingsDevicesMoveHereNamed({
                          device: wordedDeviceLabel(candidate),
                        })}
                        onClick={() => {
                          setAsking(null);
                          gm?.onMove(candidate.id, open.leave);
                        }}
                      >
                        {m.settingsDevicesMoveTo({ device: wordedDeviceLabel(candidate) })}
                      </Button>
                    ))
                  ) : (
                    <Button
                      variant="danger"
                      size="sm"
                      data-ability-turn-off={role}
                      onClick={() => {
                        close(role);
                        turn(role, false);
                      }}
                    >
                      {m.settingsDevicesAbilityTurnOff()}
                    </Button>
                  )}
                </span>
              </div>
            )}
          </div>
        );
      })}
      {problem && (
        <span className="gm-device-ability-problem" role="alert">
          {problem}
        </span>
      )}
    </fieldset>
  );
}
