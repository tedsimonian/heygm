import type { CoreServices } from "../coreServices";
import type { CoreHandlers } from "./catalogDispatch";

export function deviceReachHandlers(
  services: Pick<
    CoreServices,
    "devices" | "ownComputerName" | "nearbyMacs" | "privacyWatch" | "tasks"
  >,
): Pick<
  CoreHandlers,
  | "gm:devices:nearby"
  | "gm:devices:addresses"
  | "gm:devices:address:set"
  | "gm:devices:added-address:remove"
  | "gm:devices:added-address:add"
  | "gm:devices:mac-prompt"
  | "gm:devices:stop-command"
> {
  return {
    // Macs nearby while "By its address" is open (docs/devices.md, "Macs nearby").
    "gm:devices:nearby": (watching) => services.nearbyMacs.ask(watching),
    // Devices reads where devices find this computer: a Linux home looks at
    // its firewall again first (docs/devices.md, "A home's firewall").
    "gm:devices:addresses": () => services.devices.addressesAfterLook(),
    "gm:devices:address:set": (address) => services.devices.setAddress(address),
    "gm:devices:added-address:remove": (address) => services.devices.removeAddedAddress(address),
    // The dispatcher handles this before dispatch, where the paired window is known.
    "gm:devices:added-address:add": () => {
      throw new Error("Only a paired window gives an address.");
    },
    "gm:devices:mac-prompt": async (taskId) => {
      const computer = services.devices.names.own() ?? services.ownComputerName;
      if (!taskId) return (await services.nearbyMacs.needsPermission()) ? { computer } : null;
      const token = services.privacyWatch?.waitingOn(taskId);
      return token && services.tasks.get(taskId)?.status === "active" ? { computer, token } : null;
    },
    "gm:devices:stop-command": (taskId, token) =>
      services.privacyWatch?.stopCommand(taskId, token) ?? false,
  };
}
