import { execFileSync, spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { windowsBash } from "../pi/windowsBash";
import { keepLongCommand } from "./longCommand";

const BASH = process.platform === "win32" ? windowsBash() : "/bin/bash";
const LONG = "x".repeat(100_500);

describe("a command too long for one line on Windows", () => {
  it("stays on the line when it fits, its quotes counted twice", () => {
    expect(keepLongCommand("echo hi")).toBeUndefined();
    expect(keepLongCommand("x".repeat(24_000))).toBeUndefined();
    expect(keepLongCommand('"'.repeat(12_001))?.remove()).toBeUndefined();
    expect(keepLongCommand('"'.repeat(12_000))).toBeUndefined();
  });

  it("runs from a file to its end, with no words of its own, and the file goes", () => {
    const kept = keepLongCommand(`printf '%s ' start "$#"; : ${LONG}; printf 'it'"'"'s the end'`);
    if (!kept) throw new Error("the long command was not kept");
    const file = kept.args[2];
    expect(existsSync(file)).toBe(true);
    expect(execFileSync(BASH as string, ["-c", ...kept.args], { encoding: "utf8" })).toBe(
      "start 0 it's the end",
    );
    kept.remove();
    expect(existsSync(file)).toBe(false);
  });

  it("ends as the command ends", () => {
    const kept = keepLongCommand(`: ${LONG}; exit 7`);
    if (!kept) throw new Error("the long command was not kept");
    expect(spawnSync(BASH as string, ["-c", ...kept.args]).status).toBe(7);
    kept.remove();
  });
});
