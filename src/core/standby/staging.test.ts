import {
  chmodSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { clearLeftStaging, clearStaging, isUnread, stagedCopy } from "./staging";

/** Electron on Windows refuses to remove a read-only file, which no other system does. */
async function removeAsWindows(dir: string): Promise<void> {
  for (const name of readdirSync(dir, { recursive: true, encoding: "utf8" })) {
    const facts = statSync(join(dir, name));
    if (facts.isFile() && (facts.mode & 0o200) === 0)
      throw Object.assign(new Error(`EPERM, Permission denied: '${dir}'`), { code: "EPERM" });
  }
  rmSync(dir, { recursive: true, force: true });
}

describe("the stream's folder of temporary copies", () => {
  it("copies a read-only file as one the app may remove", async () => {
    const dir = scratchDir("heygm-staged-copy-");
    writeFileSync(join(dir, "a.pack"), "packed");
    chmodSync(join(dir, "a.pack"), 0o444);
    await stagedCopy(join(dir, "a.pack"), join(dir, "copy"));
    expect(readFileSync(join(dir, "copy"), "utf8")).toBe("packed");
    expect(statSync(join(dir, "copy")).mode & 0o200).toBe(0o200);
  });

  it("clears read-only copies an earlier version left, which kept the app from starting", async () => {
    const dir = join(scratchDir("heygm-staging-left-"), "standby-stream");
    mkdirSync(join(dir, "now"), { recursive: true });
    writeFileSync(join(dir, "now", "left"), "packed");
    chmodSync(join(dir, "now", "left"), 0o444);
    const lines: string[] = [];
    await clearStaging(dir, (line) => lines.push(line), removeAsWindows);
    expect(existsSync(dir)).toBe(false);
    expect(lines).toEqual([]);
  });

  it("logs a folder that stays, and never throws", async () => {
    const dir = scratchDir("heygm-staging-stays-");
    const lines: string[] = [];
    await clearStaging(
      dir,
      (line) => lines.push(line),
      () => Promise.reject(new Error("held open")),
    );
    expect(lines).toEqual([`could not clear ${dir}: Error: held open`]);
  });

  it("clears what earlier runs left and never the folder in use, one started meanwhile included", async () => {
    const parent = scratchDir("heygm-staging-runs-");
    const lines: string[] = [];
    const log = (line: string) => lines.push(line);
    for (const name of ["log", "earlier", "running", "started"])
      mkdirSync(join(parent, name, "log"), { recursive: true });
    let current = join(parent, "running");
    await clearLeftStaging(parent, () => current, log);
    expect(readdirSync(parent)).toEqual(["running"]);
    mkdirSync(join(parent, "started", "log"), { recursive: true });
    // The stream stops and starts again while the listing is read.
    const clearing = clearLeftStaging(parent, () => current, log);
    current = join(parent, "started");
    await clearing;
    expect(readdirSync(parent)).toEqual(["started"]);
    await clearLeftStaging(join(parent, "none"), () => current, log);
    expect(lines).toEqual([]);
  });

  it("tells a file that is gone from one that would not read", () => {
    const failed = (code: string) => Object.assign(new Error(code), { code });
    expect(["ENOENT", "ENOTDIR"].map((code) => isUnread(failed(code)))).toEqual([false, false]);
    expect(["EACCES", "EBUSY", "ENOSPC"].map((code) => isUnread(failed(code)))).toEqual([
      true,
      true,
      true,
    ]);
    expect(isUnread(new Error("not a file"))).toBe(false);
  });
});
