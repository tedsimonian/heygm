import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";

const exec = promisify(execFile);
type WslList = () => Promise<string>;

const listDistributions: WslList = async () => {
  const { stdout } = await exec("wsl.exe", ["--list", "--quiet"], {
    env: hostEnv({ WSL_UTF8: "1" }),
    timeout: 5_000,
    windowsHide: true,
  });
  return stdout;
};

/** Docker Desktop keeps distributions of its own, which nobody installs Claude Code in. */
const DOCKER_DISTRIBUTION = /^docker-desktop/i;

/**
 * Whether this Windows PC has a WSL distribution a person may keep Claude
 * Code in (docs/claude-client.md, "Claude Code inside WSL"). It only reads
 * the list: looking inside a distribution would start it.
 */
export async function hasWsl(
  list: WslList = listDistributions,
  platform = hostPlatform(),
): Promise<boolean> {
  if (platform !== "win32") return false;
  try {
    // An older wsl.exe ignores WSL_UTF8 and answers in UTF-16.
    const names = (await list()).replaceAll("\0", "").split(/\r?\n/);
    return names.some((name) => name.trim() !== "" && !DOCKER_DISTRIBUTION.test(name.trim()));
  } catch {
    // No WSL, or none that answers.
    return false;
  }
}
