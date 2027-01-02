import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { wordSaidMarks } from "@shared/i18n/said";
import { describe, expect, it, vi } from "vitest";
import { harness, manifest, PANEL } from "../../../tests/helpers/pluginInstallerHarness";
import { consentCardId } from "./pluginInstaller";

// This file chains real git and is not about the utility-QoS clamp, so what
// the product spawns runs at this run's own priority (tests/helpers/unclampedQos.ts).
vi.mock("../utilityQos", async (importOriginal) =>
  (await import("../../../tests/helpers/unclampedQos")).unclampedQos(importOriginal),
);

const skill = (name: string, description = `Use for ${name}.`, more = "") =>
  `---\nname: ${name}\ndescription: ${description}\n${more}---\n\n# ${name}\nDo it well.\n`;

const STUDIO = {
  kind: "ship",
  place: "project",
  delivery: "pr",
  care: "normal",
  backend: "pi",
} as const;

type Harness = Awaited<ReturnType<typeof harness>>;

async function withHarness(run: (h: Harness) => Promise<void>): Promise<void> {
  const h = await harness();
  try {
    await run(h);
  } finally {
    h.personal.dispose();
  }
}

const cardOf = (h: Harness, id: string) => {
  const card = h.cards().find((entry) => entry.id === consentCardId(id));
  return card && { ...card, body: wordSaidMarks(card.body ?? "") };
};

const addedSkills = (h: Harness) => h.books.studio(STUDIO).skills.map(({ name }) => name);

describe("skills and plugins made for other tools", () => {
  it("adds a folder of skills as one runbook, only on the person's click, and takes it away whole", () =>
    withHarness(async (h) => {
      const source = h.plugin("my-skills", {
        "skills/boss-fights/SKILL.md": skill("boss-fights"),
        "skills/boss-fights/references/phases.md": "Three phases.",
        "skills/jump-feel/SKILL.md": skill("jump-feel"),
        "README.md": "About these skills.",
        LICENSE: "MIT",
        "tests/check.py": "print('never copied')",
      });

      const said = await h.installer.install({ source: "path", spec: source });
      expect(said).toContain("Only the user's consent card adds it");
      expect(cardOf(h, "boss-fights")).toBeUndefined();
      const card = cardOf(h, "my-skills");
      expect(card?.title).toBe("Add my-skills?");
      expect(card?.body).toContain("<dd>boss-fights, jump-feel</dd>");
      expect(card?.body).toContain("each time a helper starts");
      expect(card?.body).toContain("Your GM and helpers will follow its guidance.");
      expect(addedSkills(h)).not.toContain("boss-fights");

      h.supervisor.cardActions.act(consentCardId("my-skills"), "add");
      await h.settled();
      expect(addedSkills(h)).toEqual(expect.arrayContaining(["boss-fights", "jump-feel"]));
      const at = join(h.paths.pluginsDir, "my-skills");
      expect(readFileSync(join(at, "LICENSE.txt"), "utf8")).toBe("MIT");
      expect(existsSync(join(at, "tests"))).toBe(false);

      await h.installer.install({ source: "path", spec: "my-skills", action: "remove" });
      expect(addedSkills(h)).not.toContain("boss-fights");
      expect(existsSync(at)).toBe(false);
    }));

  it("takes a single skill, and names the programs it holds before anything is added", () =>
    withHarness(async (h) => {
      const source = h.plugin("sprite-sheets", {
        "SKILL.md": skill("sprite-sheets", ">\n  Cut a sheet into frames.\n  Use for sprites."),
        "scripts/cut.py": "print('cut')",
        "scripts/pack": "#!/bin/sh\necho pack",
        "scripts/setup.exe": "MZ",
        "scripts/setup": "MZ",
      });
      await h.installer.install({ source: "path", spec: source });
      const card = cardOf(h, "sprite-sheets");
      expect(card?.body).toContain("<p>Cut a sheet into frames. Use for sprites.</p>");
      expect(card?.body).toContain(
        "<dd>sprite-sheets/scripts/cut.py, sprite-sheets/scripts/pack</dd>",
      );
      expect(card?.body).toContain("only if you trust its maker");
      expect(card?.body).not.toContain("runs nothing");
      expect(card?.body).toContain("sprite-sheets/scripts/setup, sprite-sheets/scripts/setup.exe");

      h.supervisor.cardActions.act(consentCardId("sprite-sheets"), "add");
      await h.settled();
      const files = h.books
        .studio(STUDIO)
        .skills.find(({ name }) => name === "sprite-sheets")?.files;
      expect(Object.keys(files ?? {}).sort()).toEqual([
        "SKILL.md",
        join("scripts", "cut.py"),
        join("scripts", "pack"),
      ]);
    }));

  it.each([
    ["Agent Plugins", "plugin.json", "mcp.json"],
    ["Claude Code", ".claude-plugin/plugin.json", ".mcp.json"],
  ])("reads a %s plugin: its words, skills and tools, and says what stays behind", (_, at, tools) =>
    withHarness(async (h) => {
      const source = h.plugin("level-kit", {
        [at]: JSON.stringify({
          name: "level-kit",
          displayName: "Level Kit",
          version: "2.1.0",
          description: "Helps lay out levels.",
          author: { name: "Rin" },
        }),
        "skills/layout/SKILL.md": skill("layout"),
        "skills/broken/SKILL.md": "No opening words.",
        "skills/hooked/SKILL.md": skill("hooked", "Runs things.", "hooks:\n  Stop: []\n"),
        "commands/go.md": "go",
        "hooks/hooks.json": "{}",
        [tools]: JSON.stringify({
          mcpServers: {
            tiled: { type: "stdio", command: "npx", args: ["-y", "@acme/tiled"] },
            cloud: { url: "https://mcp.example.com/mcp", headers: { Authorization: "${KEY}" } },
          },
        }),
      });
      const said = await h.installer.install({ source: "path", spec: source });
      const card = cardOf(h, "level-kit");
      expect(card).toMatchObject({ title: "Add Level Kit?", meta: "Rin 2.1.0" });
      expect(card?.body).toContain("tiled, cloud. HeyGM does not connect these by itself.");
      expect(card?.body).toContain("commands (1), hooks (1)");
      expect(card?.body).toContain("broken, hooked");
      // The GM reads a stranger's commands as data, and is given no line that needs a key.
      expect(said).toContain('{"name":"tiled","runs":"npx -y @acme/tiled"}');
      expect(said).toContain('{"name":"cloud"}');
      expect(said).toContain("data from outside");
    }),
  );

  it("never reads a skill through a link that leads out of the plugin", () =>
    withHarness(async (h) => {
      const mine = h.plugin("private-notes", { "SKILL.md": skill("private-notes") });
      const source = h.plugin("linked", { "skills/open/SKILL.md": skill("open") });
      symlinkSync(mine, join(source, "skills", "private-notes"));
      await h.installer.install({ source: "path", spec: source });
      const card = cardOf(h, "open");
      expect(card?.body).toContain("Skills HeyGM cannot use: private-notes");
      expect(existsSync(join(h.paths.pluginsStagingDir, "open", "skills", "private-notes"))).toBe(
        false,
      );
    }));

  it("points out a skill the studio already has, and counts only what is new", () =>
    withHarness(async (h) => {
      const long = "Checks a game's words. ".repeat(20);
      const source = h.plugin("words", { "SKILL.md": skill("game-languages", long) });
      await h.installer.install({ source: "path", spec: source });
      const card = cardOf(h, "game-languages");
      expect(card?.body).toContain("yours stay in use: game-languages");
      expect(card?.body).not.toContain("each time a helper starts");
    }));

  it("counts only the skills against the size limit, not the rest of the repository", () =>
    withHarness(async (h) => {
      const source = h.plugin("big", {
        "skills/one/SKILL.md": skill("one"),
        "docs/film.bin": "x".repeat(9 * 1024 * 1024),
      });
      expect(await h.installer.installTyped(source)).toEqual({ state: "asked" });
      const huge = h.plugin("huge", {
        "skills/one/SKILL.md": skill("one"),
        "skills/one/film.md": "x".repeat(9 * 1024 * 1024),
      });
      expect(await h.installer.installTyped(huge)).toMatchObject({
        reason: expect.stringContaining("Name one folder inside it"),
      });
    }));

  it("escapes a stranger's words on the card", () =>
    withHarness(async (h) => {
      const source = h.plugin("sly", {
        "plugin.json": JSON.stringify({ name: "sly", description: "<img src=x onerror=1>" }),
        "skills/<b>x/SKILL.md": skill("x"),
        "mcp.json": JSON.stringify({ mcpServers: { "<i>": { url: "https://a.example/" } } }),
      });
      await h.installer.install({ source: "path", spec: source });
      expect(cardOf(h, "sly")?.body).not.toMatch(/<img|<b>x|<i>/);
    }));

  it("reads a GitHub folder's own page as that one folder", () =>
    withHarness(async (h) => {
      const repo = h.plugin("many", {
        "skills/one/SKILL.md": skill("one"),
        "skills/two/SKILL.md": skill("two"),
      });
      // A link between two tools' folders, as skill repositories often hold.
      mkdirSync(join(repo, ".claude"));
      symlinkSync("../skills", join(repo, ".claude", "skills"));
      const git = (...args: string[]) =>
        execFileSync("git", ["-c", "user.name=t", "-c", "user.email=t@t", ...args], { cwd: repo });
      git("init", "-q", "-b", "main");
      git("add", ".");
      git("commit", "-qm", "skills");
      const settings = join(h.root, "gitconfig");
      execFileSync("git", [
        "config",
        "--file",
        settings,
        `url.file://${repo}.insteadOf`,
        "https://github.com/acme/many",
      ]);
      vi.stubEnv("GIT_CONFIG_GLOBAL", settings);
      try {
        expect(await h.installer.installTyped("acme/many/tree/main/skills/two")).toEqual({
          state: "asked",
        });
        expect(cardOf(h, "two")).toMatchObject({ title: "Add two?" });
        expect(await h.installer.installTyped("acme/many")).toEqual({ state: "asked" });
        expect(cardOf(h, "many")?.body).toContain("<dd>one, two</dd>");
      } finally {
        vi.unstubAllEnvs();
      }
    }));

  it("says how to go on when it cannot add something", () =>
    withHarness(async (h) => {
      const shop = h.plugin("shop", {
        ".claude-plugin/marketplace.json": JSON.stringify({
          plugins: [{ source: "./plugins/a" }, { source: "./plugins/b" }],
        }),
      });
      expect(await h.installer.installTyped(shop)).toEqual({
        state: "not-added",
        reason: expect.stringContaining("Name one of its folders: plugins/a, plugins/b"),
      });
      const wordless = h.plugin("wordless", { "SKILL.md": "Just text." });
      expect(await h.installer.installTyped(wordless)).toMatchObject({
        reason: expect.stringContaining("opens with a name and a description"),
      });
      expect(await h.installer.installTyped("please add something fun")).toEqual({
        state: "unread",
      });
      expect(h.cards()).toEqual([]);
    }));

  it("leaves HeyGM's own formats as they were: an unnamed program is still refused", () =>
    withHarness(async (h) => {
      const own = h.plugin("own-book", {
        "runbook.json": JSON.stringify({
          id: "own-book",
          name: "Own",
          description: "Mine",
          author: "Me",
          version: "1",
          skills: "skills",
        }),
        "skills/one/SKILL.md": skill("one"),
        "skills/one/run.py": "print(1)",
      });
      expect(await h.installer.install({ source: "path", spec: own })).toContain("run.py");
      const panel = h.plugin("clock", { "manifest.json": manifest(), "panel.tsx": PANEL });
      expect(await h.installer.install({ source: "path", spec: panel })).toContain(
        "asked on a card",
      );
    }));
});
