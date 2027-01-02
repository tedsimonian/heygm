import { statSync } from "node:fs";
import { expect } from "@playwright/test";
import {
  onlyOwnerReaches,
  powerShellAccess,
  readAnsweredList,
} from "../../src/core/storage/ownerOnly";

/**
 * A file or folder the app keeps to its owner: by its mode on a Mac or Linux,
 * and by the access list it takes from the data folder on Windows, which
 * ignores modes (docs/windows-private-files.md).
 */
export async function expectPrivate(path: string, mode: 0o600 | 0o700 = 0o600): Promise<void> {
  if (process.platform !== "win32") {
    expect(statSync(path).mode & 0o777).toBe(mode);
    return;
  }
  const answer = await powerShellAccess({ set: [], read: [path] });
  const sddl = answer.read[0]?.sddl;
  expect(sddl, answer.read[0]?.error ?? undefined).toBeTruthy();
  expect(onlyOwnerReaches(readAnsweredList(sddl ?? "", answer), answer.user), sddl ?? "").toBe(
    true,
  );
}
