import { type Slot, STARTER_SLOTS, starterMap, TRACKED_FAMILIES } from "./modelSlots";

/**
 * The lean-list rule (person, 2026-09-23; docs/model-lists.md): which of a
 * provider's served models get a row. Pure - the core's slot record and the
 * live catalog checks both read it, so the app and its checks cannot
 * disagree about what "the newest generation" is.
 *
 * Listed = the newest served generation of each tracked family
 *        ∪ the starter rows ∪ what the user kept (slotted, pinned, or
 *        chosen as the GM model).
 * Everything else served stays reachable by name only.
 */

/** A model id split around its version: "gpt-6-sol" is gpt | [6] | -sol. */
export type ModelLine = { line: string; version: number[] };

/**
 * The same split `newerId` routes by (routingEngine.ts): the line is the
 * id's prefix AND suffix around the version, so gpt-6-sol and gpt-6-luna are
 * different lines and claude-opus-5-5 is newer than claude-opus-4-8. An id
 * with no version is a line of its own.
 */
export function modelLine(id: string): ModelLine {
  const norm = id.toLowerCase().replace(/_/g, "-");
  const match = norm.match(/^(.*?)[.-](\d+(?:[.-]\d+)*)(.*)$/);
  if (!match || match[1] === undefined || !match[2]) return { line: norm, version: [] };
  return {
    line: `${match[1]}|${match[3] ?? ""}`,
    version: match[2].split(/[.-]/).map(Number),
  };
}

/** Positive when `a` is the newer version. */
export function compareVersions(a: readonly number[], b: readonly number[]): number {
  for (let i = 0; i < Math.max(a.length, b.length); i++) {
    const delta = (a[i] ?? 0) - (b[i] ?? 0);
    if (delta !== 0) return delta;
  }
  return 0;
}

/** The newest served generation of one family, as the id that gets the row. */
export type FamilyHead = {
  /** The family's name - the line for `every`, or the id an `ids` table names. */
  family: string;
  /** The runnable id listed for it. */
  id: string;
  /** Every served id of the family, newest generation first. */
  members: string[];
};

type Generation = { key: string; version: number[]; ids: string[] };

function newestGeneration(generations: Map<string, Generation>): Generation | undefined {
  let newest: Generation | undefined;
  for (const generation of generations.values()) {
    if (!newest) {
      newest = generation;
      continue;
    }
    const delta = compareVersions(generation.version, newest.version);
    if (delta > 0 || (delta === 0 && generation.key < newest.key)) newest = generation;
  }
  return newest;
}

function sortedMembers(generations: Map<string, Generation>): string[] {
  return [...generations.values()]
    .sort((a, b) => compareVersions(b.version, a.version) || a.key.localeCompare(b.key))
    .flatMap((generation) => [...generation.ids].sort());
}

/** Every line's newest id: the `every` rule. */
function everyFamilyHeads(served: readonly string[]): FamilyHead[] {
  const lines = new Map<string, Map<string, Generation>>();
  for (const id of served) {
    const { line, version } = modelLine(id);
    const generations = lines.get(line) ?? new Map<string, Generation>();
    lines.set(line, generations);
    generations.set(id, { key: id, version, ids: [id] });
  }
  return [...lines.entries()].flatMap(([line, generations]) => {
    const newest = newestGeneration(generations);
    return newest ? [{ family: line, id: newest.key, members: sortedMembers(generations) }] : [];
  });
}

/**
 * The newest served generation of each family the provider tracks. A
 * provider outside the table (a models.json provider) has no families: all
 * of it is the user's own list, and `listedIds` lists every id.
 */
export function familyHeads(providerId: string, served: readonly string[]): FamilyHead[] {
  const rule = TRACKED_FAMILIES[providerId];
  if (rule === undefined) return [];
  if (rule === "every") return everyFamilyHeads(served);
  const present = new Set(served);
  return rule.ids.filter((id) => present.has(id)).map((id) => ({ family: id, id, members: [id] }));
}

/** Whether a provider's rows are drawn by the lean rule at all. */
export function isTrackedProvider(providerId: string): boolean {
  return TRACKED_FAMILIES[providerId] !== undefined;
}

/**
 * The ids of one provider that get a row: each tracked family's newest
 * generation, the starter rows, and whatever the user kept - each only
 * when served. A provider the table does not name lists everything.
 */
export function listedIds(
  providerId: string,
  served: readonly string[],
  kept: ReadonlySet<string> = new Set(),
): Set<string> {
  if (!isTrackedProvider(providerId)) return new Set(served);
  const present = new Set(served);
  const listed = new Set(familyHeads(providerId, served).map((head) => head.id));
  for (const id of Object.keys(starterMap()[providerId] ?? {})) {
    if (present.has(id)) listed.add(id);
  }
  for (const id of kept) {
    if (present.has(id)) listed.add(id);
  }
  return listed;
}

/**
 * A starter row read as its family: the line, the levels it starts at and
 * the oldest generation it may start on.
 */
export type StarterLine = { id: string; line: string; floor: number[]; slots: readonly Slot[] };

/**
 * A release number, never a date: an id such as grok-4-0709 or a dated
 * snapshot would otherwise read as newer than every release of its family.
 */
function isGeneration(version: readonly number[]): boolean {
  return version.length > 0 && version.every((part) => part < 100);
}

/**
 * One provider's starter rows as the families they start. Where a map names
 * two generations of one family, only the newest row moves on; the older one
 * was placed on purpose.
 */
export function starterLines(
  providerId: string,
  starters: Readonly<Record<string, readonly Slot[]>> = starterMap()[providerId] ?? {},
): StarterLine[] {
  const newest = new Map<string, StarterLine>();
  for (const [id, slots] of Object.entries(starters)) {
    const { line, version } = modelLine(id);
    if (!isGeneration(version)) continue;
    const other = newest.get(line);
    if (!other || compareVersions(version, other.floor) > 0)
      newest.set(line, { id, line, floor: version, slots });
  }
  return [...newest.values()];
}

/** The newest served generation a starter family may run on, at its starter row or newer. */
export function newestOfLine(starter: StarterLine, served: readonly string[]): string | undefined {
  let best: { id: string; version: number[] } | undefined;
  for (const id of served) {
    const { line, version } = modelLine(id);
    if (line !== starter.line || !isGeneration(version)) continue;
    if (compareVersions(version, starter.floor) < 0) continue;
    if (!best || compareVersions(version, best.version) > 0) best = { id, version };
  }
  return best?.id;
}

/** Each served id's starting levels, every starter family on its newest served generation. */
export function newestStarters(
  providerId: string,
  served: readonly string[],
): Map<string, readonly Slot[]> {
  const starters = starterMap()[providerId] ?? {};
  const present = new Set(served);
  const out = new Map<string, readonly Slot[]>(
    Object.entries(starters).filter(([id]) => present.has(id)),
  );
  for (const line of starterLines(providerId, starters)) {
    const newest = newestOfLine(line, served);
    if (!newest || newest === line.id) continue;
    out.delete(line.id);
    out.set(newest, line.slots);
  }
  return out;
}

/** Shipped starter rows whose family the catalog serves in no generation they may start on. */
export function deadStarters(providerId: string, served: readonly string[]): string[] {
  const starters = STARTER_SLOTS[providerId] ?? {};
  const present = new Set(served);
  const lines = new Map(starterLines(providerId, starters).map((line) => [line.id, line]));
  return Object.keys(starters).filter((id) => {
    const line = lines.get(id);
    return !present.has(id) && !(line && newestOfLine(line, served));
  });
}

export function vanishedFamilies(providerId: string, served: readonly string[]): string[] {
  const rule = TRACKED_FAMILIES[providerId];
  if (rule === undefined || rule === "every") return [];
  const present = new Set(served);
  return rule.ids.filter((id) => !present.has(id));
}

/** What a live catalog check prints and never fails on (docs/model-lists.md). */
export type CatalogDigest = {
  /** Each family's listed row, with how many served ids it stands for. */
  heads: { family: string; id: string; members: number }[];
  /** Served ids that are not a family's newest generation, nor a starter. */
  unlisted: number;
};

export function catalogDigest(providerId: string, served: readonly string[]): CatalogDigest {
  const heads = familyHeads(providerId, served);
  const listed = listedIds(providerId, served);
  return {
    heads: heads.map((head) => ({
      family: head.family,
      id: head.id,
      members: head.members.length,
    })),
    unlisted: served.filter((id) => !listed.has(id)).length,
  };
}

/** The digest as the lines a probe prints. */
export function describeDigest(providerId: string, digest: CatalogDigest): string {
  const lines = [
    `${providerId}: ${digest.heads.length} rows, ${digest.unlisted} more by name only`,
  ];
  for (const head of digest.heads) {
    lines.push(`  ${head.family}: ${head.id}${head.members > 1 ? ` (of ${head.members})` : ""}`);
  }
  return lines.join("\n");
}
