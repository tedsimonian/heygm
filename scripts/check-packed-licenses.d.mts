type Resource = { from?: string; to?: string };

/** The part of electron-builder's afterPack context the check reads. */
export default function checkPackedLicenses(context: {
  appOutDir: string;
  packager: {
    config: { extraResources?: Resource[] };
    platformSpecificBuildOptions: { extraResources?: Resource[] };
    getResourcesDir(appOutDir: string): string;
  };
}): void;
