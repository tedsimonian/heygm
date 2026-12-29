import { execFileSync, spawnSync } from "node:child_process";
import { chmodSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { expect, it } from "vitest";
import { hostEnv } from "../src/core/hostEnv";
import { root } from "./helpers/releaseWorkflows";
import { scratchDir } from "./helpers/scratchDirs";

/**
 * Three merges, three releases, with the scripts release.yml runs, a project
 * and a GitHub made of folders, and tiny stand-ins for the installers. Nothing
 * here reaches the real GitHub.
 */
type Machine = { env: Record<string, string>; project: string; home: string; origin: string };

function run(
  m: Machine,
  file: string,
  args: string[],
  env: Record<string, string> = {},
  cwd = m.project,
) {
  const done = spawnSync(file, args, { cwd, encoding: "utf8", env: { ...m.env, ...env } });
  if (done.status !== 0)
    throw new Error(`${file} ${args.join(" ")}\n${done.stdout}\n${done.stderr}`);
  return done.stdout.trim();
}
const git = (m: Machine, ...args: string[]) => run(m, "git", args);

function machine(): Machine {
  const home = scratchDir("release-every-merge-");
  const origin = join(home, "origin.git");
  const project = join(home, "project");
  const bin = join(home, "bin");
  for (const folder of [project, bin]) mkdirSync(folder);
  writeFileSync(
    join(home, "gitconfig"),
    "[user]\n name = t\n email = t@example.com\n[advice]\n detachedHead = false\n",
  );
  // GitHub's side of `gh release`: publishing a draft makes its tag.
  writeFileSync(
    join(bin, "gh"),
    `#!/usr/bin/env bash
echo "$*" >> "${home}/gh.log"
case "$2" in
  view) exit 1 ;;
  edit) git --git-dir "${origin}" tag "$3" "$COMMIT" ;;
esac
`,
  );
  chmodSync(join(bin, "gh"), 0o755);
  const base = hostEnv();
  const m: Machine = {
    home,
    origin,
    project,
    env: {
      ...(base as Record<string, string>),
      PATH: `${bin}:${base.PATH ?? ""}`,
      GIT_CONFIG_GLOBAL: join(home, "gitconfig"),
      GIT_CONFIG_NOSYSTEM: "1",
      GITHUB_OUTPUT: join(home, "output"),
    },
  };
  execFileSync("git", ["init", "-q", "--bare", "-b", "main", origin], { env: m.env });
  git(m, "init", "-q", "-b", "main");
  git(m, "remote", "add", "origin", origin);
  mkdirSync(join(project, "release-notes/changes"), { recursive: true });
  mkdirSync(join(project, "packaging"));
  writeFileSync(join(project, "package.json"), '{\n  "name": "heygm",\n  "version": "0.1.30"\n}\n');
  writeFileSync(
    join(project, "release-notes/pre.json"),
    '{ "tag": "beta", "initialVersion": "0.1.30" }\n',
  );
  writeFileSync(
    join(project, "packaging/release-source.json"),
    readFileSync(join(root, "packaging/release-source.json")),
  );
  return m;
}

/** One pull request merged into main: a change file, on whatever main holds. */
function merge(m: Machine, id: string, bump: string, kind = "fix"): void {
  const pictures =
    kind === "fix" ? {} : { noPicture: "Nothing to see.", noDocsSite: "Nothing to say." };
  writeFileSync(
    join(m.project, `release-notes/changes/${id}.json`),
    JSON.stringify({
      bump,
      entries: [
        {
          id,
          kind,
          area: "settings",
          title: `About ${id}`,
          body: "Words.",
          ...pictures,
          provenance: { origin: "change" },
        },
      ],
      exclusions: [],
    }),
  );
  git(m, "add", "-A");
  git(m, "commit", "-qm", `feat: ${id}`);
  git(m, "push", "-q", "origin", "HEAD:refs/heads/main");
}

const script = (name: string) => join(root, "scripts/release", name);

/** The version job, on a fresh copy of main as GitHub makes one. */
function version(m: Machine): { version: string; commit: string } | null {
  git(m, "fetch", "-q", "--tags", "origin");
  git(m, "checkout", "-q", "--detach", "origin/main");
  writeFileSync(m.env.GITHUB_OUTPUT as string, "");
  run(m, script("commit-version.sh"), []);
  const said = Object.fromEntries(
    readFileSync(m.env.GITHUB_OUTPUT as string, "utf8")
      .split("\n")
      .filter(Boolean)
      .map((line) => line.split("=") as [string, string]),
  );
  return said.version ? { version: said.version, commit: said.commit as string } : null;
}

/** Tiny files under the names the three systems' builds leave. */
function installers(m: Machine, version: string): string {
  const built = mkdtempSync(join(m.home, "built-"));
  for (const end of [
    "windows-x64-setup.exe",
    "windows-x64.zip",
    "mac-universal.dmg",
    "mac-universal.zip",
  ])
    writeFileSync(join(built, `HeyGM-${version}-${end}`), end);
  for (const end of ["x86_64.rpm", "x86_64.AppImage", "aarch64.rpm", "arm64.AppImage"])
    writeFileSync(join(built, `heygm-${version}-linux-${end}`), end);
  for (const chip of ["amd64", "arm64"]) {
    const tree = mkdtempSync(join(m.home, "deb-"));
    mkdirSync(join(tree, "DEBIAN"));
    writeFileSync(
      join(tree, "DEBIAN/control"),
      `Package: heygm\nVersion: ${version}\nArchitecture: ${chip}\nMaintainer: t <t@example.com>\nDepends: libnss3\nDescription: t\n`,
    );
    run(m, "dpkg-deb", ["-b", tree, join(built, `heygm-${version}-linux-${chip}.deb`)]);
  }
  return built;
}

/** The publish job, in the order release.yml runs it. */
function publish(m: Machine, made: { version: string; commit: string }): string {
  const env = { VERSION: made.version, COMMIT: made.commit };
  const release = join(m.home, `release-${made.version}`);
  run(m, script("gather-files.sh"), [installers(m, made.version), release], env);
  run(m, script("publish.sh"), [release], env);
  run(m, script("publish-feed.sh"), [release, join(m.home, `feed-${made.version}`)], env);
  run(m, script("bring-to-main.sh"), [], env);
  git(m, "fetch", "-q", "--tags", "origin");
  return release;
}

const onMain = (m: Machine, path: string) => git(m, "show", `origin/main:${path}`);
const feed = (m: Machine, path: string) => JSON.parse(git(m, "show", `origin/update-feed:${path}`));

it("makes one release for each merge, and carries on when main refuses the changelog", () => {
  const m = machine();
  merge(m, "first", "minor", "feature");

  const one = version(m);
  expect(one?.version).toBe("0.2.0-beta.1");
  const release = publish(m, one as { version: string; commit: string });
  const page = readFileSync(join(release, "body.md"), "utf8");
  expect(page).toContain("This is a beta");
  expect(page).toContain("- **About first**: Words.");
  // Every download the page names is a file of the release.
  const files = run(m, "ls", [join(release, "files")]).split("\n");
  const named = [...page.matchAll(/releases\/download\/v0\.2\.0-beta\.1\/([^)]+)\)/g)].map(
    (found) => found[1],
  );
  expect(named).toHaveLength(5);
  expect(files).toEqual(expect.arrayContaining(named));
  expect(JSON.parse(onMain(m, "package.json")).version).toBe("0.2.0-beta.1");
  expect(feed(m, "heygm-updates.json").targets.alpha.version).toBe("0.2.0-beta.1");
  // The draft holds every file before it goes public.
  expect(
    readFileSync(join(m.home, "gh.log"), "utf8")
      .split("\n")
      .map((line) => line.split(" ")[1]),
  ).toEqual(["view", "create", "edit", undefined]);

  // With nothing new on main there is nothing to release.
  expect(version(m)).toBeNull();

  // Main now takes only pull requests, so the version commit stays off it.
  const guard = join(m.origin, "hooks/pre-receive");
  git(m, "checkout", "-q", "--detach", "origin/main");
  merge(m, "second", "patch");
  mkdirSync(join(m.origin, "hooks"), { recursive: true });
  writeFileSync(
    guard,
    '#!/bin/sh\nwhile read a b ref; do [ "$ref" = refs/heads/main ] && exit 1; done\nexit 0\n',
  );
  chmodSync(guard, 0o755);
  const two = version(m);
  // A small fix after a bigger change is the next beta of the same version.
  expect(two?.version).toBe("0.2.0-beta.2");
  const second = publish(m, two as { version: string; commit: string });
  expect(readFileSync(join(second, "body.md"), "utf8")).not.toContain("About first");
  expect(onMain(m, "CHANGELOG.md")).not.toContain("0.2.0-beta.2");

  // The next release still knows what was released, and brings it all along.
  writeFileSync(guard, "#!/bin/sh\nexit 0\n");
  git(m, "checkout", "-q", "--detach", "origin/main");
  merge(m, "third", "patch");
  const three = version(m);
  expect(three?.version).toBe("0.2.0-beta.3");
  publish(m, three as { version: string; commit: string });
  const changelog = onMain(m, "CHANGELOG.md");
  expect([...changelog.matchAll(/^## (\S+)/gm)].map((found) => found[1])).toEqual([
    "0.2.0-beta.3",
    "0.2.0-beta.2",
    "0.2.0-beta.1",
  ]);
  expect([...changelog.matchAll(/About (\w+)/g)].map((found) => found[1])).toEqual([
    "third",
    "second",
    "first",
  ]);
  expect(feed(m, "heygm-builds.json")).toMatchObject(expect.any(Object));
  expect(feed(m, "heygm-updates.json").targets.alpha.version).toBe("0.2.0-beta.3");

  // Taking the beta file away makes the next release the official one.
  git(m, "checkout", "-q", "--detach", "origin/main");
  git(m, "rm", "-q", "release-notes/pre.json");
  merge(m, "official", "patch");
  expect(version(m)?.version).toBe("0.2.0");
}, 60_000);

it("makes a page with the notes alone while installers are off", () => {
  const m = machine();
  const pageOnly = (made: { version: string; commit: string }) => {
    const env = { VERSION: made.version, COMMIT: made.commit };
    const release = join(m.home, `release-${made.version}`);
    run(m, script("page-only.sh"), [release], env);
    run(m, script("publish.sh"), [release], env);
    run(m, script("bring-to-main.sh"), [], env);
    git(m, "fetch", "-q", "--tags", "origin");
    return readFileSync(join(release, "body.md"), "utf8");
  };
  merge(m, "first", "minor", "feature");
  const one = version(m) as { version: string; commit: string };
  const page = pageOnly(one);
  expect(page).toContain("No download yet");
  expect(page).toContain("- **About first**: Words.");
  const made = readFileSync(join(m.home, "gh.log"), "utf8")
    .split("\n")
    .find((line) => line.startsWith("release create"));
  expect(made).toContain("release create v0.2.0-beta.1 --draft --prerelease");
  // Nothing follows the notes: the release holds no file.
  expect(made).toMatch(/--notes-file \S+body\.md$/);
  expect(JSON.parse(onMain(m, "package.json")).version).toBe("0.2.0-beta.1");
  // Installed copies hear nothing about a version they cannot get.
  expect(git(m, "ls-remote", "origin", "update-feed")).toBe("");

  // The first release with installers takes the next number and tells them.
  git(m, "checkout", "-q", "--detach", "origin/main");
  merge(m, "second", "patch");
  const two = version(m) as { version: string; commit: string };
  expect(two.version).toBe("0.2.0-beta.2");
  publish(m, two);
  expect(feed(m, "heygm-updates.json").targets.alpha.version).toBe("0.2.0-beta.2");
}, 60_000);

it("stops when a system's installer is missing", () => {
  const m = machine();
  merge(m, "first", "patch");
  const made = version(m) as { version: string; commit: string };
  const built = installers(m, made.version);
  run(m, "rm", [join(built, `HeyGM-${made.version}-mac-universal.dmg`)]);
  expect(() =>
    run(m, script("gather-files.sh"), [built, resolve(m.home, "out")], {
      VERSION: made.version,
      COMMIT: made.commit,
    }),
  ).toThrow(/mac-universal\.dmg/);
}, 60_000);
