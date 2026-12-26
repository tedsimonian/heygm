import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it, vi } from "vitest";
import { scratchDir } from "./helpers/scratchDirs";

// Each case starts one plain Node process, which takes well under a second.
vi.setConfig({ testTimeout: 10_000 });

/**
 * The game languages skill's checker, run as a helper runs it in a person's
 * game: a plain Node command with nothing installed.
 */
const CHECKER = fileURLToPath(
  new URL(
    "../resources/runbooks/game-craft/skills/game-languages/scripts/check-languages.mjs",
    import.meta.url,
  ),
);

const ENGLISH = {
  menu: { start: "Start game" },
  found: "{player} found {item}!",
  coins: { one: "{count} coin", other: "{count} coins" },
  warn: "[b]Danger![/b] Run.",
};
const RUSSIAN = {
  menu: { start: "Начать игру" },
  found: "{player} находит: {item}!",
  coins: { one: "{count} монета", few: "{count} монеты", many: "{count} монет", other: "" },
  warn: "[b]Опасно![/b] Беги.",
};

function game(files: Record<string, unknown>): string {
  const dir = scratchDir("game-languages-");
  for (const [name, body] of Object.entries(files))
    writeFileSync(join(dir, name), typeof body === "string" ? body : JSON.stringify(body));
  return dir;
}

function check(...args: string[]) {
  const { status, stdout, stderr } = spawnSync(process.execPath, [CHECKER, ...args], {
    encoding: "utf8",
  });
  return { status, stdout, stderr };
}

describe("the game languages checker", () => {
  it("passes a whole translation and asks for only the plural forms its language counts with", () => {
    const japanese = {
      menu: { start: "ゲームを始める" },
      found: "{player}は{item}を見つけた！",
      coins: { other: "コイン{count}枚" },
      warn: "[b]危険！[/b] 逃げろ。",
    };
    const result = check(game({ "en.json": ENGLISH, "ja.json": japanese, "ru.json": RUSSIAN }));
    expect(result.stdout).toContain("ja: 4 of 4 messages (100%), 0 broken");
    expect(result.stdout).toContain("ru: 6 of 6 messages (100%), 0 broken");
    expect(result.status).toBe(0);
  });

  it("names each missing message, lost blank, lost style tag and missing plural form", () => {
    const { few: _few, ...coins } = RUSSIAN.coins;
    const broken = {
      menu: { start: "" },
      found: "{player} находит!",
      coins,
      warn: "[b]Опасно! Беги.",
    };
    const result = check(game({ "en.json": ENGLISH, "ru.json": broken }));
    expect(result.stdout).toContain("menu.start: missing");
    expect(result.stdout).toContain("found: lost the blank {item}");
    expect(result.stdout).toContain("coins.few: missing");
    expect(result.stdout).toContain("warn: lost the style tag [/b]");
    expect(result.stdout).toContain("4 broken");
    expect(result.status).toBe(1);
  });

  it("reads a Godot table with plural rows, and commas and quotes inside a cell", () => {
    const table = [
      "en,?plural,fr",
      '?pluralrule,,"nplurals=2; plural=(n >= 2);"',
      "There is %d apple,There are %d apples,Il y a %d pomme",
      ",,Il y a %d pommes",
      '"Run, ""hero""",,"Cours, ""héros"""',
      "Quit,,",
    ].join("\n");
    const result = check(game({ "words.csv": table }));
    expect(result.stdout).toContain("fr: 2 of 3 messages (66%), 1 broken");
    expect(result.stdout).toContain("Quit: missing");
  });

  it("reads PO files, each beside its own original", () => {
    const po = 'msgid ""\nmsgstr ""\n\nmsgid "Hello %s"\nmsgstr "Bonjour"\n';
    const result = check(game({ "fr.po": po }));
    expect(result.stdout).toContain("Hello %s: lost the blank %s");
    expect(result.status).toBe(1);
  });

  it("writes a made-up language that keeps blanks and style tags", () => {
    const dir = game({ "en.json": ENGLISH });
    expect(check("--pseudo", join(dir, "out"), join(dir, "en.json")).status).toBe(0);
    const made = JSON.parse(readFileSync(join(dir, "out/en-XA.json"), "utf8"));
    expect(made.found).toMatch(/^\[\{player\} ƒöûñð \{item\}! ~+\]$/);
    expect(made.warn).toContain("[b]Ðåñĝéŕ![/b]");
  });

  it("prints the letters a picture font needs", () => {
    const dir = game({ "en.json": ENGLISH, "ja.json": { found: "{player}は剣" } });
    expect(check("--chars", "ja", dir).stdout.trim()).toBe("0123456789は剣");
  });

  it("says plainly when it cannot read what it was given", () => {
    const none = check(game({ "en.json": "{ broken" }));
    expect(none.status).toBe(2);
    expect(none.stderr).toContain("en.json");
    expect(check(game({ "ja.json": { a: "あ" } })).stderr).toContain("No en messages");
  });
});
