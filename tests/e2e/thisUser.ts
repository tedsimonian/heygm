import { spawnSync } from "node:child_process";
import { userInfo } from "node:os";
import type { DeviceUser } from "@shared/connection";
import { readWhoamiSid, windowsWhoami } from "../../src/core/devices/deviceUser";

/**
 * The user this run is, as a computer that joins a home names it: a number
 * on Mac and Linux, and on Windows, which gives a user none, its security
 * identifier.
 * @journey-area src/core/devices/deviceUser.ts
 */
export function thisUser(): DeviceUser {
  const name = userInfo().username;
  if (process.platform !== "win32") return { name, uid: process.getuid?.() ?? userInfo().uid };
  const said = spawnSync(windowsWhoami(), ["/user", "/fo", "csv", "/nh"], { encoding: "utf8" });
  const sid = readWhoamiSid(said.stdout ?? "");
  if (!sid) throw new Error("Windows did not say who runs this test.");
  return { name, sid };
}
