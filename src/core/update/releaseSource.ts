import configuration from "../../../packaging/release-source.json" with { type: "json" };
import { HEYGM_TAP, type TapNames } from "./updateChannels";

type ReleaseSourceConfiguration = {
  /** The project whose GitHub releases hold every version, `owner/name`. */
  repository: string;
  /** The folder holding each version's own folder of downloads, named by its tag. */
  downloadBase: string;
  /** The folder holding the update files every installed copy reads. */
  feedUrl: string;
  /** One page for every version, when the project's own release pages are not the place to look. */
  releasePage?: string;
  /**
   * Whether the server behind `feedUrl` counts copies in use by the active mark
   * (./activeMark.ts). GitHub counts nothing, so a copy that reads it sends none.
   */
  countsCopies?: boolean;
};

function httpsAddress(text: string, folder: boolean): string {
  const url = new URL(text);
  if (
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.hash ||
    (folder && (url.search || !url.pathname.endsWith("/")))
  ) {
    throw new Error("Invalid public download address");
  }
  return url.href;
}

/** Build-owned destination, never a runtime environment override in a distributed app. */
export function releaseSourceFor(source: ReleaseSourceConfiguration) {
  if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(source.repository)) {
    throw new Error("Invalid public release destination");
  }
  const page = source.releasePage && httpsAddress(source.releasePage, false);
  const releases = `https://github.com/${source.repository}/releases`;
  return {
    repository: source.repository,
    downloadBase: httpsAddress(source.downloadBase, true),
    feedUrl: httpsAddress(source.feedUrl, true),
    releasePage: page,
    countsCopies: source.countsCopies === true,
    releasesUrl: page ?? releases,
    releaseUrl: (version: string) => page ?? `${releases}/tag/v${version}`,
  };
}

export const releaseSource = releaseSourceFor(configuration);

/** The existing target/build schemas at the selected host, without cask publication. */
export const PUBLIC_RELEASE_NAMES: TapNames = {
  ...HEYGM_TAP,
  repo: releaseSource.repository,
  downloadBase: releaseSource.downloadBase,
  ...(releaseSource.releasePage ? { releasePage: releaseSource.releasePage } : {}),
  stableTagPrefix: "v",
  alphaTagPrefix: "v",
};
export const publicBuildsUrl = new URL(PUBLIC_RELEASE_NAMES.buildsFile, releaseSource.feedUrl).href;
