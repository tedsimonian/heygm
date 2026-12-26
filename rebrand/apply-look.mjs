#!/usr/bin/env node
/**
 * Dresses the whole app in the look one JSON file describes: colors, fonts,
 * text sizes, corners and buttons.
 *
 *   node rebrand/apply-look.mjs rebrand/looks/overworld.json
 *   node rebrand/apply-look.mjs --read > rebrand/looks/<name>.json
 *
 * The first form writes the look into every place that keeps a copy, then runs
 * the generators, so the computer, cards, iPhone and Android agree. `--read`
 * prints the look the app wears now. `rebrand/looks/README.md` explains the file.
 */
import { execFile } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { promisify } from "node:util";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
/** The design skill's copy and the app's, which hold the same values in their own layout. */
const HOMES = [".claude/skills/heygm-design", "src/renderer/src/design"];
const TABLE = "src/shared/designTokens.ts";
const FONTS = "src/shared/fonts.ts";
const LIGHT = '[data-theme="light"]';

const read = (path) => readFileSync(join(root, path), "utf8");
const write = (path, text) => writeFileSync(join(root, path), text);
const quoted = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const bare = (value) => value.replace(/\s+/g, "");
const declared = (name) => new RegExp(`(?<![\\w-])${quoted(name)}(\\s*:\\s*)([^;]+);`);

/** colors.css as its dark part and everything from the first light scope on. */
function scopes(css) {
  const at = css.search(/\n\[data-theme="light"\]\s*\{/);
  if (at < 0) throw new Error(`No ${LIGHT} block`);
  return [css.slice(0, at), css.slice(at)];
}

function set(css, name, value, where) {
  if (!declared(name).test(css)) throw new Error(`${where} declares no ${name}`);
  // A value that only spaces its commas another way is the same value, left as the copy lays it out.
  return css.replace(declared(name), (all, gap, now) => (bare(now) === bare(value) ? all : `${name}${gap}${value};`));
}

const SCALES = { sizes: ["typography.css", "--text-"], corners: ["effects.css", "--radius-"] };
/** Values with no scale of their own. A `[dark, light]` pair sets each side, one value sets the dark side, which light then keeps. */
const LOOSE = {
  "--focus-ring": "colors.css",
  "--weight-display": "typography.css",
  "--weight-title": "typography.css",
  "--weight-button": "typography.css",
  "--button-font": "typography.css",
  "--tracking-display": "typography.css",
  "--button-radius": "effects.css",
  "--button-second-bg": "effects.css",
  "--button-second-line": "effects.css",
  "--button-line": "effects.css",
  "--button-shadow": "effects.css",
  "--button-press": "effects.css",
  "--shadow-1": "effects.css",
  "--shadow-2": "effects.css",
  "--shadow-card": "effects.css",
  "--acrylic-border": "effects.css",
  "--acrylic-line": "effects.css",
  "--acrylic-shadow": "effects.css",
};

function readLook() {
  const table = read(TABLE);
  const tokens = `${HOMES[1]}/tokens`;
  const colors = {};
  for (const [, name, dark, light] of table.matchAll(/name: "(--[\w-]+)", dark: "([^"]+)", light: "([^"]+)"/g))
    colors[name] = [dark, light];
  const scale = (prefix) =>
    Object.fromEntries(
      [...table.matchAll(/name: "(--[\w-]+)", px: ([\d.]+)/g)]
        .filter(([, name]) => name.startsWith(prefix))
        .map(([, name, px]) => [name, Number(px)]),
    );
  const face = (name) => declared(name).exec(read(`${tokens}/typography.css`))[2].replaceAll('"', "");
  const text = face("--font-ui-face");
  const title = face("--font-title-face");
  return {
    name: "",
    colors,
    fonts: { title: title.startsWith("var(") ? text : title, text },
    sizes: scale(SCALES.sizes[1]),
    corners: scale(SCALES.corners[1]),
    more: Object.fromEntries(
      Object.entries(LOOSE).map(([name, file]) => {
        const css = read(`${tokens}/${file}`);
        const [dark, light] = (file === "typography.css" ? [css, ""] : scopes(css)).map((part) =>
          declared(name).exec(part)?.[2].replace(/\s+/g, " "),
        );
        return [name, dark === undefined || light === undefined ? (dark ?? light) : [dark, light]];
      }),
    ),
  };
}

/** Fetches a family Google Fonts serves under the Open Font License and declares its faces. */
async function addFamily(family, weights, subsets) {
  const has = new RegExp(`font-family:\\s*["']${quoted(family)}["']`);
  const missing = HOMES.filter((home) => !has.test(read(`${home}/tokens/fonts.css`)));
  if (missing.length === 0) return;
  if (!weights) throw new Error(`"${family}" is not in the app: give its weights, such as "400..900"`);
  const from = `https://fonts.googleapis.com/css2?family=${encodeURIComponent(family)}:wght@${weights}&display=swap`;
  // Google answers woff2 in subsets only to a browser it knows reads them.
  const fetched = await fetch(from, { headers: { "user-agent": "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36" } });
  if (!fetched.ok) throw new Error(`${from} answered ${fetched.status}`);
  const css = await fetched.text();
  const faces = [];
  for (const [, subset, body] of css.matchAll(/\/\* ([\w-]+) \*\/\s*(@font-face \{[^}]+\})/g)) {
    if (subsets && !subsets.includes(subset)) continue;
    const file = `${family.toLowerCase().replaceAll(" ", "")}-${subset}.woff2`;
    const url = /url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/.exec(body)?.[1];
    if (!url) throw new Error(`${family} ${subset}: no font file`);
    const font = await fetch(url);
    if (!font.ok) throw new Error(`${url} answered ${font.status}`);
    const bytes = Buffer.from(await font.arrayBuffer());
    for (const home of missing) writeFileSync(join(root, home, "assets/fonts", file), bytes);
    faces.push(
      body
        .replace(url, `../assets/fonts/${file}`)
        .replaceAll("'", '"')
        .replace(/\s*font-stretch: [^;]+;/, ""),
    );
  }
  if (faces.length === 0) throw new Error(`${family}: Google Fonts named no faces`);
  for (const home of missing) {
    const path = `${home}/tokens/fonts.css`;
    write(path, `${read(path).trimEnd()}\n${faces.join("\n")}\n`);
  }
  console.log(`Added ${family} (${faces.length} files). Credit it in NOTICE before release.`);
}

/** Declares a color ahead of `--ok`, as the app's own copy orders them. */
function add(css, name, value) {
  return css.replace(/(\n\s*)(--ok\s*:)/, (_all, line, ok) => `${line}${name}: ${value};${line}${ok}`);
}

async function applyLook(look) {
  const worn = readLook();
  for (const [slot, family] of Object.entries(look.fonts)) await addFamily(family, look.fontWeights?.[slot], look.fontSubsets?.[slot]);
  for (const home of HOMES) {
    const at = (file) => `${home}/tokens/${file}`;
    let [dark, light] = scopes(read(at("colors.css")));
    for (const [name, [d, l]] of Object.entries(look.colors)) {
      // A copy may leave a color out: of its light part, where the dark one then
      // stands, or altogether, as the skill's does with words on the accent.
      if (declared(name).test(dark)) dark = set(dark, name, d, at("colors.css"));
      else if (d !== worn.colors[name][0]) dark = add(dark, name, d);
      if (declared(name).test(light)) light = set(light, name, l, at("colors.css"));
      else if (l !== worn.colors[name][1]) light = add(light, name, l);
    }
    const files = {
      "colors.css": dark + light,
      "typography.css": read(at("typography.css")),
      "effects.css": read(at("effects.css")),
    };
    for (const [part, [file]] of Object.entries(SCALES))
      for (const [name, px] of Object.entries(look[part])) files[file] = set(files[file], name, `${px}px`, at(file));
    for (const [name, value] of Object.entries(look.more)) {
      const file = LOOSE[name];
      if (Array.isArray(value)) {
        const [first, second] = scopes(files[file]);
        files[file] = set(first, name, value[0], at(file)) + (declared(name).test(second) ? set(second, name, value[1], at(file)) : second.replace("{", `{\n  ${name}: ${value[1]};`));
      } else files[file] = set(files[file], name, value, at(file));
    }
    write(at("colors.css"), files["colors.css"]);
    let type = set(files["typography.css"], "--font-ui-face", `"${look.fonts.text}"`, at("typography.css"));
    const title = look.fonts.title === look.fonts.text ? "var(--font-ui-face)" : `"${look.fonts.title}"`;
    type = set(type, "--font-title-face", title, at("typography.css"));
    write(at("typography.css"), type);
    write(at("effects.css"), files["effects.css"]);
  }
  let table = read(TABLE);
  for (const [name, [dark, light]] of Object.entries(look.colors))
    table = table.replace(
      new RegExp(`\\{ name: "${quoted(name)}", dark: "[^"]*", light: "[^"]*" \\}`),
      `{ name: "${name}", dark: "${dark}", light: "${light}" }`,
    );
  for (const [name, px] of Object.entries({ ...look.sizes, ...look.corners }))
    table = table.replace(new RegExp(`(name: "${quoted(name)}", px: )[\\d.]+`), (_all, head) => `${head}${px}`);
  write(TABLE, table);
  const own = /(OWN_FONTS[^{]*\{\s*app: )"[^"]+"(,\s*reading: )"[^"]+"/;
  if (!own.test(read(FONTS))) throw new Error(`${FONTS} lists no OWN_FONTS`);
  const text = look.fonts.text;
  write(FONTS, read(FONTS).replace(own, (_all, app, reading) => `${app}"${text}"${reading}"${text}"`));
}

/** The files built from the tokens: the phones' palettes, card pages and settings, and a runbook's page. */
const GENERATORS = ["phone-theme", "phone-cards", "phone-scene", "phone-settings", "phone-conversation", "runbook-parts"];

const [first] = process.argv.slice(2);
if (first === "--read") console.log(JSON.stringify(readLook(), null, 2));
else if (first && existsSync(first)) {
  await applyLook(JSON.parse(readFileSync(first, "utf8")));
  // Each writes files of its own, so they run side by side.
  await Promise.all(
    GENERATORS.map((name) => promisify(execFile)(process.execPath, [join(root, `scripts/generate-${name}.ts`)], { cwd: root })),
  );
  console.log("Applied. Next: node rebrand/check-look.mjs, then pnpm build and look at it.");
} else {
  console.error("Usage: node rebrand/apply-look.mjs <look.json> | --read");
  process.exit(2);
}
