import { existsSync, mkdirSync, readdirSync, readFileSync, realpathSync, writeFileSync } from "node:fs";
import { dirname, join, relative, sep } from "node:path";
import type { Plugin } from "vite";
import { lookupPackage, packageOf } from "./bundled-packages.ts";

/**
 * The license texts of every npm package the app ships, written by the build
 * to one file that rides beside the app's own licenses (electron-builder.yml,
 * `extraResources`; docs/releases.md, "License texts").
 *
 * A package reaches a download in two ways: as its own folder in app.asar,
 * which `files` strips of Markdown, license or not, or bundled into the app's
 * chunks, which keep no license at all. So the list is the production
 * dependencies together with what the build really bundled, and a package
 * whose text cannot be found fails the build.
 */
export const PACKAGE_LICENSES_FILE = "packaging/generated/npm-packages-LICENSES.txt";

/**
 * Packages published without their license text: each text is a file in
 * packaging/license-texts, taken from the package's own source at the version
 * named beside it. `license` is what the package declares, so a release that
 * changes its license fails until its text is looked at again.
 */
export const KEPT_TEXTS: readonly {
  packages: RegExp;
  license: string;
  files: readonly string[];
  source: string;
}[] = [
  {
    packages: /^@aws-sdk\//,
    license: "Apache-2.0",
    files: ["aws-sdk.txt"],
    source: "https://github.com/aws/aws-sdk-js-v3/blob/v3.1127.0/LICENSE",
  },
  {
    packages: /^@earendil-works\/pi-/,
    license: "MIT",
    files: ["earendil-pi.txt"],
    source: "https://github.com/earendil-works/pi/blob/v1.10.0/LICENSE",
  },
  {
    packages: /^@koromix\/koffi-/,
    license: "MIT",
    files: ["koffi.txt"],
    source: "LICENSE.txt of the npm package koffi 3.2.1, which these builds belong to",
  },
  {
    // The library's own notices name the code compiled into its native and WASM builds.
    packages: /^onnxruntime-(common|node|web)$/,
    license: "MIT",
    files: ["onnxruntime.txt", "onnxruntime-third-party.txt"],
    source: "https://github.com/microsoft/onnxruntime/tree/v1.24.3 (LICENSE, ThirdPartyNotices.txt)",
  },
  {
    packages: /^proxy-agent-negotiate$/,
    license: "MIT",
    files: ["proxy-agents.txt"],
    source: "https://github.com/TooTallNate/proxy-agents/blob/main/packages/negotiate/LICENSE",
  },
  {
    packages: /^qrcode-generator$/,
    license: "MIT",
    files: ["qrcode-generator.txt"],
    source: "https://github.com/kazuhikoarase/qrcode-generator/blob/js2.0.4/LICENSE",
  },
  {
    packages: /^standardwebhooks$/,
    license: "MIT",
    files: ["standardwebhooks.txt"],
    source: "https://github.com/standard-webhooks/standard-webhooks/blob/v1.0.0/libraries/LICENSE",
  },
  {
    // Neither the package nor its source holds a text: the standard MIT
    // words, with the author its package.json names.
    packages: /^lazy-val$/,
    license: "MIT",
    files: ["lazy-val.txt"],
    source: "https://github.com/develar/lazy-val (package.json: MIT, Vladimir Krivosheev)",
  },
];

const TEXT_FILE = /^(licen[sc]e|copying|notice|third[-_ ]?party)[^/]*$/i;
const LICENSE_FILE = /^(licen[sc]e|copying)/i;
const CODE_FILE = /\.([cm]?[jt]sx?|json|map|html)$/i;

type PackageText = { name: string; version: string; license: string; texts: string[] };

/** A package's license and notice files, in vendored folders too, never in its own dependencies. */
function textFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true })
    .sort((a, b) => (a.name < b.name ? -1 : 1))
    .flatMap((entry) => {
      const path = join(dir, entry.name);
      if (entry.isDirectory()) return entry.name === "node_modules" ? [] : textFiles(path);
      return entry.isFile() && TEXT_FILE.test(entry.name) && !CODE_FILE.test(entry.name) ? [path] : [];
    });
}

/** The license section of a README that carries the whole text. */
function readmeLicense(dir: string): string | null {
  const readme = readdirSync(dir).find((name) => /^readme(\.|$)/i.test(name));
  if (!readme) return null;
  const text = readFileSync(join(dir, readme), "utf8");
  const heading = /^(#+ *licen[sc]e.*|licen[sc]e *\r?\n-+ *)$/im.exec(text);
  const section = heading ? text.slice(heading.index) : "";
  return /permission is hereby granted/i.test(section) ? section : null;
}

const tidy = (text: string): string => text.replace(/\r\n?/g, "\n").replace(/^\n+|\s+$/g, "");

/** One installed package's texts, or an error that says what would pass. */
export function packageText(root: string, dir: string): PackageText {
  const json = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
    name: string;
    version: string;
    license?: unknown;
  };
  const license = typeof json.license === "string" ? json.license : "see the text below";
  const files = textFiles(dir);
  const texts = files.map((file) => tidy(readFileSync(file, "utf8")));
  if (!files.some((file) => dirname(file) === dir && LICENSE_FILE.test(relative(dir, file)))) {
    const kept = KEPT_TEXTS.find((entry) => entry.packages.test(json.name));
    const readme = readmeLicense(dir);
    if (kept && kept.license === json.license) {
      for (const file of kept.files) {
        texts.push(tidy(readFileSync(join(root, "packaging/license-texts", file), "utf8")));
      }
    } else if (readme) {
      texts.push(tidy(readme));
    } else {
      throw new Error(
        `${json.name} ${json.version} (${license}) ships in the app without its license text: put the text from its own source in packaging/license-texts and name it in KEPT_TEXTS (scripts/package-licenses.ts)`,
      );
    }
  }
  return { name: json.name, version: json.version, license, texts: [...new Set(texts)] };
}

/** The real folders of every installed production dependency, each system's own builds included. */
export function productionPackages(root: string): string[] {
  const found = new Set<string>();
  const visit = (dir: string): void => {
    const json = JSON.parse(readFileSync(join(dir, "package.json"), "utf8")) as {
      dependencies?: Record<string, string>;
      optionalDependencies?: Record<string, string>;
      peerDependencies?: Record<string, string>;
    };
    for (const name of Object.keys({
      ...json.dependencies,
      ...json.optionalDependencies,
      ...json.peerDependencies,
    })) {
      // Another system's optional build is not installed, and does not ship.
      const next = lookupPackage(dir, name);
      if (!next || found.has(next) || SKIPPED.test(name)) continue;
      found.add(next);
      visit(next);
    }
  };
  visit(root);
  return [...found];
}

/** What electron-builder.yml's `files` keeps out of every package. */
const SKIPPED = /^(@anthropic-ai\/claude-agent-sdk-.+|esbuild|@esbuild\/.+)$/;

/** The whole file: each package by name, and each different text once, under the packages it covers. */
export function licensesText(root: string, dirs: Iterable<string>): string {
  const packages = new Map<string, PackageText>();
  for (const dir of dirs) {
    const found = packageText(root, dir);
    packages.set(`${found.name} ${found.version}`, found);
  }
  const sorted = [...packages.entries()].sort(([a], [b]) => (a < b ? -1 : 1));
  const covered = new Map<string, string[]>();
  for (const [title, { texts }] of sorted) {
    for (const text of texts) covered.set(text, [...(covered.get(text) ?? []), title]);
  }
  const rule = "-".repeat(79);
  return [
    "HeyGM includes these npm packages. Each belongs to its own authors and keeps its own license.",
    "",
    ...sorted.map(([title, { license }]) => `${title} (${license})`),
    "",
    ...[...covered].flatMap(([text, titles]) => [rule, "", ...titles, "", text, ""]),
  ].join("\n");
}

const bundled = new Set<string>();

/**
 * Notes the packages behind every chunk a build writes, and writes the file
 * when a build of the app ends. The app's builds run one after another in one
 * process, with the frame libraries and workers inside them, so the last one
 * writes the whole list. `write: false` only notes, for a build inside another.
 */
export function packageLicensesPlugin(root: string, { write = true } = {}): Plugin {
  return {
    name: "gm-package-licenses",
    apply: "build",
    generateBundle(_options, output) {
      for (const chunk of Object.values(output)) {
        if (chunk.type !== "chunk") continue;
        for (const id of chunk.moduleIds) {
          const found = packageOf((id.split("?")[0] ?? id).replace(/^\0/, ""));
          if (found && existsSync(join(found.root, "package.json"))) {
            bundled.add(realpathSync(found.root.split("/").join(sep)));
          }
        }
      }
    },
    closeBundle() {
      if (!write) return;
      const target = join(root, PACKAGE_LICENSES_FILE);
      mkdirSync(dirname(target), { recursive: true });
      writeFileSync(target, licensesText(root, [...productionPackages(root), ...bundled]));
    },
  };
}
