import { createRequire } from "node:module";
import { posix } from "node:path";
import { EDITORS_FOLDER, type TryScript } from "@shared/editors/editor";
import { globalOf } from "@shared/editors/jsonText";
import { FRAME_TEMPLATE_MAX_BYTES } from "@shared/plugins/frameDocument";
import type TypeScript from "typescript";
import { errorText } from "../personal/errorText";

/**
 * The code behind "Try it" (docs/game-editors.md, "Trying a change"): a small
 * file beside the editor and the game's own rule files it imports, put
 * together as one script. HeyGM never runs it here: the window runs it in a
 * sandboxed frame that reaches no file, no network and nothing of the app.
 */

const ENDINGS = ["", ".js", ".mjs", ".ts", ".tsx", ".jsx", "/index.js", "/index.ts"];

/** One script, or what keeps it from being made, for the helper that mends it. */
export type TryCode = TryScript | { problem: string };

/**
 * What the frame runs around the files. Each run gets the numbers as they
 * stand and loads every file afresh, so nothing is left over from the run
 * before; a file that imports the game's data gets those same numbers. With a
 * seed the luck is the same each time, so two sets of numbers are compared by
 * what changed and not by chance.
 */
const RUNNER = `
const luck = Math.random;
const seeded = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const run = (ask, numbers) => {
  const data = structuredClone(numbers);
  for (const name in GLOBALS) globalThis[GLOBALS[name]] = data[name];
  const loaded = {};
  const load = (path) => {
    if (loaded[path]) return loaded[path].exports;
    const made = (loaded[path] = { exports: {} });
    if (path in DATA) made.exports = data[DATA[path]];
    else FILES[path][1](made, made.exports, (name) => load(FILES[path][0][name]));
    return made.exports;
  };
  Math.random = ask.many ? seeded(1) : luck;
  try {
    const call = load(ENTRY)[ask.many ? "many" : "once"];
    if (typeof call !== "function") throw new Error("it exports no function " + (ask.many ? "many" : "once"));
    return call(data, ask.pick);
  } finally {
    Math.random = luck;
  }
};
addEventListener("message", ({ data: ask }) => {
  if (!ask || ask.heygmTry === undefined) return;
  const results = ask.numbers.map((numbers) => {
    try {
      return { value: structuredClone(run(ask, numbers)) };
    } catch (error) {
      return { problem: String((error && error.message) || error).slice(0, 300) };
    }
  });
  parent.postMessage({ heygmTry: ask.heygmTry, results }, "*");
});
parent.postMessage({ heygmTry: "ready" }, "*");
`;

// Loaded with the first test, not with the app: it is one of the largest files.
let ts: typeof TypeScript;

/**
 * Puts a test together. `read` answers with a file inside the game, or null;
 * `data` is the editor's own list of data files, by name.
 */
export async function tryCode(
  run: string,
  data: Record<string, string>,
  read: (path: string) => Promise<string | null>,
): Promise<TryCode> {
  ts ??= createRequire(import.meta.url)("typescript") as typeof TypeScript;
  const entry = `${EDITORS_FOLDER}/${run}`;
  const names = Object.fromEntries(Object.entries(data).map(([name, path]) => [path, name]));
  // A data script's numbers are where the game's code looks for them, imported or not.
  const globals: Record<string, string> = {};
  for (const [name, path] of Object.entries(data)) {
    const text = /\.data\.js$/i.test(path) ? await read(path) : null;
    const global = text === null ? undefined : globalOf(path, text);
    if (global) globals[name] = global;
  }
  const files: string[] = [];
  const seen = new Set([entry]);
  let size = 0;
  /** More than a frame takes. */
  const tooMuch = {
    // i18n-exempt: what is wrong with a test, for the crewmate that mends it
    problem: `${run} reaches too much of the game; import only the file with the rule`,
  };
  try {
    for (const path of seen) {
      const text = await read(path);
      // i18n-exempt: what is wrong with a test, for the crewmate that mends it
      if (text === null) return { problem: `${path} is not there` };
      size += Buffer.byteLength(text);
      if (size > FRAME_TEMPLATE_MAX_BYTES) return tooMuch;
      const code = path.endsWith(".json") ? `module.exports = ${text.trim()};` : plain(path, text);
      const links: Record<string, string> = {};
      for (const { fileName: name } of ts.preProcessFile(code, true, true).importedFiles) {
        const to = await resolved(path, name, names, read);
        if (!to)
          return {
            // i18n-exempt: what is wrong with a test, for the crewmate that mends it
            problem: `${path} imports ${name}: a test reaches only the game's own files, so keep the rule in a file without it`,
          };
        links[name] = to;
        if (!Object.hasOwn(names, to)) seen.add(to);
      }
      files.push(
        `${JSON.stringify(path)}: [${JSON.stringify(links)}, (module, exports, require) => {\n${code}\n}]`,
      );
    }
  } catch (error) {
    return { problem: errorText(error) };
  }
  // i18n-exempt: code, not words
  const code = `(() => {\nconst ENTRY = ${JSON.stringify(entry)};\nconst DATA = ${JSON.stringify(names)};\nconst GLOBALS = ${JSON.stringify(globals)};\nconst FILES = {\n${files.join(",\n")}\n};\n${RUNNER}})();`;
  // The page reads every line end as one kind, so its check of the code must too; and it would end
  // at these, wherever they are in the code.
  const safe = code.replace(/\r\n?/g, "\n").replace(/<(\/script|!--)/gi, "\\x3c$1");
  // The page adds its own script tags around it.
  if (`<script>${safe}</script>`.length > FRAME_TEMPLATE_MAX_BYTES) return tooMuch;
  return { code: safe, copy: files.length === 1 };
}

/** One file as a script the frame can load: no types, no import or export left. */
function plain(path: string, text: string): string {
  const { outputText, diagnostics } = ts.transpileModule(text, {
    fileName: path,
    reportDiagnostics: true,
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      jsx: ts.JsxEmit.ReactJSX,
      allowJs: true,
      esModuleInterop: true,
    },
  });
  const wrong = diagnostics?.[0];
  if (!wrong) return outputText;
  const line = wrong.file?.getLineAndCharacterOfPosition(wrong.start ?? 0).line ?? 0;
  throw new Error(
    `${path}:${line + 1}: ${ts.flattenDiagnosticMessageText(wrong.messageText, " ")}`,
  );
}

/** The game's file an import means, or null for a package, or a file outside the game. */
async function resolved(
  from: string,
  name: string,
  data: Record<string, string>,
  read: (path: string) => Promise<string | null>,
): Promise<string | null> {
  if (!/^\.\.?\//.test(name)) return null;
  const at = posix.join(posix.dirname(from), name.replace(/[?#].*$/, ""));
  if (at.startsWith("..")) return null;
  if (Object.hasOwn(data, at)) return at;
  // TypeScript names the file as it will be built.
  const tried = [...ENDINGS.map((ending) => at + ending), at.replace(/\.(m?)js$/, ".$1ts")];
  for (const path of tried)
    if (/\.(m?[jt]s|[jt]sx|json)$/.test(path) && (await read(path)) !== null) return path;
  return null;
}
