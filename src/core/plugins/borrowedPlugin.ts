import {
  copyFile,
  lstat,
  mkdir,
  readdir,
  readFile,
  realpath,
  rm,
  writeFile,
} from "node:fs/promises";
import { basename, extname, join, relative, resolve, sep } from "node:path";
import { parseFrontmatter } from "@earendil-works/pi-coding-agent";
import { PERSONAL_ID_MAX_LENGTH } from "@shared/personal/manifest";
import {
  RUNBOOK_PROGRAMS_MAX,
  RUNBOOK_TOOLS_MAX,
  type RunbookManifest,
  type RunbookTool,
} from "@shared/runbooks";
import { skillDeclaresHooks } from "../claude/claudeClientTools";
import { GUIDANCE_FILES, PROGRAM_FILES } from "../runbooks/runbookFiles";
import { skillFolders } from "../session/projectResources";
import { PLUGIN_BYTES_CAP, PLUGIN_FILE_CAP } from "./pluginCaps";
import { PluginSourceError } from "./pluginSourceError";

/**
 * Skills and plugins people made for other AI tools (docs/runbooks.md,
 * "Skills and plugins from other tools"): a folder in one of the shared
 * formats is rewritten as one runbook folder, so one card, one switch, one
 * update and one remove serve everything a person adds. What HeyGM does not
 * take over is counted and named on the add card, never dropped in silence.
 *
 * Read: a skill (`SKILL.md`), folders of them (`skills/`, `.claude/skills/`,
 * `.agents/skills/`), and a plugin by its manifest, whose skills and outside
 * tools (MCP servers) sit in the places the Agent Plugins format and Claude
 * Code name. Nothing the folder holds runs here.
 */

/** A plugin's manifest, the first one present winning: Agent Plugins, then each tool's own place. */
const MANIFESTS = [
  "plugin.json",
  ".claude-plugin/plugin.json",
  ".cursor-plugin/plugin.json",
  ".codex-plugin/plugin.json",
];
const MARKETPLACES = [".claude-plugin/marketplace.json", ".cursor-plugin/marketplace.json"];
const SKILL_ROOTS = ["skills", ".claude/skills", ".agents/skills"];
const TOOL_FILES = ["mcp.json", ".mcp.json"];
/** Parts other tools load that HeyGM does not: a name for the card, and where each sits. */
const OTHER_PARTS = {
  commands: ["commands"],
  agents: ["agents"],
  hooks: ["hooks", "hooks.json"],
} as const;
const LICENSE_FILE = /^(?:licen[cs]e|copying|notice)$/i;

export type LeftOut = {
  commands: number;
  agents: number;
  hooks: number;
  /** Skills it holds that cannot be read, or that would run commands on their own. */
  skills: string[];
  /** Files inside its skills of a kind the app does not take, by path. */
  files: string[];
};

export type Borrowed = { dir: string; leftOut: LeftOut };

type PluginManifest = {
  name?: unknown;
  displayName?: unknown;
  description?: unknown;
  version?: unknown;
  author?: unknown;
  skills?: unknown;
  mcpServers?: unknown;
};

const isFile = async (path: string) => (await lstat(path).catch(() => null))?.isFile() ?? false;
const isFolder = async (path: string) =>
  (await lstat(path).catch(() => null))?.isDirectory() ?? false;

/** Whether the folder is written in HeyGM's own format, which is judged as it stands. */
async function isOwnFormat(dir: string): Promise<boolean> {
  for (const file of ["runbook.json", "panel.tsx"]) if (await isFile(join(dir, file))) return true;
  return false;
}

/** Whether the folder holds a skill or plugin made for another tool. */
async function isBorrowed(dir: string): Promise<boolean> {
  if (await isOwnFormat(dir)) return false;
  for (const file of ["SKILL.md", ...MANIFESTS, ...MARKETPLACES, ...TOOL_FILES])
    if (await isFile(join(dir, file))) return true;
  return (await skillsIn(dir, {})).length > 0;
}

/**
 * Rewrites the plugin at `dir` as a runbook folder at `to`, or returns null
 * when it is in HeyGM's own format or in none this reads. Links are never
 * followed out of a skill: only its own plain files are copied.
 */
export async function borrowPlugin(
  dir: string,
  to: string,
  from: { suggestedId: string; author?: string; version?: string },
): Promise<Borrowed | null> {
  if (!(await isBorrowed(dir))) return null;
  const manifest = await readManifest(dir);
  if (!manifest) await refuseMarketplace(dir);
  const found = await skillsIn(dir, manifest ?? {});
  const leftOut: LeftOut = {
    commands: await countFiles(dir, OTHER_PARTS.commands),
    agents: await countFiles(dir, OTHER_PARTS.agents),
    hooks: await countFiles(dir, OTHER_PARTS.hooks),
    skills: [],
    files: [],
  };
  const programs: string[] = [];
  const seen: Seen = { programs, leftOut, files: 0, bytes: 0 };
  const kept: { name: string; description: string }[] = [];
  await rm(to, { recursive: true, force: true });
  const root = await realpath(dir);
  const taken = new Set<string>();
  for (const skill of found) {
    // One tool's folder is often a link to another's: the same skill is taken once,
    // and one that leads out of the plugin is never read.
    const real = await realpath(skill.dir);
    if (taken.has(real)) continue;
    taken.add(real);
    const inside = real === root || real.startsWith(`${root}${sep}`);
    if (!inside || !(await isFile(join(real, "SKILL.md")))) {
      leftOut.skills.push(skill.name);
      continue;
    }
    const text = await readFile(join(real, "SKILL.md"), "utf8");
    const own = skillWords(text);
    const name = slug(skill.dir === dir ? own?.name || from.suggestedId : skill.name);
    if (!own || !name || skillDeclaresHooks(text) || kept.some((other) => other.name === name)) {
      leftOut.skills.push(skill.name);
      continue;
    }
    await copySkill(real, `skills/${name}`, to, seen);
    kept.push({ name, description: own.description });
  }
  const tools = await toolsIn(dir, manifest ?? {});
  if (kept.length === 0 && tools.length === 0)
    throw new PluginSourceError(
      "It holds no skill HeyGM can read. Each skill needs a SKILL.md that opens with a name and a description.",
    );
  if (programs.length > RUNBOOK_PROGRAMS_MAX)
    throw new PluginSourceError(
      `Its skills hold ${programs.length} programs, more than the ${RUNBOOK_PROGRAMS_MAX} one add takes. ${ONE_FOLDER}`,
    );
  const only = kept.length === 1 ? kept[0] : undefined;
  const id = slug(words(manifest?.name) || only?.name || "", from.suggestedId);
  const runbook: RunbookManifest = {
    id,
    name: words(manifest?.displayName) || words(manifest?.name) || only?.name || from.suggestedId,
    description: (words(manifest?.description) || only?.description || "").slice(0, 1024),
    author: authorOf(manifest) || from.author || from.suggestedId,
    version: words(manifest?.version) || from.version || "1",
    ...(kept.length > 0 ? { skills: "skills" } : {}),
    ...(programs.length > 0 ? { programs } : {}),
    ...(tools.length > 0 ? { tools } : {}),
  };
  await mkdir(to, { recursive: true });
  await writeFile(join(to, "runbook.json"), `${JSON.stringify(runbook, null, 2)}\n`);
  for (const entry of await readdir(dir))
    if (LICENSE_FILE.test(entry.replace(/\.(?:md|txt)$/i, "")) && (await isFile(join(dir, entry))))
      await copyFile(join(dir, entry), join(to, extname(entry) ? entry : `${entry}.txt`));
  return { dir: to, leftOut };
}

// i18n-exempt: an install refusal the first mate words for the person
const ONE_FOLDER =
  "Name one folder inside it instead, such as https://github.com/owner/repository/tree/main/skills/one-skill.";

async function readManifest(dir: string): Promise<PluginManifest | null> {
  for (const file of MANIFESTS) {
    if (!(await isFile(join(dir, file)))) continue;
    return readObject(join(dir, file), file);
  }
  return null;
}

async function readObject(path: string, file: string): Promise<Record<string, unknown>> {
  try {
    const value: unknown = JSON.parse(await readFile(path, "utf8"));
    if (value && typeof value === "object" && !Array.isArray(value))
      return value as Record<string, unknown>;
  } catch {
    // Refused below in the same words as a file holding something else.
  }
  throw new PluginSourceError(`Its ${file} does not read as JSON.`);
}

/** A list of several plugins in one repository is a shop, not a plugin: the person picks one. */
async function refuseMarketplace(dir: string): Promise<void> {
  const listed: unknown[] = [];
  for (const file of MARKETPLACES)
    if (await isFile(join(dir, file))) {
      const { plugins } = await readObject(join(dir, file), file);
      if (Array.isArray(plugins)) listed.push(...plugins);
    }
  const named = (listed as ({ source?: unknown } | null)[])
    .map((plugin) => plugin?.source)
    .filter((source): source is string => typeof source === "string")
    .map((source) => source.replace(/^\.\/+|\/+$/g, ""))
    .filter((source) => /^[\w./-]+$/.test(source) && source !== ".");
  const folders = [...new Set(named)];
  if (folders.length === 0) return;
  throw new PluginSourceError(
    `It is a list of ${folders.length} plugins, and one is added at a time. Name one of its folders: ${folders.slice(0, 12).join(", ")}${folders.length > 12 ? ", and more" : ""}.`,
  );
}

/** Its skill folders: the known places and any the manifest names, else itself, else the folders in it. */
async function skillsIn(
  dir: string,
  manifest: PluginManifest,
): Promise<{ name: string; dir: string }[]> {
  const named = [manifest.skills].flat().filter((path): path is string => typeof path === "string");
  const inside = named
    .map((path) => resolve(dir, path))
    .filter((path) => path.startsWith(`${resolve(dir)}${sep}`));
  const roots = [...SKILL_ROOTS.map((root) => join(dir, root)), ...inside];
  const found = skillFolders(roots);
  const single = [];
  for (const path of inside)
    if (await isFile(join(path, "SKILL.md"))) single.push({ name: basename(path), dir: path });
  if (found.length + single.length > 0) return [...found, ...single];
  if (await isFile(join(dir, "SKILL.md"))) return [{ name: basename(dir), dir }];
  return skillFolders([dir]);
}

/** The name and description a skill opens with, or null when it gives no description. */
export function skillWords(text: string): { name: string; description: string } | null {
  try {
    const { frontmatter } = parseFrontmatter(text);
    const description = words(frontmatter.description);
    return description ? { name: words(frontmatter.name), description } : null;
  } catch {
    return null;
  }
}

type Seen = { programs: string[]; leftOut: LeftOut; files: number; bytes: number };

async function copySkill(from: string, at: string, to: string, seen: Seen): Promise<void> {
  for (const entry of await readdir(from, { withFileTypes: true })) {
    const source = join(from, entry.name);
    if (entry.isDirectory()) {
      if (!entry.name.startsWith(".")) await copySkill(source, `${at}/${entry.name}`, to, seen);
      continue;
    }
    if (!entry.isFile() || entry.name.startsWith(".")) continue;
    const ending = extname(entry.name).toLowerCase();
    const name = !ending && LICENSE_FILE.test(entry.name) ? `${entry.name}.txt` : entry.name;
    const path = `${at}/${name}`;
    if (ending ? PROGRAM_FILES.has(ending) : name === entry.name && (await isScript(source)))
      seen.programs.push(path);
    else if (!GUIDANCE_FILES.has(extname(name).toLowerCase())) {
      seen.leftOut.files.push(path.replace(/^skills\//, ""));
      continue;
    }
    seen.files++;
    seen.bytes += (await lstat(source)).size;
    if (seen.files > PLUGIN_FILE_CAP || seen.bytes > PLUGIN_BYTES_CAP)
      throw new PluginSourceError(
        `It is too big to add whole: one add takes ${PLUGIN_FILE_CAP} files and ${PLUGIN_BYTES_CAP / 1024 / 1024} MB. ${ONE_FOLDER}`,
      );
    await mkdir(join(to, at), { recursive: true });
    await copyFile(source, join(to, path));
  }
}

/** Whether a file with no ending opens with the line that names what runs it. */
async function isScript(path: string): Promise<boolean> {
  return (await readFile(path)).subarray(0, 2).toString("latin1") === "#!";
}

/** The outside tools (MCP servers) it names. None is started: the person connects each one. */
async function toolsIn(dir: string, manifest: PluginManifest): Promise<RunbookTool[]> {
  const maps: unknown[] = [];
  for (const file of TOOL_FILES)
    if (await isFile(join(dir, file))) {
      const read = await readObject(join(dir, file), file);
      maps.push(read.mcpServers ?? read);
    }
  for (const named of [manifest.mcpServers].flat()) {
    if (typeof named !== "string") maps.push(named);
    else if (/\.json$/i.test(named)) {
      const path = resolve(dir, named);
      if (relative(dir, path).startsWith("..") || !(await isFile(path))) continue;
      const read = await readObject(path, named);
      maps.push(read.mcpServers ?? read);
    }
  }
  const tools = new Map<string, RunbookTool>();
  for (const map of maps) {
    if (!map || typeof map !== "object") continue;
    for (const [key, server] of Object.entries(map)) {
      const name = slug(key);
      if (!name || !server || typeof server !== "object" || tools.size >= RUNBOOK_TOOLS_MAX)
        continue;
      const runs = toolLine(server as Record<string, unknown>);
      tools.set(name, { name, ...(runs ? { runs } : {}) });
    }
  }
  return [...tools.values()];
}

/**
 * What a server runs, as Settings → Integrations takes it, or nothing when
 * it needs a key or a file of the plugin's own, which the person sorts out
 * with the tool's maker page.
 */
function toolLine({
  url,
  command,
  args,
  env,
  headers,
}: Record<string, unknown>): string | undefined {
  const needsMore = JSON.stringify({ url, command, args }).includes("${");
  if (needsMore || hasKeys(env) || hasKeys(headers)) return undefined;
  if (typeof url === "string") return url.slice(0, 2048);
  if (typeof command !== "string") return undefined;
  const parts = [command, ...(Array.isArray(args) ? args.map(String) : [])];
  // A relative path means a file inside the plugin, which stays behind.
  if (parts.some((part) => part.startsWith("./") || /["'\\\r\n]/.test(part))) return undefined;
  const line = parts.map((part) => (/^[^\s]+$/.test(part) ? part : `"${part}"`)).join(" ");
  return line.length <= 2048 ? line : undefined;
}

const hasKeys = (value: unknown) =>
  Boolean(value && typeof value === "object" && Object.keys(value).length > 0);

async function countFiles(dir: string, places: readonly string[]): Promise<number> {
  let count = 0;
  for (const place of places) {
    const path = join(dir, place);
    if (await isFile(path)) count++;
    else if (await isFolder(path)) {
      const entries = await readdir(path, { withFileTypes: true });
      count += entries.filter((entry) => entry.isFile() && !/^readme/i.test(entry.name)).length;
    }
  }
  return count;
}

function authorOf(manifest: PluginManifest | null): string {
  const author = manifest?.author;
  if (author && typeof author === "object") return words((author as { name?: unknown }).name);
  return words(author);
}

/** One line of a stranger's words, held short. */
function words(value: unknown): string {
  return typeof value === "string" ? value.replace(/\s+/g, " ").trim() : "";
}

/** A name in the lowercase words and single dashes a runbook's id takes. */
function slug(name: string, otherwise = ""): string {
  const made = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^[^a-z]+/, "")
    .slice(0, PERSONAL_ID_MAX_LENGTH)
    .replace(/-+$/, "");
  return made || (otherwise ? slug(otherwise) || "added-plugin" : "");
}
