import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

// Windows and a Mac's usual disk read two names that differ only by capital
// letters as one file. QuestionPages.tsx beside questionPages.ts built on
// Linux and stopped the build on Windows, where an import of one found the
// other. An import leaves the ending out, so names are compared without it.

const SCRIPT = /\.(?:d\.)?[cm]?[jt]sx?$/;

/** The groups of paths that such a disk, or an import on it, cannot tell apart. */
function clashes(paths: readonly string[]): string[][] {
  const groups = new Map<string, Set<string>>();
  const add = (name: string) => {
    const key = name.toLowerCase();
    groups.set(key, (groups.get(key) ?? new Set()).add(name));
  };
  for (const path of paths) {
    const folders = path.split("/").slice(0, -1);
    folders.forEach((_, at) => {
      add(folders.slice(0, at + 1).join("/"));
    });
    add(path);
    if (SCRIPT.test(path)) add(path.replace(SCRIPT, ""));
  }
  return [...groups.values()].filter((names) => names.size > 1).map((names) => [...names]);
}

test("names that differ only by capital letters are found, with their endings and their folders", () => {
  expect(clashes(["src/a/Pages.tsx", "src/a/pages.ts"])).toEqual([["src/a/Pages", "src/a/pages"]]);
  expect(clashes(["src/a/Pages.css", "src/a/pages.css"])).toHaveLength(1);
  expect(clashes(["src/Cards/a.ts", "src/cards/b.ts"])).toEqual([["src/Cards", "src/cards"]]);
  expect(clashes(["src/a/pages.ts", "src/a/pages.test.ts", "src/a/pages.css"])).toEqual([]);
});

test("no two files of the project differ only by capital letters", () => {
  const listed = execFileSync(
    "git",
    ["ls-files", "-z", "--cached", "--others", "--exclude-standard"],
    {
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    },
  );
  expect(clashes(listed.split("\0").filter(Boolean))).toEqual([]);
});
