import { execFile } from "node:child_process";
import { constants } from "node:fs";
import { access } from "node:fs/promises";
import { homedir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import type { PlaytestView } from "@shared/playtest";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";

/**
 * The person's own Android tools (docs/playtest.md, "Android games"): where
 * Android Studio keeps them, and the virtual phones they made in it.
 */
export type AndroidSdk = { folder: string; adb: string; emulator: string };

const LIST_MS = 20_000;

function usualFolders(env: NodeJS.ProcessEnv, platform: NodeJS.Platform): string[] {
  const usual =
    platform === "win32"
      ? // i18n-exempt: folder names
        env.LOCALAPPDATA && join(env.LOCALAPPDATA, "Android", "Sdk")
      : // i18n-exempt: folder names
        join(env.HOME ?? homedir(), "Android", "Sdk");
  return [env.ANDROID_HOME, env.ANDROID_SDK_ROOT, usual].filter((each) => each !== undefined);
}

/** Null when no folder holds both the emulator and the tool that speaks to it. */
export async function findAndroidSdk(
  env = hostEnv(),
  platform = hostPlatform(),
): Promise<AndroidSdk | null> {
  const end = platform === "win32" ? ".exe" : "";
  for (const folder of usualFolders(env, platform)) {
    if (!folder) continue;
    const adb = join(folder, "platform-tools", `adb${end}`);
    const emulator = join(folder, "emulator", `emulator${end}`);
    try {
      await Promise.all([access(adb, constants.X_OK), access(emulator, constants.X_OK)]);
      return { folder, adb, emulator };
    } catch {}
  }
  return null;
}

/** The names of the person's virtual phones; the emulator may print notes of its own between them. */
export async function virtualPhones(sdk: AndroidSdk): Promise<string[]> {
  try {
    const { stdout } = await promisify(execFile)(sdk.emulator, ["-list-avds"], {
      env: hostEnv(),
      timeout: LIST_MS,
      windowsHide: true,
    });
    return stdout
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter((line) => /^[\w.-]+$/.test(line));
  } catch {
    return [];
  }
}

/** What an Android test would find here, for Settings. */
export async function androidHere(): Promise<PlaytestView["android"]> {
  const sdk = await findAndroidSdk();
  if (!sdk) return "missing";
  return (await virtualPhones(sdk)).length > 0 ? "found" : "no-phone";
}
