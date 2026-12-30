import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { expect, it } from "vitest";
import { hostEnv } from "../src/core/hostEnv";
import { root } from "./helpers/releaseWorkflows";

// The Linux updater runs as root, so it follows only GitHub's own step from a
// release file to the servers that keep it (docs/linux-packages.md).
const program = join(root, "packaging/linux/updater/heygm-update");

function follows(from: string, to: string): boolean {
  const code = `
import importlib.machinery, importlib.util, sys, urllib.request, urllib.error
loader = importlib.machinery.SourceFileLoader("updater", sys.argv[1])
updater = importlib.util.module_from_spec(importlib.util.spec_from_loader("updater", loader))
sys.dont_write_bytecode = True
loader.exec_module(updater)
try:
    asked = urllib.request.Request(sys.argv[2])
    print(updater.ReleaseRedirect().redirect_request(asked, None, 302, "Found", {}, sys.argv[3]).full_url)
except urllib.error.HTTPError:
    print("refused")
`;
  const done = spawnSync("python3", ["-c", code, program, from, to], {
    encoding: "utf8",
    env: hostEnv(),
  });
  expect(done.status, done.stderr).toBe(0);
  return done.stdout.trim() === to;
}

it("follows a release file to GitHub's own file servers and nowhere else", () => {
  const file = "https://github.com/o/r/releases/download/v1/x.deb";
  expect(follows(file, "https://release-assets.githubusercontent.com/x")).toBe(true);
  expect(follows(file, "https://objects.githubusercontent.com/x")).toBe(true);
  for (const elsewhere of [
    "https://example.com/x",
    "http://release-assets.githubusercontent.com/x",
    "https://release-assets.githubusercontent.com.example.com/x",
    "https://x@example.com/x",
  ])
    expect(follows(file, elsewhere), elsewhere).toBe(false);
  expect(follows("https://example.com/x", "https://objects.githubusercontent.com/x")).toBe(false);
});
