/**
 * The next release's version and the notes people read about it
 * (docs/releases.md). It reads the change files under release-notes/changes/,
 * each naming how big its change is, and the `v*` tags of what was released.
 *
 *   node scripts/release-version.ts next
 *     Prints the version the next release takes, or nothing when everything
 *     here was already released.
 *   node scripts/release-version.ts newest
 *     Of the tags on standard input, prints the newest released version.
 *   node scripts/release-version.ts prepare [--date YYYY-MM-DD]
 *     Writes that version into package.json, adds its section on top of
 *     CHANGELOG.md and prints the version.
 *   node scripts/release-version.ts body --version <v> --out <file> [--no-installers]
 *     The words of the GitHub release: what to download, or that there is no
 *     download yet, then that version's section of CHANGELOG.md.
 *
 * `--repo <dir>` points at another checkout. Nothing here commits, tags or
 * publishes. Plain Node 24 type stripping, so it runs before any install.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import {
  type Bump,
  type EntryKind,
  type NoteEntry,
  type NoteFile,
  parseNoteFile,
} from "../src/core/releaseNotes/catalog.ts";
import { compareSemver, isEarlyVersion, isStableVersion, parseSemver } from "../src/shared/semver.ts";

const CHANGES = "release-notes/changes";
const PRE = "release-notes/pre.json";
const CHANGELOG = "CHANGELOG.md";
const CHANGELOG_TOP = `# What's new in HeyGM

Every version of HeyGM, newest first.
`;

/** While this file exists every release is an early one, such as 0.2.0-beta.1. */
export type Pre = {
  tag: "beta";
  /** The version the first early release counts up from. */
  initialVersion: string;
};

const SIZES: readonly Bump[] = ["patch", "minor", "major"];

/** How big a change file says its change is; one from before files said it goes by its kinds. */
export function bumpOf(file: NoteFile): Bump {
  return file.bump ?? (file.entries.some((entry) => entry.kind === "feature") ? "minor" : "patch");
}

function raised(version: string, bump: Bump): string {
  const parsed = parseSemver(version);
  if (!parsed) throw new Error(`"${version}" is not a version`);
  const [major, minor, patch] = [parsed.major, parsed.minor, parsed.patch].map(Number) as [
    number,
    number,
    number,
  ];
  if (bump === "major") return `${major + 1}.0.0`;
  return bump === "minor" ? `${major}.${minor + 1}.0` : `${major}.${minor}.${patch + 1}`;
}

/**
 * The next version: the last official one raised by the biggest change since
 * it, with the early tag and its next number while `pre` stands.
 */
export function nextVersion(input: {
  /** Every version released so far. */
  released: readonly string[];
  /** The size of each change since the last official version. */
  bumps: readonly Bump[];
  current: string;
  pre: Pre | null;
}): string {
  const { released, pre } = input;
  const official = newest(released.filter(isStableVersion));
  const biggest = SIZES[Math.max(0, ...input.bumps.map((bump) => SIZES.indexOf(bump)))] as Bump;
  const core = raised(official ?? pre?.initialVersion ?? coreOf(input.current), biggest);
  if (!pre) return official ? core : coreOf(newest(released) ?? core);
  const numbers = released
    .filter((version) => version.startsWith(`${core}-${pre.tag}.`))
    .map((version) => Number(version.split(".").at(-1)));
  return `${core}-${pre.tag}.${Math.max(0, ...numbers) + 1}`;
}

const isReleased = (version: string): boolean => isStableVersion(version) || isEarlyVersion(version);

const coreOf = (version: string): string => version.split("-")[0] as string;

function newest(versions: readonly string[]): string | null {
  return versions.reduce<string | null>(
    (best, version) => (best === null || (compareSemver(version, best) ?? 0) > 0 ? version : best),
    null,
  );
}

const HEADINGS: readonly [EntryKind, string][] = [
  ["feature", "New"],
  ["improvement", "Better"],
  ["fix", "Fixed"],
  ["removal", "Removed"],
  ["maintenance", "Behind the scenes"],
];

/** One version's section of CHANGELOG.md, in the words of its change files. */
export function changelogSection(version: string, date: string, entries: readonly NoteEntry[]): string {
  const parts = HEADINGS.flatMap(([kind, heading]) => {
    const of = entries.filter((entry) => entry.kind === kind);
    if (of.length === 0) return [];
    const lines = of.map((entry) => `- **${entry.title}**${entry.body ? `: ${entry.body}` : ""}`);
    return [`### ${heading}\n\n${lines.join("\n")}`];
  });
  const said = parts.length > 0 ? parts : ["Small work behind the scenes. Nothing you use looks or works differently."];
  return `## ${version} (${date})\n\n${said.join("\n\n")}\n`;
}

/** The text of a version's section, without its heading. */
export function sectionOf(changelog: string, version: string): string {
  const at = changelog.split("\n").findIndex((line) => line.startsWith(`## ${version} (`));
  if (at < 0) throw new Error(`${CHANGELOG} has no section for ${version}`);
  const rest = changelog.split("\n").slice(at + 1);
  const end = rest.findIndex((line) => line.startsWith("## "));
  return (end < 0 ? rest : rest.slice(0, end)).join("\n").trim();
}

/**
 * The GitHub release's own page: what to download and how to open it, then what
 * is new. With no `installers` it says there is no download yet.
 */
export function releaseBody(input: {
  version: string;
  downloadBase: string;
  section: string;
  installers: boolean;
}): string {
  const { version } = input;
  const file = (name: string, words: string) => `[${words}](${input.downloadBase}v${version}/${name})`;
  const early = isEarlyVersion(version)
    ? "This is a beta: an early version. Things can still break or change.\n\n"
    : "";
  if (!input.installers)
    return `${early}## No download yet

HeyGM isn't ready to download. This page only shows what changed. The download will come with a later version.

GitHub adds two "Source code" files below by itself. They are for programmers and don't install HeyGM.

## What's new

${input.section}
`;
  return `${early}## Download

| Your computer | Get this |
| --- | --- |
| Windows | ${file(`HeyGM-${version}-windows-x64-setup.exe`, "HeyGM for Windows")} |
| Mac | ${file(`HeyGM-${version}-universal.dmg`, "HeyGM for Mac")} |
| Linux | ${file(`heygm-${version}-linux-x86_64.AppImage`, "HeyGM for Linux")}, or ${file(`heygm-${version}-linux-amd64.deb`, "for Ubuntu")}, or ${file(`heygm-${version}-linux-x86_64.rpm`, "for Fedora")} |

Already have HeyGM on Windows or Linux? You don't need this page. HeyGM shows an Update button when a new version is ready.

**Windows** may say "Windows protected your PC". Press **More info**, then **Run anyway**.

**Mac** stops HeyGM the first time you open it, and may do so again after each new download. Open HeyGM once, then open **System Settings**, **Privacy & Security**, scroll down and press **Open Anyway**. HeyGM can't update itself on a Mac yet: for each new version, download it here again and replace the old one.

They say this because HeyGM is free and has no paid certificate from Microsoft or Apple yet.

## What's new

${input.section}
`;
}

class Checkout {
  readonly root: string;
  constructor(root: string) {
    this.root = root;
  }
  git(...args: string[]): string {
    return execFileSync("git", args, { cwd: this.root, encoding: "utf8", maxBuffer: 64 * 1024 * 1024 }).trim();
  }
  read(path: string): string {
    return readFileSync(join(this.root, path), "utf8");
  }
  /** The versions released on this history. */
  released(): string[] {
    return this.git("tag", "--list", "v*", "--merged", "HEAD")
      .split("\n")
      .map((tag) => tag.slice(1))
      .filter(isReleased);
  }
  pre(): Pre | null {
    if (!existsSync(join(this.root, PRE))) return null;
    const pre = JSON.parse(this.read(PRE)) as Pre;
    if (pre.tag !== "beta" || !isStableVersion(pre.initialVersion))
      throw new Error(`${PRE} needs "tag": "beta" and an "initialVersion" such as "0.1.30"`);
    return pre;
  }
  /** The change files here that `since` did not carry, all of them with no `since`. */
  changes(since: string | null): NoteFile[] {
    const had = new Set(
      since ? this.git("ls-tree", "--name-only", `v${since}`, "--", `${CHANGES}/`).split("\n") : [],
    );
    return readdirSync(join(this.root, CHANGES))
      .filter((name) => name.endsWith(".json"))
      .sort()
      .map((name) => `${CHANGES}/${name}`)
      .filter((path) => !had.has(path))
      .map((path) => {
        const { file, problems } = parseNoteFile(JSON.parse(this.read(path)), path);
        if (problems.length > 0) throw new Error(problems.join("\n"));
        return file;
      });
  }
  /** The next version and what is new in it, or null when all of this was released. */
  next(): { version: string; entries: NoteEntry[] } | null {
    const released = this.released();
    const last = newest(released);
    if (last && this.git("rev-list", "--count", `v${last}..HEAD`) === "0") return null;
    const version = nextVersion({
      released,
      bumps: this.changes(newest(released.filter(isStableVersion))).map(bumpOf),
      current: (JSON.parse(this.read("package.json")) as { version: string }).version,
      pre: this.pre(),
    });
    return { version, entries: this.changes(last).flatMap((file) => file.entries) };
  }
  prepare(date: string): string {
    const next = this.next();
    if (!next) return "";
    const pkg = this.read("package.json");
    writeFileSync(
      join(this.root, "package.json"),
      pkg.replace(/^( {2}"version": )"[^"]*"/m, `$1"${next.version}"`),
    );
    const before = existsSync(join(this.root, CHANGELOG)) ? this.read(CHANGELOG) : CHANGELOG_TOP;
    const at = before.search(/^## /m);
    const [top, rest] = at < 0 ? [before, ""] : [before.slice(0, at), before.slice(at)];
    const section = changelogSection(next.version, date, next.entries);
    writeFileSync(
      join(this.root, CHANGELOG),
      `${top.trimEnd()}\n\n${section}${rest ? `\n${rest}` : ""}`,
    );
    return next.version;
  }
}

function main(argv: string[]): void {
  const { positionals, values } = parseArgs({
    args: argv,
    allowPositionals: true,
    options: {
      repo: { type: "string" },
      date: { type: "string" },
      version: { type: "string" },
      out: { type: "string" },
      "no-installers": { type: "boolean", default: false },
    },
  });
  const [command] = positionals;
  if (command === "newest") {
    const tags = readFileSync(0, "utf8").split("\n");
    console.log(newest(tags.map((tag) => tag.slice(1)).filter(isReleased)) ?? "");
    return;
  }
  const checkout = new Checkout(resolve(values.repo ?? join(import.meta.dirname, "..")));
  if (command === "next") console.log(checkout.next()?.version ?? "");
  else if (command === "prepare")
    console.log(checkout.prepare(values.date ?? new Date().toISOString().slice(0, 10)));
  else if (command === "body" && values.version && values.out) {
    const { downloadBase } = JSON.parse(checkout.read("packaging/release-source.json")) as {
      downloadBase: string;
    };
    const section = sectionOf(checkout.read(CHANGELOG), values.version);
    writeFileSync(
      resolve(values.out),
      releaseBody({ version: values.version, downloadBase, section, installers: !values["no-installers"] }),
    );
  } else throw new Error("usage: node scripts/release-version.ts next | newest | prepare | body --version <v> --out <file> [--no-installers]");
}

if (process.argv[1] && fileURLToPath(import.meta.url) === resolve(process.argv[1]))
  main(process.argv.slice(2));
