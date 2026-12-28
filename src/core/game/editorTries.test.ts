import { runInNewContext } from "node:vm";
import { describe, expect, it } from "vitest";
import { tryCode } from "./editorTries";

/** Intent: docs/game-editors.md, "Trying a change". */

const DATA = { loot: "data/loot.json" };
const RULE = `import loot from "../data/loot.json";
export function roll(table: { id: string; weight: number }[]): string {
  let at = Math.random() * table.reduce((sum, one) => sum + one.weight, 0);
  return table.find((one) => (at -= one.weight) < 0)?.id ?? "none";
}
export const first = () => loot[0].weight;`;
const TEST = `import { first, roll } from "../../src/loot.js";
let runs = 0;
export const once = ({ loot }, pick) => ({ says: roll(loot) + "!", more: pick ?? String(++runs) });
export const many = ({ loot }) => {
  let hits = 0;
  for (let n = 0; n < 1000; n++) if (roll(loot) === "fang") hits++;
  return hits / 10 + first() / 1000;
};`;
const make = (
  files: Record<string, string>,
  run = "drops.js",
  data: Record<string, string> = DATA,
) => tryCode(run, data, async (path) => files[path] ?? null);
const GAME = { ".heygm/editors/drops.js": TEST, "src/loot.ts": RULE, "data/loot.json": "[]" };

/** The script as its frame runs it: what it posts, and a way to ask it. */
function framed(code: string) {
  const said: Record<string, unknown>[] = [];
  let hear: (event: { data: unknown }) => void = () => {};
  runInNewContext(code, {
    structuredClone,
    addEventListener: (_: string, listener: typeof hear) => {
      hear = listener;
    },
    parent: { postMessage: (message: Record<string, unknown>) => said.push(message) },
  });
  return (many: boolean, numbers: unknown[], pick?: string) => {
    hear({ data: { heygmTry: 1, many, numbers, pick } });
    return said.at(-1)?.results as { value?: unknown; problem?: string }[];
  };
}
const table = (fang: number) => ({
  loot: [
    { id: "fang", weight: fang },
    { id: "bow", weight: 50 },
  ],
});
async function runner(files: Record<string, string> = GAME) {
  const made = await make(files);
  if (!("code" in made)) throw new Error(made.problem);
  return { ask: framed(made.code), ...made };
}

describe("a test of an editor", () => {
  it("runs the game's own rule with the numbers it is given, in the import as in the call", async () => {
    const { ask, copy } = await runner();
    expect(copy).toBe(false);
    const [low, high] = ask(true, [table(0), table(1e9)]);
    expect(low?.value).toBe(0);
    expect(high?.value).toBe(100 + 1e6);
  });

  it("has the same luck each time it compares, and starts each run afresh", async () => {
    const { ask } = await runner();
    const [a, b] = ask(true, [table(50), table(50)]);
    expect(a?.value).toBe(b?.value);
    expect(ask(false, [table(1e9)])[0]?.value).toEqual({ says: "fang!", more: "1" });
    expect(ask(false, [table(1e9)], "bow")[0]?.value).toEqual({ says: "fang!", more: "bow" });
    expect(ask(false, [table(1e9)])[0]?.value).toEqual({ says: "fang!", more: "1" });
  });

  it("puts the numbers where a game opened from the disk looks for them", async () => {
    const made = await make(
      {
        ".heygm/editors/drops.js":
          'import "../../loot.js";\nexport const many = () => globalThis.total();\nexport const once = many;',
        "loot.js":
          "const total = () => LOOT.reduce((sum, one) => sum + one.weight, 0);\nglobalThis.total = total;",
        "data/loot.data.js": "globalThis.LOOT = [];\n",
      },
      "drops.js",
      { loot: "data/loot.data.js" },
    );
    if (!("code" in made)) throw new Error(made.problem);
    expect(framed(made.code)(true, [table(1), table(7)])).toEqual([{ value: 51 }, { value: 57 }]);
  });

  it("answers for each set of numbers by itself, and says what went wrong", async () => {
    const { ask } = await runner();
    const [gone, fine] = ask(true, [{ loot: null }, table(0)]);
    expect(gone?.problem).toMatch(/null/);
    expect(fine?.value).toBe(0);
    const { ask: none } = await runner({
      ...GAME,
      ".heygm/editors/drops.js": "export const a = 1",
    });
    expect(none(false, [{}])[0]?.problem).toBe("it exports no function once");
  });

  it("knows a copied rule, and keeps words that would end the page it stands in", async () => {
    const { ask, copy, code } = await runner({
      ".heygm/editors/drops.js": `export const once = () => "</script><!-- hi";\r\n`,
    });
    expect(copy).toBe(true);
    expect(code).not.toMatch(/<\/script|<!--|\r/i);
    expect(ask(false, [{}])[0]?.value).toBe("</script><!-- hi");
  });

  it.each([
    ["a package", `import _ from "lodash"; _;`, /imports lodash/],
    [
      "a file outside the game",
      `import { a } from "../../../x.js"; a;`,
      /imports \.\.\/\.\.\/\.\.\/x/,
    ],
    ["a file that is not there", `import { a } from "../../x.js"; a;`, /imports/],
    ["broken code", `export const once = (`, /drops\.js:1/],
    ["too much code", `// ${"x".repeat(530_000)}`, /too much/],
  ])("refuses %s in words the helper can act on", async (_, text, words) => {
    const made = await make({ ".heygm/editors/drops.js": text });
    expect("problem" in made && made.problem).toMatch(words);
  });

  it("says when its file is missing", async () => {
    expect(await make({})).toEqual({ problem: ".heygm/editors/drops.js is not there" });
  });
});
