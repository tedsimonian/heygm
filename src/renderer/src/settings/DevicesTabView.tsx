import { anotherUserHere } from "@shared/deviceNames";
import {
  type DeviceView,
  deviceRunsWork,
  isPhone,
  ownNameOf,
  wordedDeviceLabel,
} from "@shared/devices";
import { type MoveLeave, moveCandidates, runFixedFor } from "@shared/firstMateRoles";
import { formatNumber } from "@shared/i18n/format";
import * as m from "@shared/i18n/messages.generated";
import type { RemoteKind } from "@shared/remoteAccess";
import { remoteAllowsLine } from "@shared/remoteAccessWords";
import { PHONE_APPS_LISTED } from "@shared/sitePages";
import { Fragment, type ReactNode, useEffect, useRef, useState } from "react";
import { MacPrompt } from "../devices/MacPrompt";
import { addOpen, RemoteAllowsNotice } from "./remoteAllows";
import "../accounts/connectChips.css";
import { useShellStore } from "../app/store";
import { Button, RowMenu } from "../design";
import { thisDesktop } from "../design/core/desktop";
import { focusMoved, focusShowsRing } from "../design/focus";
import { AdminStep } from "../devices/AdminStep";
import { useFirstMateName, useHereAs } from "../devices/useFirstMatePlace";
import { changesOff, isView } from "../devices/viewWords";
import { DeviceAbilities, type FirstMateSwitches, HOME_ABILITIES } from "./DeviceAbilities";
import { RenameQuestion, THIS_ROW } from "./DeviceRename";
import { AddressChange, CarryQuestion, DeviceRow, RemoveQuestion } from "./DeviceRow";
import {
  AddingRow,
  AddressQuestion,
  ConfirmQuestion,
  LeaveQuestion,
  PasswordQuestion,
} from "./DevicesAdd";
import {
  FirewallLine,
  homeFirewallOf,
  LinkPanelView,
  panelForAnotherComputer,
  usePanelReveal,
  WaysSection,
} from "./DevicesLinks";
import { DeviceTopology } from "./DeviceTopology";
import { DirectedLine } from "./DirectedLine";
import { deviceStatus } from "./devicesWords";
import { readTailnets } from "./deviceTailnet";
import { HomeMoveQuestion, useHomeMove } from "./HomeMove";
import { ThisComputerAlone } from "./LocalTailscaleRow";
import { StandbyQuestion, useStandbyViews } from "./Standby";
import { KeepHomeQuestion } from "./TakeOverSection";
import { TakeoverAddresses } from "./TakeoverAddresses";
import { WorkHoursLine } from "./WorkHoursLine";
import "./devices.css";
import { AddedAddresses } from "./AddedAddresses";
import type { DevicesTabViewProps } from "./devicesState";
import { thisFacts, useOwnComputerNames } from "./ownComputerNames";
import { MoreOptions, PlaceHead } from "./pages/pageParts";
import { SettingError, SettingRow } from "./settingRows";
import { WhileItWorks } from "./WhileItWorks";

/**
 * Settings -> Devices as drawn from its props (design skill
 * components/devices/DevicesTab, docs/devices.md): this computer's row, the
 * map, the inspector with the question that holds it, and the add buttons.
 * `DevicesTab.tsx` reads the stores and answers that fill the props.
 */

const plusIcon = (
  <svg
    width="12"
    height="12"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="1.5"
    strokeLinecap="round"
    aria-hidden="true"
  >
    <path d="M12 5v14M5 12h14" />
  </svg>
);

/**
 * The places Devices keeps behind its rows, each shown alone under a way back
 * (docs/devices.md, "Your devices"). One computer's own is not here: it is
 * shown while that computer is the selected one.
 */
export type DevicesPlace = "list" | "here" | "add" | "network" | "gm";

export function canEditAddress(device: DeviceView): boolean {
  return Boolean(device.remoteLogin || device.heldOnLocalNetwork);
}

export function DevicesTabView(
  given: DevicesTabViewProps & {
    remoteOff?: boolean;
    /** The kinds the organization's list leaves open, when it limits them (docs/managed-policy.md). */
    remoteAllows?: readonly RemoteKind[];
    policyPending?: boolean;
    policyFailed?: boolean;
    selection?: string | null;
    onSelect?: (id: string | null) => void;
    place?: DevicesPlace;
    onPlace?: (place: DevicesPlace) => void;
    /** What a computer that controls another's GM says of that one, over the list. */
    controlling?: ReactNode;
  },
) {
  // One the home follows the update of reads as one updating at a click here,
  // even when Devices opened mid-update (`computer-updating.md`).
  const followed = given.devices
    .filter((device) => device.updating && !given.updating.includes(device.id))
    .map((device) => device.id);
  const here = useHereAs();
  const firstMateName = useFirstMateName();
  const thisMac = useShellStore((s) => s.thisMac);
  const fromAView = isView(thisMac);
  const canMove = !fromAView || (thisMac.moveFromView === true && !changesOff(thisMac));
  const props: typeof given = {
    ...given,
    ...(followed.length > 0 ? { updating: [...given.updating, ...followed] } : {}),
    tailnets: readTailnets(
      given.tailscale,
      given.addresses?.addresses.some((entry) => entry.network === "private") ?? false,
      given.deviceTailscales,
    ),
    homePlace: firstMateName ?? m.placeThisComputer(),
  };
  const { addresses, busy, problem } = props;
  const devices = props.devices;
  const firewall = homeFirewallOf(addresses);
  const homeMove = useHomeMove(devices, canMove);
  const reveal = usePanelReveal(props);
  const standbyViews = useStandbyViews();
  const standbys = new Map(standbyViews.standbys.map((view) => [view.deviceId, view]));
  const [standbyAsking, setStandbyAsking] = useState<string | null>(null);
  useEffect(() => {
    setStandbyAsking((id) => (devices.some((device) => device.id === id) ? id : null));
  }, [devices]);
  const [renaming, setRenaming] = useState<string | null>(null);
  useEffect(() => {
    setRenaming((id) =>
      id === THIS_ROW || devices.some((device) => device.id === id) ? id : null,
    );
  }, [devices]);
  const [ownNames, readOwnNames] = useOwnComputerNames(devices);
  const home = firstMateName ?? m.settingsDevicesThisComputerAlone();
  const localUsers = devices.filter((device) => deviceRunsWork(device.kind) && device.onThisMac);
  const peers = devices.filter((device) => !localUsers.includes(device));
  const changing = devices.find(
    (device) => device.id === props.changing && canEditAddress(device),
  )?.id;
  // A question can hold selection only while its inspector can still render it.
  const packageOwner = devices.find((device) => device.id === props.packageUpdate?.id)?.id;
  const cancelWorker = () => props.onCancelWorkerUpdate?.();
  const carryRow = props.carrying?.row;
  const asked = [
    packageOwner,
    props.removing,
    carryRow,
    changing,
    canMove ? standbyAsking : null,
    canMove ? homeMove.asking : null,
    renaming,
  ].find((id) => id === THIS_ROW || devices.some((device) => device.id === id));
  // A question the person went back from while its work goes on, which no longer holds the page.
  const [left, setLeft] = useState<string | null>(null);
  // Work that stops to ask holds the page again, so its question is never missed.
  const workerAsks =
    !!props.workerAskingAddress || !!props.workerConfirming || !!props.workerPasswording;
  const asksAgain = asked === packageOwner ? workerAsks : !homeMove.progress;
  if (left !== null && (asked !== left || asksAgain)) setLeft(null);
  const question = asked === left ? undefined : asked;
  // An update's password is asked on the page of the computer it updates; any
  // other password belongs to a computer being added.
  const passwordOwner = devices.find((device) => device.id === props.passwording?.deviceId)?.id;
  // A computer being added asks on the Add page, also when the add began on another computer's own page.
  const addAsks =
    (props.askingAddress && !props.packageUpdate) ||
    !!props.confirming ||
    (!!props.passwording && !passwordOwner) ||
    !!props.leaving;
  const selected = devices.find(
    (device) =>
      device.id === (question ?? (addAsks ? undefined : props.selection) ?? passwordOwner),
  );
  const selectedPeer = selected && !localUsers.includes(selected) ? selected : null;
  // A question opens the place that asks it, whoever asked.
  const place: DevicesPlace | "peer" = selectedPeer
    ? "peer"
    : question || selected
      ? "here"
      : addAsks
        ? "add"
        : (props.place ?? "list");
  const inspector = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLElement | null>(null);
  // The row whose ⋯ opened the question: a rename redraws that ⋯ under a new label.
  const triggerRow = useRef<string | null>(null);
  const select = (id: string | null) => {
    // Keep an open question and its side effects owned by the same inspector.
    if (
      (question || inspector.current?.querySelector('[data-secret-question="device"]')) &&
      id !== (selectedPeer?.id ?? null)
    )
      return;
    props.onSelect?.(id);
  };
  useEffect(() => {
    if (!question && trigger.current) {
      const source = trigger.current;
      const row = triggerRow.current;
      trigger.current = null;
      triggerRow.current = null;
      const replacement = source.isConnected
        ? source
        : (Array.from(inspector.current?.querySelectorAll<HTMLElement>("button") ?? []).find(
            (button) =>
              button.getAttribute("aria-label") === source.getAttribute("aria-label") &&
              button.textContent === source.textContent,
          ) ??
          (row
            ? inspector.current?.querySelector<HTMLElement>(
                `[data-device-row="${CSS.escape(row)}"] [aria-haspopup="menu"]`,
              )
            : undefined));
      replacement?.focus();
    }
  }, [question]);
  const ask =
    <T,>(open: (id: T | null) => void) =>
    (id: T | null) => {
      if (id && packageOwner) return;
      if (
        id &&
        document.activeElement instanceof HTMLElement &&
        inspector.current?.contains(document.activeElement)
      ) {
        trigger.current = document.activeElement;
        triggerRow.current =
          document.activeElement.closest("[data-device-row]")?.getAttribute("data-device-row") ??
          null;
      }
      open(id);
    };
  const moveTo = (deviceId: string, leave: MoveLeave) =>
    ask((id: string | null) => homeMove.ask(id, leave))(deviceId);
  const firstMateOf = (device: DeviceView): FirstMateSwitches | undefined => {
    // A work service whose work could not join the first mate beside it is on that same computer.
    if (!canMove || device.joinFailed) return undefined;
    const standby = standbys.get(device.id);
    const fixed = standby ? undefined : runFixedFor(device);
    return {
      run: { on: standby !== undefined, ...(fixed ? { fixed } : {}) },
      runs: false,
      standby,
      now: props.now,
      onRun: (on) => window.heygm.devices.standby.name(device.id, on),
      onMove: moveTo,
      onReady: () => ask(setStandbyAsking)(device.id),
    };
  };
  /** Closes the open question, as its own Cancel does; false when none is open or its work goes on. */
  const closeQuestion = (): boolean => {
    if (!question || (question === homeMove.asking && homeMove.progress)) return false;
    if (question === packageOwner) {
      if (!workerAsks) return false;
      cancelWorker();
    } else if (question === props.removing) props.onAskRemove(null);
    else if (question === carryRow) props.onAskCarry?.(null);
    else if (question === changing) props.onAskChangeAddress(null);
    else if (question === standbyAsking) setStandbyAsking(null);
    else if (question === renaming) setRenaming(null);
    else homeMove.ask(null);
    return true;
  };
  const back = () => {
    if (props.leaving) props.onCancelLeave();
    // Only a question this page shows ends with it.
    const asksHere = !props.passwording || !passwordOwner || passwordOwner === selected?.id;
    if (
      asksHere &&
      (props.confirming || props.passwording || (props.askingAddress && !props.packageUpdate))
    )
      props.onCancelAddress();
    if (question && !closeQuestion()) setLeft(question);
    trigger.current = null;
    returnTo.current = { id: selectedPeer ? selectedPeer.id : place, ring: focusShowsRing() };
    props.onSelect?.(null);
    props.onPlace?.("list");
  };
  // Back in the list, focus is on the row that opened the place.
  const returnTo = useRef<{ id: string; ring: boolean } | null>(null);
  useEffect(() => {
    const from = returnTo.current;
    if (place !== "list" || from === null) return;
    returnTo.current = null;
    const row = reveal.tab.current?.querySelector<HTMLElement>(
      `[data-devices-open="${CSS.escape(from.id)}"]`,
    );
    if (row) focusMoved(row, from.ring);
  }, [place, reveal.tab]);
  // Its own name, never "This computer": each language's sentences take a name in place.
  const ownLabel = ownNames ? (ownNames.chosen ?? ownNames.name) : home;
  const ownWhile = (
    <WhileItWorks
      computerId={null}
      label={ownLabel}
      awake={ownNames?.awake}
      scheduler={ownNames?.scheduler}
      onChanged={readOwnNames}
    />
  );
  const ownRow =
    renaming === THIS_ROW && ownNames ? (
      <RenameQuestion
        row={THIS_ROW}
        ownName={ownNames.name}
        shown={ownNames.chosen ?? ownNames.name}
        onClose={(saved) => {
          if (saved) readOwnNames();
          setRenaming(null);
        }}
      />
    ) : (
      <div className="fm-devices-row" data-device-row={THIS_ROW}>
        <span className="fm-devices-dot" data-tone="ok" />
        <span className="fm-devices-text">
          <span className="fm-devices-name">{home}</span>
          <span className="fm-devices-detail">{thisFacts(fromAView, ownNames)}</span>
          <DirectedLine directions={props.directions} computerId={null} />
        </span>
        {ownNames && (
          <RowMenu
            className="fm-devices-more"
            label={
              firstMateName
                ? m.settingsDevicesRowActions({ device: firstMateName })
                : m.settingsDevicesRowActionsHere()
            }
            items={[
              {
                id: "rename",
                label: m.settingsDevicesRename(),
                onSelect: () => ask(setRenaming)(THIS_ROW),
              },
            ]}
          />
        )}
      </div>
    );
  if (given.remoteOff)
    return (
      <div data-devices="" ref={reveal.tab}>
        {(!given.policyPending || given.policyFailed) && (
          <div className="fm-devices-say" data-devices-remote-policy="" role="status">
            {given.policyFailed ? m.settingsPolicyUnreadable() : remoteAllowsLine([])}
          </div>
        )}
        {problem && <SettingError error={here(problem)} surface="devices" />}
        {canMove && standbyViews.twoHomes && (
          <KeepHomeQuestion other={standbyViews.twoHomes} localOnly />
        )}
        <div className="fm-devices-box" data-devices-list="">
          {ownRow}
          {renaming !== THIS_ROW && ownWhile}
          {devices.map((device) => (
            <div className="fm-devices-row" data-device-row={device.id} key={device.id}>
              <span className="fm-devices-dot" />
              <span className="fm-devices-text">
                <span className="fm-devices-name">{wordedDeviceLabel(device)}</span>
              </span>
            </div>
          ))}
        </div>
        {homeMove.progress?.startHere &&
          devices
            .filter((device) => device.id === homeMove.progress?.deviceId)
            .map((device) => (
              <HomeMoveQuestion
                key={device.id}
                device={device}
                progress={homeMove.progress}
                onClose={() => homeMove.ask(null)}
              />
            ))}
      </div>
    );

  const homeFirstMate: FirstMateSwitches | undefined = !canMove
    ? undefined
    : {
        run: { on: true },
        runs: true,
        now: props.now,
        candidates: moveCandidates(devices),
        onMove: moveTo,
      };
  const progressFor = (device: DeviceView): string | null => {
    const adding = props.adding.find((each) => each.deviceId === device.id);
    const download = (adding?.copy ?? props.updateCopy?.[device.id])?.download;
    if (download?.total && download.total > 0)
      return m.settingsDevicesMapDownloading({
        percent: formatNumber(Math.min(1, download.received / download.total), {
          style: "percent",
        }),
      });
    if (device.restarting) return m.settingsDevicesMapRestarting();
    if (props.updating.includes(device.id)) return m.settingsDevicesMapUpdating();
    if (
      adding ||
      props.moving.some((each) => each.deviceId === device.id) ||
      device.workSetup?.state === "starting"
    )
      return m.settingsDevicesSettingUp();
    return null;
  };
  const peerAbout = (device: DeviceView): string =>
    progressFor(device) ??
    (device.removal ? m.settingsDevicesShowProgress() : deviceStatus(device, props.now).text);
  const open = (id: string, title: string, about: ReactNode, onOpen: () => void) => (
    <SettingRow
      key={id}
      id={`open-${id}`}
      title={title}
      description={about}
      control={
        <Button
          variant="secondary"
          data-devices-open={id}
          aria-label={m.settingsOpenNamed({ name: title })}
          onClick={onOpen}
        >
          {m.settingsCommunityOpen()}
        </Button>
      }
    />
  );
  const goTo = (next: DevicesPlace) => () => props.onPlace?.(next);
  const heads: Record<Exclude<typeof place, "list" | "gm">, { title: string; about: string }> = {
    here: { title: home, about: m.settingsDevicesHereAbout() },
    peer: {
      title: selectedPeer ? wordedDeviceLabel(selectedPeer) : "",
      about: selectedPeer ? peerAbout(selectedPeer) : "",
    },
    add: { title: m.settingsDevicesAddTitle(), about: m.settingsDevicesAddAbout() },
    network: { title: m.settingsDevicesNetwork(), about: m.settingsDevicesNetworkAbout() },
  };
  return (
    <div data-devices={place} ref={reveal.tab}>
      {place !== "list" && place !== "gm" && (
        <PlaceHead
          key={selectedPeer?.id ?? place}
          page={m.settingsPageDevices()}
          {...heads[place]}
          onBack={back}
        />
      )}
      <LinkPanelView {...props} />
      {problem && (
        <div style={{ marginBottom: 16 }}>
          <SettingError error={here(problem)} surface="devices" />
        </div>
      )}
      {canMove && standbyViews.twoHomes && <KeepHomeQuestion other={standbyViews.twoHomes} />}
      {place === "list" && (
        <div data-settings-rows="" data-devices-list="">
          <MacPrompt />
          {props.controlling}
          {open("here", home, m.settingsDevicesHereAbout(), goTo("here"))}
          {peers.map((device) =>
            open(device.id, wordedDeviceLabel(device), peerAbout(device), () => {
              setLeft(null);
              props.onSelect?.(device.id);
            }),
          )}
          {props.adding
            .filter((mac) => !props.devices.some((device) => device.id === mac.deviceId))
            .map((mac) => (
              <AddingRow key={mac.address} mac={mac} />
            ))}
          {open("add", m.settingsDevicesAddTitle(), m.settingsDevicesAddAbout(), goTo("add"))}
          <MoreOptions>
            {open(
              "gm",
              m.settingsDevicesAnotherGm(),
              m.settingsDevicesAnotherGmAbout(),
              goTo("gm"),
            )}
            {open(
              "network",
              m.settingsDevicesNetwork(),
              m.settingsDevicesNetworkAbout(),
              goTo("network"),
            )}
          </MoreOptions>
        </div>
      )}
      {place === "network" && (
        <div data-devices-network="">
          <DeviceTopology
            home={home}
            peers={peers}
            tailnets={props.tailnets ?? readTailnets(null, false, undefined)}
            progressFor={progressFor}
            onSelect={(id) => (id === null ? props.onPlace?.("here") : select(id))}
          />
          <div className="fm-devices-box">
            <WaysSection {...props} />
            {firewall && !panelForAnotherComputer(props.panel) && (
              <FirewallLine firewall={firewall} under="address" />
            )}
            <AddedAddresses addresses={addresses} />
          </div>
        </div>
      )}
      {(place === "here" || place === "peer") && (
        <div className="fm-devices-box">
          {/* biome-ignore lint/a11y/noStaticElementInteractions: Escape bubbles from the inspector controls. */}
          <div
            ref={inspector}
            data-device-inspector=""
            onKeyDown={(event) => {
              if (event.key !== "Escape" || (question === homeMove.asking && homeMove.progress))
                return;
              // A row's ⋯ menu owns its own Escape: it closes the menu, never the question beside it.
              const from = event.target as HTMLElement;
              if (from.closest('[role="menu"]') || from.getAttribute("aria-expanded") === "true")
                return;
              const approval = inspector.current?.querySelector<HTMLButtonElement>(
                '[data-secret-question="device"] button',
              );
              if (approval) {
                event.stopPropagation();
                approval.click();
                return;
              }
              if (closeQuestion()) event.stopPropagation();
            }}
          >
            {!selectedPeer && (
              <>
                {ownRow}
                {renaming !== THIS_ROW && (
                  <DeviceAbilities abilities={HOME_ABILITIES} firstMate={homeFirstMate} />
                )}
                {renaming !== THIS_ROW && (
                  <WorkHoursLine
                    computerId={null}
                    device={ownLabel}
                    hours={ownNames?.workHours}
                    onSaved={readOwnNames}
                  />
                )}
                {renaming !== THIS_ROW && ownWhile}
                <AdminStep source={{ kind: "linger" }} />
                {localUsers.length > 0 && (
                  <div className="fm-devices-local-users">{m.settingsDevicesLocalUsers()}</div>
                )}
                {props.thisComputerAlone && <ThisComputerAlone home={home} />}
              </>
            )}
            {(selectedPeer ? [selectedPeer] : localUsers).map((device) => (
              <Fragment key={device.id}>
                {props.removing === device.id ? (
                  <RemoveQuestion device={device} {...props} />
                ) : props.carrying && carryRow === device.id ? (
                  <CarryQuestion {...props} ask={props.carrying} />
                ) : changing === device.id ? (
                  <AddressChange device={device} {...props} />
                ) : renaming === device.id ? (
                  <RenameQuestion
                    row={device.id}
                    ownName={wordedDeviceLabel({
                      ...device,
                      name: ownNameOf(device),
                      ownName: undefined,
                    })}
                    shown={wordedDeviceLabel(device)}
                    onClose={() => setRenaming(null)}
                  />
                ) : (
                  <>
                    <DeviceRow
                      {...props}
                      device={device}
                      busy={packageOwner ? "link" : props.busy}
                      onAskRemove={ask(props.onAskRemove)}
                      onAskCarry={props.onAskCarry ? ask(props.onAskCarry) : undefined}
                      onAskChangeAddress={ask(props.onAskChangeAddress)}
                      standby={standbys.get(device.id)}
                      firstMate={firstMateOf(device)}
                      onAskRename={ownNames ? ask(setRenaming) : undefined}
                      askAbility={
                        props.abilityAsk?.deviceId === device.id
                          ? props.abilityAsk.ability
                          : undefined
                      }
                      onAbilityAsked={props.onAbilityAsked}
                    />
                    {props.passwording && passwordOwner === device.id && (
                      <PasswordQuestion {...props} question={props.passwording} />
                    )}
                    {props.packageUpdate?.id === device.id && workerAsks && (
                      <div className="fm-devices-worker-update" data-worker-update={device.id}>
                        {props.workerAskingAddress && (
                          <AddressQuestion
                            {...props}
                            addressDraft={props.workerAddressDraft ?? ""}
                            portDraft={props.workerPortDraft ?? ""}
                            addressRefusal={props.workerAddressRefusal ?? null}
                            onAddressDraft={props.onWorkerAddressDraft ?? (() => undefined)}
                            onPortDraft={props.onWorkerPortDraft ?? (() => undefined)}
                            onCancelAddress={cancelWorker}
                          />
                        )}
                        {props.workerConfirming && (
                          <ConfirmQuestion
                            {...props}
                            question={props.workerConfirming}
                            onCancelConfirm={cancelWorker}
                          />
                        )}
                        {props.workerPasswording && (
                          <PasswordQuestion
                            {...props}
                            question={props.workerPasswording}
                            onCancelPassword={cancelWorker}
                          />
                        )}
                      </div>
                    )}
                    {canMove && standbyAsking === device.id && (
                      <StandbyQuestion
                        device={device}
                        view={standbys.get(device.id)}
                        onClose={() => setStandbyAsking(null)}
                      />
                    )}
                    {canMove && homeMove.asking === device.id && (
                      <HomeMoveQuestion
                        device={device}
                        leave={homeMove.leave}
                        progress={homeMove.progress}
                        onClose={() => homeMove.ask(null)}
                      />
                    )}
                  </>
                )}
                {selectedPeer && !fromAView && standbys.has(device.id) && (
                  <TakeoverAddresses key={device.id} deviceId={device.id} observed={standbyViews} />
                )}
              </Fragment>
            ))}
          </div>
        </div>
      )}
      {place === "add" && (
        <div data-devices-add="">
          {props.remoteAllows && <RemoteAllowsNotice allows={props.remoteAllows} />}
          <div className="fm-devices-say" data-devices-intro="">
            {here(devicesIntro(fromAView))}
          </div>
          <div className="fm-devices-box">
            {props.adding
              .filter((mac) => !props.devices.some((device) => device.id === mac.deviceId))
              .map((mac) => (
                <AddingRow key={mac.address} mac={mac} />
              ))}
            <div className="fm-devices-foot">
              {addOpen(props.remoteAllows, "mac") && (
                <button
                  type="button"
                  className="fm-connect-chip"
                  data-device-add="mac"
                  aria-expanded={props.askingAddress && !props.packageUpdate}
                  disabled={busy === "link" || !!packageOwner}
                  onClick={props.onAddMac}
                >
                  {plusIcon}
                  <span>{m.settingsDevicesAddComputer()}</span>
                </button>
              )}
              {addOpen(props.remoteAllows, "phone") &&
                (PHONE_APPS_LISTED || props.devices.some(isPhone)) && (
                  <button
                    type="button"
                    className="fm-connect-chip"
                    data-device-add="phone"
                    disabled={busy === "link" || !!packageOwner}
                    onClick={() => reveal.onPhoneStep(props.devices.some(isPhone) ? "join" : "app")}
                  >
                    {plusIcon}
                    <span>{m.settingsDevicesAddPhone()}</span>
                  </button>
                )}
              {addOpen(props.remoteAllows, "user") && (
                <button
                  type="button"
                  className="fm-connect-chip"
                  data-device-add="user"
                  disabled={busy === "link" || !!packageOwner}
                  onClick={() => reveal.onMake("user-command")}
                >
                  {plusIcon}
                  <span>{m.settingsDevicesAddUser()}</span>
                </button>
              )}
            </div>
            {props.askingAddress && !props.packageUpdate && (
              <AddressQuestion {...props} onMake={reveal.onMake} />
            )}
            {props.confirming && <ConfirmQuestion question={props.confirming} {...props} />}
            {props.passwording && !passwordOwner && (
              <PasswordQuestion question={props.passwording} {...props} />
            )}
            {props.leaving && <LeaveQuestion question={props.leaving} {...props} />}
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * What Your devices says first. On a computer that controls the first mate,
 * "here" would name the wrong computer, so it names that one instead.
 */
function devicesIntro(fromAView: boolean): string {
  // A computer that controls the first mate does not know that computer's
  // system, so it says the sentence that holds on each.
  const reads = fromAView
    ? m.settingsDevicesUserReadsThere()
    : anotherUserHere(thisDesktop().mac ? "darwin" : thisDesktop().windows ? "win32" : "linux")
        .readsHere;
  return fromAView ? m.settingsDevicesIntroThere({ reads }) : m.settingsDevicesIntroHere({ reads });
}
