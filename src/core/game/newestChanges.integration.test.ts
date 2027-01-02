/** What changed in a game and where, read from real git (docs/game-notebook.md, "What changed and where"). */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import type { TaskRecord } from "../storage/taskRecords";
import { gameNeighbours, newestGameChanges, renderGameChanges } from "./newestChanges";

const PAGE = (speed: number, dust: number) => `<html>
  <script>
    class Car {
      drive() {
        return ${speed};
      }
    }
    // space between the two parts
    //
    //
    //
    function emitDust(x) {
      return x * ${dust};
    }
  </script>
</html>
`;

function game() {
  const dir = scratchDir("newest-changes-");
  const git = (...args: string[]) =>
    execFileSync("git", ["-C", dir, "-c", "user.name=T", "-c", "user.email=t@l", ...args], {
      encoding: "utf8",
    }).trim();
  const commit = (subject: string, files: Record<string, string>) => {
    for (const [path, text] of Object.entries(files)) {
      mkdirSync(dirname(join(dir, path)), { recursive: true });
      writeFileSync(join(dir, path), text);
    }
    git("add", "-A");
    git("commit", "-q", "-m", subject);
  };
  git("init", "-q", "-b", "main");
  commit("Build the first version", { "index.html": PAGE(1, 1) });
  return { dir, git, commit };
}

const task = (fields: Partial<TaskRecord>) =>
  ({ repoId: "game", workspaceState: "present", ...fields }) as TaskRecord;

it("names the files and the parts of the newest changes, newest first", async () => {
  const { dir, commit } = game();
  commit("Make the dust thinner", { "index.html": PAGE(1, 2) });
  commit("Note a decision", { ".heygm/notebook/look.json": "{}" });
  commit("Add a faster car; and a sound", {
    "index.html": PAGE(2, 2),
    "art/engine sound.txt": "x",
  });

  const changes = await newestGameChanges(dir);

  expect(changes).toEqual([
    {
      subject: "Add a faster car; and a sound",
      files: [
        { path: "art/engine sound.txt", parts: [] },
        { path: "index.html", parts: ["Car"] },
      ],
      more: 0,
    },
    {
      subject: "Make the dust thinner",
      files: [{ path: "index.html", parts: ["emitDust"] }],
      more: 0,
    },
    { subject: "Build the first version", files: [{ path: "index.html", parts: [] }], more: 0 },
  ]);
  const words = renderGameChanges(changes, []);
  expect(words).toContain("- Make the dust thinner: index.html (emitDust)");
  expect(words).not.toContain("heygm");
});

it("names the line where no function says the place", async () => {
  const { dir, commit } = game();
  const shader = (red: number) =>
    `const PAINT = \`\nvoid main(){\n  // a\n  // b\n  // c\n  // d\n  color = vec3(${red});\n}\`;\n`;
  commit("Add paint", { "paint.js": shader(0) });
  commit("Red paint", { "paint.js": shader(1) });
  const [newest] = await newestGameChanges(dir);
  expect(newest?.files).toEqual([{ path: "paint.js", parts: ["near line 7"] }]);
});

it("names the function that holds the line, never one that ended above it", async () => {
  const { dir, commit } = game();
  const page = (n: number) =>
    [
      "",
      "function upload() {",
      "  return 1;",
      "}",
      "(function buildProps() {",
      "  const cactus = [",
      `    ${n},`,
      "  ];",
      "})();",
      `const SPEED = ${n};`,
      "const steer = (car) => {",
      `  car.turn(${n});`,
      "};",
      "function paint(",
      "  car,",
      ") {",
      "",
      `  car.color = ${n};`,
      "}",
      "",
    ].join("\n");
  commit("Add props", { "props.js": page(1) });
  commit("Lighten cactus greens", { "props.js": page(2) });
  const [newest] = await newestGameChanges(dir);
  expect(newest?.files).toEqual([
    { path: "props.js", parts: ["buildProps", "near line 10", "steer", "paint"] },
  ]);
});

it("stays short however much changed", async () => {
  const { dir, commit } = game();
  for (let round = 0; round < 6; round++)
    commit(`Round ${round} ${"of a very long story ".repeat(20)}`, {
      ...Object.fromEntries(
        Array.from({ length: 40 }, (_, at) => [`levels/level-${at}.txt`, `${round}`]),
      ),
    });
  const changes = await newestGameChanges(dir);
  expect(changes).toHaveLength(3);
  expect(changes[0]).toMatchObject({ more: 36 });
  expect(renderGameChanges(changes, [])?.length).toBeLessThan(900);
});

it("names the other jobs in this game with the files they changed so far", async () => {
  const { dir, git } = game();
  const copy = join(scratchDir("newest-changes-copy-"), "sound");
  git("worktree", "add", "-q", "-b", "heygm/sound", copy);
  writeFileSync(join(copy, "index.html"), PAGE(1, 9));
  const active = [
    task({ id: "me", key: "G-1", title: "Mine", branch: "heygm/mine" }),
    task({
      id: "sound",
      key: "G-2",
      title: "Add a horn",
      branch: "heygm/sound",
      worktreeDir: copy,
    }),
    task({ id: "new", key: "G-3", title: "Draw a map", branch: "heygm/none-yet" }),
    task({ id: "far", key: "O-1", title: "Another game", repoId: "other", branch: "heygm/far" }),
  ];

  const neighbours = await gameNeighbours(dir, "me", active);

  expect(neighbours).toEqual([
    { key: "G-2", title: "Add a horn", files: ["index.html"], more: 0 },
    { key: "G-3", title: "Draw a map", files: [], more: 0 },
  ]);
  const words = renderGameChanges([], neighbours);
  expect(words).toContain('- G-2 "Add a horn": index.html');
  expect(words).toContain('- G-3 "Draw a map", no file changed yet');
});

it("says nothing when there is nothing to say", () => {
  expect(renderGameChanges([], [])).toBeUndefined();
});
