import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import type { SelfSourceLocation } from "../../src/core/selfSource/resolve";

/** Two releases and the source commit each was built from. */
const RELEASES = {
  "0.1.30": "41f82eb4b0d72b57cfc71ed1a44fd5ddaa1fe6bf",
  "0.5.0": "e30b36ed3e02b66135e409143dfd22b0b645247d",
} as const;

/** Small installed-source fixture: real module bytes and recorded release identities.
 * The resolver only needs the index envelope; this is not a full historical archive.
 */
export function sourceInstall(base: string, release: keyof typeof RELEASES = "0.1.30") {
  const repo = join(__dirname, "../..");
  const root = join(base, "self-source");
  const files = ["src/core/selfSource/resolve.ts", "src/shared/work.ts"] as const;
  for (const file of files) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    copyFileSync(join(repo, file), join(root, file));
  }
  const map = {
    version: release as string,
    commit: RELEASES[release] as string,
    modules: {
      [files[0]]: "out/main",
      [files[1]]: ["out/main", "out/preload", "out/renderer"],
    },
  };
  const write = () => {
    writeFileSync(join(base, "self-map.json"), JSON.stringify(map));
    writeFileSync(join(root, "self-map.json"), JSON.stringify(map));
  };
  write();
  const location: SelfSourceLocation & { computer: string; version: string } = {
    isPackaged: true,
    resourcesPath: base,
    appPath: join(base, "app.asar"),
    computer: "Work computer",
    version: map.version,
  };
  return { location, root, map, files, write };
}
