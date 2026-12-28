import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import { lstat, mkdir, readdir, readFile, rm, writeFile } from "node:fs/promises";
import { homedir } from "node:os";
import { basename, isAbsolute, join, resolve } from "node:path";
import { promisify } from "node:util";
import { readGitSpec } from "@shared/pluginText";
import { hostEnv } from "../hostEnv";
import { atUtilityQos } from "../utilityQos";
import { git } from "../workspace/git";
import { borrowPlugin, type LeftOut } from "./borrowedPlugin";
import { PLUGIN_BYTES_CAP, PLUGIN_FILE_CAP } from "./pluginCaps";
import type { PluginInstallSource } from "./pluginRecords";
import { PluginSourceError } from "./pluginSourceError";

const execFileAsync = promisify(execFile);

/**
 * Where an installed plugin's files come from (one plugin vehicle, Phase A
 * item 3; captain's A2a: npm, a git address, or a folder, pinned). Every
 * source ends the same way: its files are COPIED as plain files into a
 * directory the installer owns - a link, a device or a tree past the caps
 * is refused - and the copy is pinned to exactly what was fetched.
 *
 * Nothing a plugin ships runs here. npm is asked to pack with
 * `--ignore-scripts` (no lifecycle script, not even for a git or folder
 * dependency's `prepare`), git clones with hooks pointed at /dev/null and
 * checks out no submodule, and the folder source only reads. The copy is
 * data until the frame realm draws its panel, contained (Phase A item 4).
 */

export { PluginSourceError };

/** How long one fetch step may take before the install is refused. */
const FETCH_TIMEOUT_MS = 120_000;

const SKIPPED_DIRS = new Set([".git", "node_modules"]);

export type FetchedPlugin = {
  /** The plugin's files, copied as plain files. */
  dir: string;
  /** What the install is pinned to (see `StagedPlugin.pinned`). */
  pinned: string;
  /** The id the source suggests: the folder's name, the repository's, or the package's. */
  suggestedId: string;
  /** What identifies the source across versions: the folder, the address, the package name. */
  identity: string;
  /** Set when the files were a skill or plugin made for another tool, now a runbook: what stayed behind. */
  leftOut?: LeftOut;
};

export type PluginFetchRequest = {
  source: PluginInstallSource;
  spec: string;
  /** A fresh directory the fetch may fill; the caller removes it. */
  workDir: string;
  /** For git, the folder of the repository that holds the files; its name is then the id. */
  folder?: string;
  /** For git, the files as committed, whatever this computer's git settings do to a checkout: what a listing's one commit means. */
  asCommitted?: boolean;
  /**
   * The registry an npm pack must name, which an administrator's install
   * sources chose: given on the command line for the package's scope and
   * for every other, so the person's own npm settings cannot send it
   * elsewhere. Absent, npm's own settings choose, as with no policy.
   */
  registry?: string;
  /**
   * Take a skill or plugin made for another tool too, rewritten as a runbook
   * (./borrowedPlugin.ts). A listed item is HeyGM's own format, so it never is.
   */
  borrow?: boolean;
};

export type PluginFetcher = (request: PluginFetchRequest) => Promise<FetchedPlugin>;

export const fetchPluginSource: PluginFetcher = async (request) => {
  const spec = request.spec.trim();
  if (!spec) throw new PluginSourceError("Name where it comes from.");
  if (spec.startsWith("-")) {
    throw new PluginSourceError(`"${spec}" is not a place it can come from.`);
  }
  await mkdir(request.workDir, { recursive: true });
  const dest = join(request.workDir, "files");
  switch (request.source) {
    case "path":
      return fetchFolder(spec, dest, request);
    case "git":
      return fetchGit(spec, request.workDir, dest, request);
    case "npm":
      return fetchNpm(spec, dest, request);
  }
};

/**
 * What names the same source across versions: the folder, the git address
 * without its version, the package name. An add from a different source
 * under an id already taken is refused rather than read as an update.
 */
export function sourceIdentity(source: PluginInstallSource, spec: string, pinned: string): string {
  const trimmed = spec.trim();
  if (source === "path") {
    const expanded =
      trimmed === "~" || trimmed.startsWith("~/") ? join(homedir(), trimmed.slice(1)) : trimmed;
    return resolve(expanded);
  }
  if (source === "git") {
    const { address, folder } = readGitSpec(trimmed);
    return gitIdentity(address, folder);
  }
  const nameAtVersion = pinned.split(" ")[0] ?? pinned;
  return nameAtVersion.slice(0, Math.max(nameAtVersion.lastIndexOf("@"), 0)) || nameAtVersion;
}

/** Two folders of one repository are two things to add, each with its own updates. */
function gitIdentity(address: string, folder?: string): string {
  return folder ? `${address}/${folder}` : address;
}

/**
 * Copies what was fetched as plain files: a plugin made for another tool as
 * the runbook it becomes, so only what is taken over counts against the
 * caps, and anything else whole. The pin is over what was copied.
 */
async function takeFiles(
  from: string,
  dest: string,
  { workDir, borrow }: PluginFetchRequest,
  known: { suggestedId: string; author?: string; version?: string },
): Promise<{ pinned: string; leftOut?: LeftOut }> {
  const borrowed = borrow ? await borrowPlugin(from, join(workDir, "borrowed"), known) : null;
  if (!borrowed) return { pinned: await copyPlainTree(from, dest) };
  return { pinned: await copyPlainTree(borrowed.dir, dest), leftOut: borrowed.leftOut };
}

async function fetchFolder(
  spec: string,
  dest: string,
  request: PluginFetchRequest,
): Promise<FetchedPlugin> {
  const expanded = spec === "~" || spec.startsWith("~/") ? join(homedir(), spec.slice(1)) : spec;
  if (!isAbsolute(expanded)) {
    throw new PluginSourceError(`"${spec}" is not a full folder path; name it from the top.`);
  }
  const folder = resolve(expanded);
  const info = await lstat(folder).catch(() => null);
  if (!info?.isDirectory()) throw new PluginSourceError(`There is no folder at ${folder}.`);
  const suggestedId = basename(folder);
  const taken = await takeFiles(folder, dest, request, { suggestedId });
  return { dir: dest, ...taken, suggestedId, identity: folder };
}

/**
 * The address git would fetch for `address` once the person's own git
 * settings rewrite it (`url.<base>.insteadOf`): read without reaching the
 * network, so an install source is judged by where it really goes too.
 */
export async function gitFetchAddress(address: string, cwd: string): Promise<string> {
  return (await git(cwd, ["ls-remote", "--get-url", "--", address])).trim();
}

async function fetchGit(
  spec: string,
  workDir: string,
  dest: string,
  request: PluginFetchRequest,
): Promise<FetchedPlugin> {
  const { folder: listedFolder, asCommitted } = request;
  const named = readGitSpec(spec);
  const { address, ref } = named;
  const folder = listedFolder ?? named.folder;
  if (address.startsWith("-") || /^ext::/i.test(address)) {
    throw new PluginSourceError(`"${address}" is not an address it can come from.`);
  }
  if (ref && (!/^[A-Za-z0-9._/-]+$/.test(ref) || ref.startsWith("-"))) {
    throw new PluginSourceError(`"${ref}" is not a version it can be pinned to.`);
  }
  const clone = join(workDir, "clone");
  try {
    await git(
      workDir,
      [
        "clone",
        "--quiet",
        "--no-recurse-submodules",
        ...(asCommitted ? ["--no-checkout"] : []),
        "--",
        address,
        clone,
      ],
      { timeoutMs: FETCH_TIMEOUT_MS },
    );
    if (asCommitted) await checkOutAsCommitted(clone);
    if (ref || asCommitted) {
      await git(
        clone,
        ["-c", "advice.detachedHead=false", "checkout", "--quiet", "--detach", ref || "HEAD"],
        {
          timeoutMs: FETCH_TIMEOUT_MS,
        },
      );
    }
  } catch (error) {
    throw new PluginSourceError(
      `Could not fetch ${address}${ref ? ` at ${ref}` : ""}: ${firstLine(error)}`,
    );
  }
  const commit = await git(clone, ["rev-parse", "HEAD"]);
  const name =
    (folder ?? address)
      .replace(/[/\\]+$/, "")
      .split(/[/:\\]/)
      .pop() ?? "";
  const suggestedId = name.replace(/\.git$/, "");
  const author = /github\.com[/:]([\w.-]+)\//i.exec(address)?.[1];
  const { leftOut } = await takeFiles(
    folder ? await folderInside(clone, folder) : clone,
    dest,
    request,
    { suggestedId, version: commit.slice(0, 7), ...(author ? { author } : {}) },
  );
  return {
    dir: dest,
    pinned: commit,
    ...(leftOut ? { leftOut } : {}),
    suggestedId,
    identity: gitIdentity(address, named.folder),
  };
}

/**
 * Has a clone's checkout write each file's own bytes. Line endings
 * (`core.autocrlf`, Git for Windows' default) and the filters, idents and
 * encodings a `.gitattributes` names are all attributes of a path, and the
 * repository's own `info/attributes` outranks every other place they are set.
 */
async function checkOutAsCommitted(clone: string): Promise<void> {
  const info = join(clone, ".git", "info");
  await mkdir(info, { recursive: true });
  // i18n-exempt: git attributes, read by git alone.
  await writeFile(join(info, "attributes"), "* -text !eol !filter !ident !working-tree-encoding\n");
}

/**
 * `folder` inside a checkout, as real folders all the way: a link on the way
 * could lead out of the repository.
 */
async function folderInside(clone: string, folder: string): Promise<string> {
  let at = clone;
  for (const part of folder.split("/")) {
    if (!part || part === "." || part === ".." || part.includes("\\") || SKIPPED_DIRS.has(part))
      throw new PluginSourceError(`"${folder}" is not a folder inside the repository.`);
    at = join(at, part);
    const info = await lstat(at).catch(() => null);
    if (!info?.isDirectory())
      throw new PluginSourceError(`The repository has no folder ${folder} at that version.`);
  }
  return at;
}

async function fetchNpm(
  spec: string,
  dest: string,
  request: PluginFetchRequest,
): Promise<FetchedPlugin> {
  const { workDir, registry } = request;
  const packed = join(workDir, "packed");
  const scope = /^(@[^/]+)\//.exec(spec)?.[1];
  const named = registry
    ? [`--registry=${registry}`, ...(scope ? [`--${scope}:registry=${registry}`] : [])]
    : [];
  await mkdir(packed, { recursive: true });
  let stdout: string;
  try {
    // A throwaway cache of its own: nothing this install fetches is read
    // back by any other, and nothing another left behind is trusted here.
    stdout = await run(
      "npm",
      [
        "pack",
        spec,
        "--ignore-scripts",
        "--json",
        "--pack-destination",
        packed,
        "--cache",
        join(workDir, "npm-cache"),
        ...named,
      ],
      workDir,
    );
  } catch (error) {
    throw new PluginSourceError(`Could not fetch ${spec}: ${firstLine(error)}`);
  }
  const { name, version, filename, integrity } = packedEntry(stdout) ?? {};
  if (typeof name !== "string" || typeof version !== "string" || typeof filename !== "string") {
    throw new PluginSourceError(`Could not read what npm fetched for ${spec}.`);
  }
  // Under a policy the spec named one registry package: npm packing any other is refused.
  const at = spec.indexOf("@", 1);
  if (registry && name !== (at > 0 ? spec.slice(0, at) : spec)) {
    throw new PluginSourceError(`npm fetched ${name} for ${spec}, which is not the package named.`);
  }
  const unpacked = join(workDir, "unpacked");
  await mkdir(unpacked, { recursive: true });
  try {
    await run("tar", ["-xzf", join(packed, basename(filename)), "-C", unpacked], workDir);
  } catch (error) {
    throw new PluginSourceError(`Could not unpack ${name}@${version}: ${firstLine(error)}`);
  }
  const suggestedId = name.replace(/^@[^/]+\//, "");
  const { leftOut } = await takeFiles(join(unpacked, "package"), dest, request, {
    suggestedId,
    version,
  });
  return {
    dir: dest,
    pinned: `${name}@${version}${typeof integrity === "string" ? ` ${integrity}` : ""}`,
    ...(leftOut ? { leftOut } : {}),
    suggestedId,
    identity: name,
  };
}

export type PackedEntry = {
  name?: unknown;
  version?: unknown;
  filename?: unknown;
  integrity?: unknown;
};

/**
 * The package `npm pack --json` printed, or undefined when its output is not
 * JSON. npm 11 and earlier print an array of what they packed; npm 12 prints
 * an object keyed by package name, whose entries hold arrays of their own, so
 * the JSON starts at whichever bracket comes first. Anything npm logs before
 * it is skipped.
 */
export function packedEntry(stdout: string): PackedEntry | undefined {
  const starts = [stdout.indexOf("["), stdout.indexOf("{")].filter((at) => at >= 0);
  if (starts.length === 0) return undefined;
  let parsed: unknown;
  try {
    parsed = JSON.parse(stdout.slice(Math.min(...starts)));
  } catch {
    return undefined;
  }
  const entries: unknown[] = Array.isArray(parsed)
    ? parsed
    : parsed !== null && typeof parsed === "object"
      ? Object.values(parsed)
      : [];
  const [entry] = entries;
  return entry !== null && typeof entry === "object" ? (entry as PackedEntry) : undefined;
}

async function run(file: string, args: string[], cwd: string): Promise<string> {
  const command = atUtilityQos(file, args);
  const { stdout } = await execFileAsync(command.file, command.args, {
    cwd,
    // npm checks the registry for a newer npm whenever its cache has no note
    // of a recent check, and each install's cache is new: without this, even
    // packing a folder asks the network about npm itself.
    env: hostEnv({
      npm_config_ignore_scripts: "true",
      npm_config_audit: "false",
      npm_config_update_notifier: "false",
    }),
    maxBuffer: 16 * 1024 * 1024,
    timeout: FETCH_TIMEOUT_MS,
  });
  return stdout;
}

/**
 * Copies a plugin tree as plain files and directories, and returns the
 * pin of what it copied: `sha256:` over every relative path and its bytes,
 * in order. A link anywhere is refused - it could point outside the tree -
 * as is a device, a socket, or a tree past the caps. Version control and
 * installed dependencies stay behind.
 */
export async function copyPlainTree(from: string, to: string): Promise<string> {
  const files: { rel: string; bytes: Buffer }[] = [];
  let total = 0;
  const walk = async (dir: string, rel: string): Promise<void> => {
    const entries = (await readdir(dir, { withFileTypes: true })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
    for (const entry of entries) {
      const child = rel ? `${rel}/${entry.name}` : entry.name;
      if (entry.isDirectory()) {
        if (SKIPPED_DIRS.has(entry.name)) continue;
        await walk(join(dir, entry.name), child);
      } else if (entry.isFile()) {
        const bytes = await readFile(join(dir, entry.name));
        total += bytes.byteLength;
        files.push({ rel: child, bytes });
        if (files.length > PLUGIN_FILE_CAP || total > PLUGIN_BYTES_CAP) {
          throw new PluginSourceError(
            `It is too big for a panel: at most ${PLUGIN_FILE_CAP} files and ${PLUGIN_BYTES_CAP / 1024 / 1024} MB.`,
            // i18n-exempt: read by an author at the listing check, in English
            { file: ".", fix: "Take out files it does not need." },
          );
        }
      } else if (entry.isSymbolicLink()) {
        throw new PluginSourceError(`It holds a link (${child}); a panel is plain files.`, {
          file: child,
          // i18n-exempt: read by an author at the listing check, in English
          fix: "Put the file itself there instead of a link.",
        });
      } else {
        throw new PluginSourceError(`It holds something that is not a file (${child}).`, {
          file: child,
          // i18n-exempt: read by an author at the listing check, in English
          fix: "Take it out.",
        });
      }
    }
  };
  await walk(from, "");
  await rm(to, { recursive: true, force: true });
  const hash = createHash("sha256");
  for (const file of files) {
    const target = join(to, ...file.rel.split("/"));
    await mkdir(join(target, ".."), { recursive: true });
    await writeFile(target, file.bytes);
    hash.update(file.rel);
    hash.update("\0");
    hash.update(file.bytes);
    hash.update("\0");
  }
  await mkdir(to, { recursive: true });
  return `sha256:${hash.digest("hex")}`;
}

function firstLine(error: unknown): string {
  const text =
    (error as { stderr?: unknown })?.stderr && String((error as { stderr: unknown }).stderr).trim()
      ? String((error as { stderr: unknown }).stderr)
      : error instanceof Error
        ? error.message
        : String(error);
  return (
    text
      .split("\n")
      .map((line) => line.trim())
      .find(Boolean) ?? "unknown error"
  );
}
