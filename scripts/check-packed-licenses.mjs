import { existsSync, statSync } from "node:fs";
import { join } from "node:path";

/**
 * Stops a package that lacks a license file the configuration names:
 * electron-builder itself only logs a missing `extraResources` source and
 * packs on without it.
 */
export default function checkPackedLicenses(context) {
  const { packager } = context;
  const named = [
    ...(packager.config.extraResources ?? []),
    ...(packager.platformSpecificBuildOptions.extraResources ?? []),
  ]
    .map((entry) => entry.to)
    .filter((to) => to?.startsWith("licenses/"));
  const resources = packager.getResourcesDir(context.appOutDir);
  const missing = named.filter((to) => {
    const file = join(resources, to);
    return !existsSync(file) || statSync(file).size === 0;
  });
  if (named.length === 0 || missing.length > 0) {
    throw new Error(
      `the package lacks license files: ${missing.join(", ") || "none are named"}; run \`pnpm build\` first and check extraResources (docs/releases.md, "License texts")`,
    );
  }
}
