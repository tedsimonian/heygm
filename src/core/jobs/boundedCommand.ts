import { spawn } from "node:child_process";
import { homedir } from "node:os";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";
import { killGroup } from "./jobManager";

/**
 * How a command the person saved ended: it exited with what it printed, it
 * could not start, it ran past its time limit, it printed past its output
 * limit, or its caller gave up on it.
 */
export type BoundedOutcome =
  | { kind: "exited"; code: number | null; output: string }
  | { kind: "failed" }
  | { kind: "timeout" }
  | { kind: "too-much" }
  | { kind: "aborted" };

/**
 * Runs a command the person saved (a custom connection's token command, an
 * allowance reader) once, from their home folder with `hostEnv()`, taking
 * no input and discarding standard error. Its time and output are bounded:
 * at either limit, or on `signal`, everything it started is stopped - its
 * process group, or on Windows its whole tree through taskkill, since
 * killing cmd.exe alone leaves the program it started running - and the run
 * ends then, even while a program that left the group still holds the
 * output open. It never rejects.
 *
 * `cwd` runs it from another folder, and `tail` keeps what it printed last,
 * standard error included, in place of stopping it at the output limit.
 */
export function runBoundedCommand(
  command: string,
  limits: {
    timeLimitMs: number;
    outputLimit: number;
    signal?: AbortSignal;
    cwd?: string;
    tail?: true;
  },
): Promise<BoundedOutcome> {
  return new Promise((settle) => {
    let settled = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // Declared before `done`, which removes it, since a spawn that throws
    // settles before anything else here runs.
    let aborted = () => {};
    const done = (outcome: BoundedOutcome) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      limits.signal?.removeEventListener("abort", aborted);
      settle(outcome);
    };
    const windows = hostPlatform() === "win32";
    let child: ReturnType<typeof spawn>;
    try {
      child = spawn(command, [], {
        shell: true,
        cwd: limits.cwd ?? homedir(),
        env: hostEnv(),
        detached: !windows,
        // A program run every few minutes must not flash a console window.
        windowsHide: true,
        stdio: ["ignore", "pipe", limits.tail ? "pipe" : "ignore"],
      });
    } catch {
      done({ kind: "failed" });
      return;
    }
    const chunks: Buffer[] = [];
    let bytes = 0;
    const stop = (outcome: BoundedOutcome) => {
      chunks.length = 0;
      killGroup({ child, windows }, "SIGKILL");
      child.stdout?.destroy();
      child.stderr?.destroy();
      done(outcome);
    };
    aborted = () => stop({ kind: "aborted" });
    timer = setTimeout(() => stop({ kind: "timeout" }), limits.timeLimitMs);
    limits.signal?.addEventListener("abort", aborted, { once: true });
    if (limits.signal?.aborted) aborted();
    const read = (chunk: Buffer) => {
      if (settled) return;
      bytes += chunk.length;
      if (limits.tail) {
        chunks.push(chunk);
        while (bytes - (chunks[0]?.length ?? 0) >= limits.outputLimit)
          bytes -= chunks.shift()?.length ?? 0;
      } else if (bytes > limits.outputLimit) stop({ kind: "too-much" });
      else chunks.push(chunk);
    };
    child.stdout?.on("data", read);
    child.stderr?.on("data", read);
    child.once("error", () => done({ kind: "failed" }));
    child.once("close", (code) => {
      const printed = Buffer.concat(chunks);
      const output = (limits.tail ? printed.subarray(-limits.outputLimit) : printed).toString(
        "utf8",
      );
      chunks.length = 0;
      done({ kind: "exited", code, output });
    });
  });
}
