import { spawnSync } from "node:child_process";
import { describe, expect, it } from "vitest";
import { windowsBash } from "../pi/windowsBash";
import { longCommandWord } from "./longCommand";

const BASH = process.platform === "win32" ? windowsBash() : "/bin/bash";
const LONG = "x".repeat(100_500);

function run(command: string) {
  const word = longCommandWord(command);
  if (!word) throw new Error("the long command was left on the line");
  return spawnSync(BASH as string, ["-c", word], { input: command, encoding: "utf8" });
}

describe("a command too long for one line on Windows", () => {
  it("stays on the line when it fits, its quotes counted twice", () => {
    expect(longCommandWord("echo hi")).toBeUndefined();
    expect(longCommandWord("x".repeat(6_000))).toBeUndefined();
    expect(longCommandWord('"'.repeat(3_001))).toBeDefined();
    expect(longCommandWord('"'.repeat(3_000))).toBeUndefined();
  });

  it("reaches the second bash whole when it stays on the line", () => {
    const command = `printf '%s' '${"x".repeat(5_900)}' | wc -c`;
    expect(longCommandWord(command)).toBeUndefined();
    const args = ["-c", 'exec "$@" 2>&1', "sh", "/usr/bin/env", "bash", "-c", command];
    expect(spawnSync(BASH as string, args, { encoding: "utf8" }).stdout.trim()).toBe("5900");
  });

  it("runs whole from the shell's input, with no words of its own, and finds its input empty", () => {
    const ran = run(`printf '%s ' start "$#"; : ${LONG}; cat; printf 'it'"'"'s the end'`);
    expect(ran.stdout).toBe("start 0 it's the end");
    expect(ran.stderr).toBe("");
  });

  it("ends as the command ends", () => {
    expect(run(`: ${LONG}; exit 7`).status).toBe(7);
  });
});
