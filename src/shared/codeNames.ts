import type { BuildFlavor } from "./userDataFolders";

/**
 * The spellings of the code names a side may write: channels on the connection,
 * card hooks and panel imports. No person reads them. A name this build gives up
 * stays in this list for as long as saved cards or another computer may still
 * write it, so they keep working.
 */
export const SPELLINGS = ["gm", "inf"] as const;
export type Spelling = (typeof SPELLINGS)[number];

/** The spelling this build writes its code names in: channels, card hooks, panel modules. */
export const OWN_SPELLING: Spelling = "gm";

/** The spelling every version reads. */
export const FIRST_SPELLING: Spelling = "gm";

export const LONG_SPELLING: Readonly<Record<Spelling, string>> = {
  gm: "heygm",
  inf: "heygm",
};

function spellingOfChannel(channel: string): Spelling | undefined {
  return SPELLINGS.find((spelling) => channel.startsWith(`${spelling}:`));
}

/** A channel as `spelling` writes it. One in no known spelling is returned as it is. */
export function channelIn(channel: string, spelling: Spelling): string {
  const from = spellingOfChannel(channel);
  if (!from || from === spelling) return channel;
  return `${spelling}:${channel.slice(from.length + 1)}`;
}

export function ownChannel(channel: string): string {
  return channelIn(channel, OWN_SPELLING);
}

/** The spellings a hello or welcome says its side reads, of those this build knows. */
export function readSpellings(said: readonly string[] | undefined): Spelling[] | undefined {
  return said?.filter((spelling): spelling is Spelling =>
    (SPELLINGS as readonly string[]).includes(spelling),
  );
}

/**
 * The spelling to write to the other side of a connection: `speaks`, when
 * that side said it reads it, otherwise the first spelling, which every
 * version reads. A side that said nothing reads only the first.
 */
export function spellingFor(
  peerReads: readonly Spelling[] | undefined,
  speaks: Spelling = OWN_SPELLING,
): Spelling {
  return (peerReads ?? [FIRST_SPELLING]).includes(speaks) ? speaks : FIRST_SPELLING;
}

/** A card hook's attribute in every spelling, this build's first: `data-gm-action`. */
export function hookAttributes(name: string): string[] {
  return [OWN_SPELLING, ...SPELLINGS.filter((spelling) => spelling !== OWN_SPELLING)].map(
    (spelling) => `data-${spelling}-${name}`,
  );
}

export function hasHook(
  attribs: Readonly<Record<string, string>> | undefined,
  name: string,
): boolean {
  return hookValue(attribs, name) !== undefined;
}

export function hookValue(
  attribs: Readonly<Record<string, string>> | undefined,
  name: string,
): string | undefined {
  if (!attribs) return undefined;
  for (const attribute of hookAttributes(name))
    if (Object.hasOwn(attribs, attribute)) return attribs[attribute];
  return undefined;
}

export function hookSelector(name: string): string {
  return hookAttributes(name)
    .map((attribute) => `[${attribute}]`)
    .join(",");
}

/** Whether a `class` attribute holds the stylesheet's class in any spelling: `gm-pictures`. */
export function hasHookClass(classes: string | undefined, name: string): boolean {
  const tokens = (classes ?? "").split(/\s+/);
  return SPELLINGS.some((spelling) => tokens.includes(`${spelling}-${name}`));
}

/** The app as a system knows it: its Mac bundle id, and its Mac app's name for each flavor. */
export const APP_IDENTITY: Readonly<{
  bundleId: string;
  app: Readonly<Record<BuildFlavor, string>>;
}> = { bundleId: "com.heygm.heygm", app: { release: "HeyGM", dev: "HeyGM Dev" } };

/** The Mac app's bundle name for a flavor. */
export function macAppOf(flavor: BuildFlavor): string {
  return `${APP_IDENTITY.app[flavor]}.app`;
}

/**
 * This build's app id for its flavor: the bundle id, `.dev` for the
 * development flavor, as `appId` in electron-builder.yml and
 * electron-builder.dev.yml. Windows names the app by it (its App User Model
 * ID), which its Start menu entry carries and its notifications need.
 */
export function appIdOf(flavor: BuildFlavor): string {
  return `${APP_IDENTITY.bundleId}${flavor === "dev" ? ".dev" : ""}`;
}

/**
 * The background work's label (docs/work-mode.md, "In the background"): the app
 * id, then `.work`. One per flavor, so a development copy never stands in for
 * the installed one.
 */
export function workLabelOf(flavor: BuildFlavor): string {
  return `${appIdOf(flavor)}.work`;
}

/**
 * The label of the service `heygm start-at-boot` sets up (docs/run.md,
 * "Starting at boot"): the app id, then `.run`, beside the work's `.work`.
 */
export function runLabelOf(flavor: BuildFlavor): string {
  return `${appIdOf(flavor)}.run`;
}
