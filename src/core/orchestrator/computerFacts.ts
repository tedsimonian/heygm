import type { DeviceSsh, DeviceView } from "@shared/devices";
import type { RunningDeviceVersion } from "../connection/connectionTypes";

/**
 * How the GM's own computer reaches a computer over the person's
 * own SSH (docs/devices.md, "What the GM knows of SSH"): the address
 * the person added it at, and this computer's SSH connection to it now.
 * `state` is absent while this computer keeps no such connection, such as
 * before its connections start. `key: "heygm"` marks a computer that
 * refused the person's key at setup, where HeyGM let its own key in
 * with the password (docs/devices.md, "The password, once"): only that key
 * reaches it, and no task's shell ever holds it.
 */
export type ComputerSshFact = {
  address: string;
  state?: DeviceSsh["state"];
  reason?: DeviceSsh["reason"];
  key?: "heygm";
};

export type RunningComputerVersion = {
  id: string;
  name: string;
  /** Its own name while the person chose another (`name`); either selects it. */
  ownName?: string;
  role: string;
  connected: boolean;
  version: string | null;
  /** Only on a computer added by its address; never guessed for one joined another way. */
  ssh?: ComputerSshFact;
};

function sshFact(
  device: DeviceView,
  ownKeyAt: (address: string) => boolean,
): ComputerSshFact | undefined {
  if (!device.remoteLogin) return undefined;
  return {
    address: device.remoteLogin,
    ...(device.ssh ? { state: device.ssh.state } : {}),
    ...(device.ssh?.reason ? { reason: device.ssh.reason } : {}),
    ...(reachedByPersonKey(device, ownKeyAt) ? {} : { key: "heygm" as const }),
  };
}

/**
 * Whether a task's own SSH, with the person's key, reaches this computer:
 * it was added by its address and HeyGM did not have to let its own key
 * in there. The fact's `key` mark and the helper computers note both read
 * this, so the two never disagree.
 */
export function reachedByPersonKey(
  device: DeviceView,
  ownKeyAt: (address: string) => boolean,
): boolean {
  return device.remoteLogin !== undefined && !ownKeyAt(device.remoteLogin);
}

/**
 * The GM's per-turn `computer_versions` facts: this computer, then
 * each device on the list with every live hello it said, or one line
 * reading not connected with its version unknown.
 */
export function runningComputerVersions(input: {
  home: { name: string; ownName?: string; version: string };
  devices: readonly DeviceView[];
  running: readonly RunningDeviceVersion[];
  /** Whether HeyGM let its own key in at that address (`DevicePairing.ownKeyPlacedIn`). */
  ownKeyAt: (address: string) => boolean;
}): RunningComputerVersion[] {
  return [
    {
      id: "this-mac",
      name: input.home.name,
      ...(input.home.ownName && input.home.ownName !== input.home.name
        ? { ownName: input.home.ownName }
        : {}),
      role: "home",
      connected: true,
      version: input.home.version,
    },
    ...input.devices.flatMap((device): RunningComputerVersion[] => {
      const ssh = sshFact(device, input.ownKeyAt);
      const named = device.ownName ? { ownName: device.ownName } : {};
      const live = input.running.filter((row) => row.deviceId === device.id);
      const lines =
        live.length > 0
          ? live.map((row) => ({
              id: device.id,
              name: device.name,
              ...named,
              role: row.role,
              connected: true,
              version: row.version,
            }))
          : [
              {
                id: device.id,
                name: device.name,
                ...named,
                role: device.kind,
                connected: false,
                version: null,
              },
            ];
      return ssh ? lines.map((line) => ({ ...line, ssh })) : lines;
    }),
  ];
}
