import { execFileSync } from "node:child_process";
import { expect, test } from "vitest";

/**
 * Windows does not tell `Pages.tsx` from `pages.ts` when an import names
 * neither ending, so two names that differ only in capital letters build on
 * Linux and stop the build on Windows.
 */
function mixedUp(files: readonly string[]): string[][] {
  const names = new Map<string, Set<string>>();
  for (const file of files) {
    const name = file.replace(/\.(d\.ts|[cm]?[jt]sx?|json)$/, "");
    const key = name.toLowerCase();
    names.set(key, (names.get(key) ?? new Set()).add(name));
  }
  return [...names.values()].filter((same) => same.size > 1).map((same) => [...same]);
}

test("no two files differ only in capital letters", () => {
  const files = execFileSync("git", ["ls-files"], { encoding: "utf8", maxBuffer: 2 ** 26 });
  expect(mixedUp(files.split("\n"))).toEqual([]);
  expect(mixedUp(["cards/Pages.tsx", "cards/pages.ts", "cards/pages.css"])).toHaveLength(1);
});
