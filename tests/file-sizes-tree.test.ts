import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { treeSizes } from "../scripts/file-sizes";

/**
 * The size check's reading of the whole tree, which `pnpm check` runs through
 * real git over the project's own files; the rules it applies to what it reads
 * are in `tests/file-sizes.test.ts`.
 */
describe("the size check's reading of the tree", () => {
  let root: string | undefined;
  afterEach(() => {
    if (root) rmSync(root, { recursive: true, force: true });
    root = undefined;
  });

  it("reads the project's own tree", () => {
    const sizes = treeSizes(process.cwd());
    const waits = "scripts/main-thread-waits.ts";
    expect(sizes[waits]).toBe(readFileSync(waits, "utf8").match(/\n/g)?.length);
    expect(sizes["pnpm-lock.yaml"]).toBeUndefined();
  });

  // The bug a merge batch's checks found: a project's list of tracked paths
  // can pass the 1 MiB that execFileSync buffers by default, and reading the
  // tree then ended the size check with ENOBUFS.
  it("reads a whole tree whose list of tracked paths passes 1 MiB", () => {
    const dir = mkdtempSync(join(tmpdir(), "heygm-size-tree-"));
    root = dir;
    const git = (args: string[], input?: string) =>
      execFileSync("git", args, { cwd: dir, encoding: "utf8", input, maxBuffer: 64 * 1024 * 1024 });
    git(["init", "-q"]);
    writeFileSync(join(dir, "zz-last.ts"), "one\ntwo\n");
    git(["add", "zz-last.ts"]);
    // Tracked paths with no file on disk, which the check skips, so the list is long and the folder stays small.
    const blob = git(["hash-object", "-w", "zz-last.ts"]).trim();
    const long = "a".repeat(200);
    git(
      ["update-index", "--index-info"],
      Array.from({ length: 6000 }, (_, at) => `100644 ${blob}\t${long}/${at}.ts\n`).join(""),
    );
    expect(Buffer.byteLength(git(["ls-files", "-z"]))).toBeGreaterThan(1024 * 1024);
    expect(treeSizes(dir)).toEqual({ "zz-last.ts": 2 });
  });
});
