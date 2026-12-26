import { execFile, execFileSync } from "node:child_process";
import { chmodSync, readFileSync, writeFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { join, resolve } from "node:path";
import { promisify } from "node:util";
import { describe, expect, it, onTestFinished } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";

/**
 * Git Bash on Windows rewrites an argument that starts with a slash into a
 * Windows path before a Windows program gets it. The launchers write theirs so
 * that it arrives as the caller meant it.
 */
const BIN = resolve("resources/axi-bin");

describe("arguments Git Bash would rewrite", () => {
  it("sends a forge path without its leading slash on Windows, however it was given", async () => {
    const asked: string[][] = [];
    const server = createServer((request, response) => {
      let body = "";
      request.on("data", (chunk) => {
        body += chunk;
      });
      request.on("end", () => {
        asked.push(new URLSearchParams(body).getAll("arg"));
        response.end("0\nok");
      });
    });
    await new Promise<void>((done) => server.listen(0, "127.0.0.1", done));
    onTestFinished(() => void server.close());
    const key = join(scratchDir("heygm-forge-path-"), "key");
    writeFileSync(key, "x-key: test\n");
    const runOn = (system: string, ...args: string[]) =>
      promisify(execFile)(join(BIN, "heygm-forge-axi"), args, {
        env: {
          PATH: process.env.PATH,
          OSTYPE: system,
          HEYGM_AXI_ADDRESS: `127.0.0.1:${(server.address() as AddressInfo).port}`,
          HEYGM_AXI_KEY: key,
        },
      });
    await runOn("msys", "read", "--path", "/repos/o/r", "--fields", "name");
    await runOn("msys", "read", "--path=/repos/o/r");
    await runOn("msys", "read", "--path", "repos/o/r", "--note", "/kept");
    await runOn("linux-gnu", "read", "--path", "/repos/o/r");
    expect(asked).toEqual([
      ["read", "--path", "repos/o/r", "--fields", "name"],
      ["read", "--path=repos/o/r"],
      ["read", "--path", "repos/o/r", "--note", "/kept"],
      ["read", "--path", "/repos/o/r"],
    ]);
  });

  it("doubles cmd's own switches for a heavy run on Windows, and no other program's", () => {
    const script = readFileSync(join(BIN, "heygm-load-run"), "utf8");
    const helper = script.match(/^_windows_run\(\) \{\n[\s\S]*?^\}\n/m)?.[0];
    expect(helper).toBeTruthy();
    const dir = scratchDir("heygm-windows-run-");
    for (const name of ["cmd", "CMD.EXE", "tool"]) {
      writeFileSync(join(dir, name), "#!/bin/sh\nprintf '%s\\n' \"$@\"\nexit 7\n");
      chmodSync(join(dir, name), 0o755);
    }
    const run = (...args: string[]) =>
      execFileSync("bash", ["-c", `${helper}_windows_run "$@"; echo "exit $?"`, "bash", ...args], {
        encoding: "utf8",
      })
        .trimEnd()
        .split("\n");
    expect(run(join(dir, "cmd"), "/d", "/s", "/c", "echo ok && exit 7", "/c")).toEqual([
      "//d",
      "//s",
      "//c",
      "echo ok && exit 7",
      "/c",
      "exit 7",
    ]);
    expect(run(join(dir, "CMD.EXE"), "//c", "dir")).toEqual(["//c", "dir", "exit 7"]);
    expect(run(join(dir, "tool"), "/c", "x")).toEqual(["/c", "x", "exit 7"]);
  });
});
