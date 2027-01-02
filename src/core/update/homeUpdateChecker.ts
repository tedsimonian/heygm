import type { HostCapabilities } from "../host";
import type { StudioSupervisor } from "../orchestrator/studioSupervisor";
import type { ManagedPolicyOwner } from "../policy/managedPolicy";
import { channelPolicyOf } from "./channelLock";
import { createInstalledUpdateChecker } from "./updateChecker";
import { studioWorkFor } from "./updateWork";

/**
 * The home's update checker, saving running studio work before an update
 * replaces the copy and following any channel locked by managed policy
 * (docs/alpha.md, docs/managed-policy.md).
 */
export function startHomeUpdateChecker({
  host,
  supervisor,
  policy,
}: {
  host: Pick<
    HostCapabilities,
    "app" | "macUpdates" | "openExternal" | "relaunch" | "endForInstaller"
  >;
  supervisor: Pick<StudioSupervisor, "updates">;
  policy: ManagedPolicyOwner;
}) {
  return createInstalledUpdateChecker({
    app: host.app,
    ...(host.macUpdates ? { macDriver: host.macUpdates } : {}),
    openExternal: (url) => host.openExternal(url),
    ...(host.relaunch ? { relaunch: host.relaunch } : {}),
    ...(host.endForInstaller ? { endForInstaller: host.endForInstaller } : {}),
    // This computer's studio saves its running work before an update
    // replaces the copy (docs/alpha.md, "Saving work before an update").
    work: studioWorkFor(supervisor.updates),
    // An update channel the organization locks is the one read (docs/managed-policy.md).
    policy: channelPolicyOf(policy),
  });
}
