import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { afterEach, describe, expect, it } from "vitest";
import {
  KEPT_TEXTS,
  licensesText,
  PACKAGE_LICENSES_FILE,
  packageText,
  productionPackages,
} from "../scripts/package-licenses";
import { loadYamlFile } from "./helpers/releaseWorkflows";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const scratch: string[] = [];

/** A package folder as npm would install it, with the files given. */
function installed(json: object, files: Record<string, string> = {}): string {
  const dir = mkdtempSync(join(tmpdir(), "gm-package-licenses-"));
  scratch.push(dir);
  writeFileSync(join(dir, "package.json"), JSON.stringify({ version: "1.0.0", ...json }));
  for (const [name, text] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    writeFileSync(join(dir, name), text);
  }
  return dir;
}

afterEach(() => {
  for (const dir of scratch.splice(0)) rmSync(dir, { recursive: true, force: true });
});

type Resources = { extraResources?: Array<{ from: string; to: string }> };

describe("the license texts a download carries", () => {
  it("finds a text for every npm package the app depends on", () => {
    const dirs = productionPackages(root);
    expect(dirs.length).toBeGreaterThan(100);
    for (const dir of dirs) expect(packageText(root, dir).texts, dir).not.toEqual([]);
  });

  it("refuses a package with no text, naming it and what passes", () => {
    const dir = installed({ name: "no-text", license: "MIT" });
    expect(() => packageText(root, dir)).toThrow(/no-text 1\.0\.0 \(MIT\).*KEPT_TEXTS/);
  });

  it("refuses a kept text once the package declares another license", () => {
    const dir = installed({ name: "qrcode-generator", license: "GPL-3.0" });
    expect(() => packageText(root, dir)).toThrow(/qrcode-generator/);
  });

  it("takes Markdown licenses, a README's whole text and vendored code's own", () => {
    const markdown = installed(
      { name: "a", license: "MIT" },
      { "LICENSE.md": "Text A", "vendor/b/LICENSE": "Text B", "node_modules/c/LICENSE": "Text C" },
    );
    expect(packageText(root, markdown).texts).toEqual(["Text A", "Text B"]);
    const readme = installed(
      { name: "d", license: "MIT" },
      { "README.md": "# d\n\nUse it.\n\nLicense\n-------\n\nPermission is hereby granted, free" },
    );
    expect(packageText(root, readme).texts).toEqual([
      "License\n-------\n\nPermission is hereby granted, free",
    ]);
  });

  it("writes a text two packages share once, under both names", () => {
    const shared = { LICENSE: "Shared words" };
    const text = licensesText(root, [
      installed({ name: "one", license: "MIT" }, shared),
      installed({ name: "two", license: "MIT" }, shared),
    ]);
    expect(text.split("Shared words")).toHaveLength(2);
    expect(text).toContain("one 1.0.0\ntwo 1.0.0\n\nShared words");
  });

  it("keeps every text file in use, and every file it names", () => {
    const named = KEPT_TEXTS.flatMap((entry) => entry.files);
    const kept = readdirSync(join(root, "packaging/license-texts"));
    expect(kept.sort()).toEqual([...named, "git-GPL-2.0.txt"].sort());
  });

  it("packs the texts on every system, and git's, Electron's and Chromium's on a Mac", () => {
    const config = loadYamlFile("electron-builder.yml") as Resources & { mac: Resources };
    const shared = [
      { from: PACKAGE_LICENSES_FILE, to: "licenses/npm-packages-LICENSES.txt" },
      {
        from: "src/shared/story/LICENSE-story-boarder.txt",
        to: "licenses/story-boarder-LICENSE.txt",
      },
      {
        from: "resources/runbooks/game-craft/LICENSE.txt",
        to: "licenses/gamedev-craft-LICENSE.txt",
      },
    ];
    for (const entry of shared) expect(config.extraResources).toContainEqual(entry);
    expect(config.mac.extraResources).toEqual([
      { from: "packaging/license-texts/git-GPL-2.0.txt", to: "licenses/git-LICENSE.txt" },
      { from: "node_modules/electron/dist/LICENSE", to: "licenses/electron-LICENSE.txt" },
      {
        from: "node_modules/electron/dist/LICENSES.chromium.html",
        to: "licenses/chromium-LICENSES.html",
      },
    ]);
    for (const { from } of [...shared.slice(1), ...(config.mac.extraResources ?? []).slice(0, 1)]) {
      expect(existsSync(join(root, from)), from).toBe(true);
    }
    expect(readFileSync(join(root, "packaging/license-texts/git-GPL-2.0.txt"), "utf8")).toContain(
      "GNU GENERAL PUBLIC LICENSE",
    );
  });
});
