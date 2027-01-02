import {
  cpSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative } from "node:path";
import Database from "better-sqlite3";
import { afterEach, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { encodeClaudeProjectDir } from "../claude/claudeTranscript";
import { bringOlderNames, newValue } from "./olderNames";

/** Ends the move as a cut in power would, before the step this counts down to. */
const power = vi.hoisted(() => ({ stepsLeft: Number.POSITIVE_INFINITY }));
vi.mock("node:fs", async (original) => {
  const fs = await original<typeof import("node:fs")>();
  const step =
    <Args extends unknown[], Result>(run: (...args: Args) => Result) =>
    (...args: Args): Result => {
      if (power.stepsLeft-- <= 0) throw new Error("the power went out");
      return run(...args);
    };
  return { ...fs, renameSync: step(fs.renameSync), writeFileSync: step(fs.writeFileSync) };
});
afterEach(() => {
  power.stepsLeft = Number.POSITIVE_INFINITY;
});

const CONNECTION = "custom-0123456789abcdef";

function put(path: string, text: string): string {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
  return path;
}

/** A data folder as HeyGM kept it before its own words: every kind of place a name was saved in. */
function olderHome(): string {
  const home = scratchDir("older-names");
  const db = new Database(join(home, "firstmate.db"));
  db.pragma("journal_mode = WAL");
  db.exec(`
    CREATE TABLE captain_resolutions (id TEXT PRIMARY KEY, captain_text TEXT);
    CREATE TABLE tasks (
      id TEXT PRIMARY KEY, title TEXT NOT NULL, assignee TEXT NOT NULL DEFAULT 'crewmate',
      session_file TEXT, model TEXT
    );
    CREATE INDEX tasks_assignee ON tasks (assignee) WHERE assignee = 'crewmate';
    CREATE VIEW card_observations_captain_actions AS SELECT id, title FROM tasks WHERE assignee = 'crewmate';
    CREATE TABLE settings (key TEXT PRIMARY KEY, value TEXT NOT NULL);
    CREATE TABLE cards (id TEXT PRIMARY KEY, body TEXT NOT NULL);
  `);
  db.prepare("INSERT INTO captain_resolutions VALUES ('t1', 'The captain of the ferry')").run();
  db.prepare("INSERT INTO tasks (id, title, session_file, model) VALUES (?, ?, ?, ?)").run(
    "t1",
    "Give the captain a hat",
    join(home, "crewmates", "t1", "session.jsonl"),
    `{"provider":"fm-${CONNECTION}","id":"small"}`,
  );
  db.prepare("INSERT INTO settings VALUES ('crew-labels:t1', '\"firstmate\"')").run();
  db.prepare("INSERT INTO cards VALUES (?, ?)").run(
    "card-fm-quiet",
    '<p class="inf-muted" data-inf-recommended>Your captain is ready</p>',
  );
  db.close();
  put(
    join(home, "firstmate", "session.jsonl"),
    `${JSON.stringify({ role: "captain", text: "\u2063FIRSTMATE_OP: v1 wake: [fm-op] one job ended. The captain waves." })}\n{"cut`,
  );
  put(join(home, "crewmates", "t1", "session.jsonl"), '{"kind":"crewmate"}\n');
  put(join(home, "accounts", "registry.json"), `[{"providerId":"fm-${CONNECTION}"}]`);
  put(join(home, "accounts", `fm-${CONNECTION}`, "a1", "models.json"), `{"fm-${CONNECTION}":{}}`);
  put(join(home, "accounts", "claude", "a2", "settings.json"), '{"role":"captain"}');
  return home;
}

it("opens saved work from before HeyGM's own words, and keeps what people wrote", () => {
  const home = olderHome();
  const claude = scratchDir("older-names-claude");
  const ran = (inside: string) =>
    join(claude, "projects", encodeClaudeProjectDir(join(home, inside)));
  put(join(ran("firstmate"), "talk.jsonl"), "{}\n");

  expect(bringOlderNames(home, claude)).toBe(true);

  const db = new Database(join(home, "gm.db"), { readonly: true });
  expect(db.prepare("SELECT * FROM person_resolutions").all()).toEqual([
    { id: "t1", person_text: "The captain of the ferry" },
  ]);
  expect(db.prepare("SELECT * FROM tasks").all()).toEqual([
    {
      id: "t1",
      title: "Give the captain a hat",
      assignee: "helper",
      session_file: join(home, "helpers", "t1", "session.jsonl"),
      model: `{"provider":"gm-${CONNECTION}","id":"small"}`,
    },
  ]);
  expect(db.prepare("SELECT id FROM card_observations_person_actions").all()).toEqual([
    { id: "t1" },
  ]);
  expect(db.prepare("SELECT * FROM settings").all()).toEqual([
    { key: "studio-labels:t1", value: '"gm"' },
  ]);
  expect(db.prepare("SELECT * FROM cards").all()).toEqual([
    {
      id: "card-gm-quiet",
      body: '<p class="gm-muted" data-gm-recommended>Your captain is ready</p>',
    },
  ]);
  const table = db.prepare("SELECT sql FROM sqlite_master WHERE name = 'tasks'").pluck().get();
  expect(table).toContain("DEFAULT 'helper'");
  db.close();

  const read = (...path: string[]) => readFileSync(join(home, ...path), "utf8");
  expect(read("gm", "session.jsonl")).toBe(
    `${JSON.stringify({ role: "person", text: "\u2063GM_OP: v1 wake: [gm-op] one job ended. The captain waves." })}\n{"cut`,
  );
  expect(read("helpers", "t1", "session.jsonl")).toBe('{"kind":"helper"}\n');
  expect(read("accounts", "registry.json")).toBe(`[{"providerId":"gm-${CONNECTION}"}]`);
  expect(read("accounts", `gm-${CONNECTION}`, "a1", "models.json")).toBe(`{"gm-${CONNECTION}":{}}`);
  expect(read("accounts", "claude", "a2", "settings.json")).toBe('{"role":"captain"}');
  expect(existsSync(join(ran("gm"), "talk.jsonl"))).toBe(true);
  for (const older of ["firstmate", "crewmates", "firstmate.db"])
    expect(existsSync(join(home, older))).toBe(false);

  expect(bringOlderNames(home, claude)).toBe(false);
});

it("refuses a database it cannot read and renames nothing", () => {
  const home = scratchDir("older-names-broken");
  put(join(home, "firstmate.db"), "not a database");
  put(join(home, "firstmate", "session.jsonl"), '{"role":"captain"}\n');

  expect(() => bringOlderNames(home, scratchDir("older-names-claude"))).toThrow(
    expect.objectContaining({ name: "UnsupportedSavedDataError" }),
  );

  expect(readFileSync(join(home, "firstmate", "session.jsonl"), "utf8")).toBe(
    '{"role":"captain"}\n',
  );
  expect(existsSync(join(home, "firstmate.db"))).toBe(true);
});

it("changes a plain word only where the app wrote it", () => {
  expect(newValue("source", "captain", [])).toBe("person");
  expect(newValue("title", "captain", [])).toBe("captain");
  expect(newValue("ref", "captain-turn:card:1", [])).toBe("person-turn:card:1");
  expect(newValue("writer", "crewmate:t1", [])).toBe("helper:t1");
  expect(newValue("said", "captain: a move", [])).toBe("captain: a move");
  expect(newValue("text", "captain-turn: a move", [])).toBe("captain-turn: a move");
});

/** Every file under `dir` by its path, a database by its schema and rows. */
function held(dir: string): Record<string, unknown> {
  const files: Record<string, unknown> = {};
  for (const entry of readdirSync(dir, { recursive: true, withFileTypes: true })) {
    // Reading a database leaves two files of its own beside it.
    if (!entry.isFile() || /-(?:shm|wal)$/.test(entry.name)) continue;
    const path = join(entry.parentPath, entry.name);
    const name = relative(dir, path);
    if (!entry.name.endsWith(".db")) files[name] = readFileSync(path, "utf8");
    else {
      const db = new Database(path, { readonly: true });
      const tables = db.prepare("SELECT name, sql FROM sqlite_master ORDER BY name").all();
      files[name] = (tables as { name: string; sql: string }[]).map((table) => [
        table,
        /^CREATE TABLE/.test(table.sql ?? "")
          ? db.prepare(`SELECT * FROM "${table.name}"`).all()
          : null,
      ]);
      db.close();
    }
  }
  return files;
}

it.each(["a GM's own computer", "a computer that only shows another's work"])(
  "loses nothing when a start is cut off at any step, on %s",
  (kind) => {
    const shape = scratchDir("older-names-shape");
    const home = join(shape, "home");
    if (kind === "a GM's own computer") cpSync(olderHome(), home, { recursive: true });
    else {
      put(join(home, "devices", "first-mates.json"), '[{"kind":"firstmate-seat"}]');
      put(join(home, "devices", "crew-labels.json"), '{"role":"captain"}');
      put(join(home, "load", "scheduler.json"), '{"role":"captain"}');
    }
    const claude = join(shape, "claude");
    const start = (at: string) => bringOlderNames(join(at, "home"), join(at, "claude"));
    put(
      join(claude, "projects", encodeClaudeProjectDir(join(home, "firstmate")), "talk.jsonl"),
      "{}",
    );
    const saved = join(scratchDir("older-names-saved"), "copy");
    cpSync(shape, saved, { recursive: true });
    const again = () => {
      rmSync(shape, { recursive: true, force: true });
      cpSync(saved, shape, { recursive: true });
    };

    start(shape);
    const whole = held(shape);
    expect(start(shape)).toBe(false);
    expect(held(shape)).toEqual(whole);

    let cuts = 0;
    for (;;) {
      again();
      power.stepsLeft = cuts;
      try {
        start(shape);
        break;
      } catch {
        cuts++;
      }
      power.stepsLeft = Number.POSITIVE_INFINITY;
      start(shape);
      expect(held(shape), `cut off before step ${cuts}`).toEqual(whole);
    }
    expect(cuts).toBeGreaterThan(4);
  },
);
