import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { StandbyOrderChannel, StandbyView } from "@shared/standby";
import { afterEach, expect, it, vi } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { openDatabase } from "../storage/db";
import { seedTask } from "../tasks/seedTask";
import { TaskService } from "../tasks/taskService";
import { readStandbyState, STANDBY_COPY, STANDBY_DIR, StandbyKeeper } from "./keeper";
import { StandbyStream } from "./stream";

/**
 * A record's file that is there and will not read, such as one another
 * program holds on Windows (docs/devices.md, "A full copy"): a home's real
 * database and files, and one computer's copy. Told as gone, it took a good
 * earlier copy away.
 */

/** The one file that refuses to be read. */
const held = vi.hoisted(() => ({ path: null as string | null }));
vi.mock("node:fs/promises", async (importOriginal) => {
  const actual = await importOriginal<typeof import("node:fs/promises")>();
  const refusing = <F extends (...given: never[]) => unknown>(run: F): F =>
    ((...given: never[]) =>
      held.path !== null && String(given[0]) === held.path
        ? Promise.reject(Object.assign(new Error("EBUSY: held"), { code: "EBUSY" }))
        : run(...given)) as F;
  const open = refusing(actual.open);
  const readFile = refusing(actual.readFile);
  const copyFile = refusing(actual.copyFile);
  return { ...actual, open, readFile, copyFile, default: { ...actual, open, readFile, copyFile } };
});

const closing: (() => void)[] = [];
afterEach(() => {
  held.path = null;
  for (const close of closing.splice(0).reverse()) close();
});

const PATH = join("crewmates", "t1", "transcript.jsonl");

function keeping() {
  const userData = scratchDir("heygm-unread-home-");
  const db = openDatabase(userData);
  closing.push(() => db.close());
  mkdirSync(join(userData, "crewmates", "t1"), { recursive: true });
  writeFileSync(join(userData, PATH), '{"line":1}\n');
  const workDir = scratchDir("heygm-unread-copy-");
  const keeper = new StandbyKeeper({ workDir, log: () => {} });
  let views: StandbyView[] = [];
  const log: string[] = [];
  const s = new StandbyStream({
    userData,
    claudeDir: null,
    stagingDir: join(scratchDir("heygm-unread-staging-"), "standby-stream"),
    pagesDatabases: () => [{ path: "firstmate.db", connection: () => db }],
    ask: async (_deviceId, channel, args) =>
      JSON.parse(
        JSON.stringify(
          await keeper.answer(channel as StandbyOrderChannel, JSON.parse(JSON.stringify(args))),
        ),
      ),
    inReach: () => true,
    speaksCopy: () => true,
    speaksPacks: () => true,
    onReach: () => () => {},
    emit: (next) => {
      views = next;
    },
    log: (line) => log.push(line),
    watchApart: false,
  });
  closing.push(() => s.dispose());
  return {
    s,
    log,
    home: join(userData, PATH),
    copy: join(workDir, STANDBY_DIR, STANDBY_COPY, PATH),
    tasks: new TaskService({ db }),
    seq: () => readStandbyState(workDir).seq,
    inSync: () =>
      vi.waitFor(() => expect(views[0]?.state).toBe("in-sync"), { timeout: 20_000, interval: 10 }),
  };
}

it("a file that is there and will not read keeps its earlier copy, and holds no other file back", async () => {
  const at = keeping();
  at.s.start();
  at.s.name("one", true);
  await at.inSync();
  writeFileSync(at.home, '{"line":1}\n{"line":2}\n');
  held.path = at.home;
  const before = at.seq();
  seedTask(at.tasks, { id: "beside", title: "Beside", status: "queued" });
  at.s.rescan();
  await vi.waitFor(() => expect(at.log.join("\n")).toContain("keeps what it had of it"), {
    timeout: 20_000,
    interval: 10,
  });
  await vi.waitFor(() => expect(at.seq()).toBeGreaterThan(before), { timeout: 20_000 });
  expect(readFileSync(at.copy, "utf8")).toBe('{"line":1}\n');

  held.path = null;
  writeFileSync(at.home, '{"line":1}\n{"line":2}\n{"line":3}\n');
  at.s.rescan();
  await vi.waitFor(() => expect(readFileSync(at.copy, "utf8")).toContain('"line":3'), {
    timeout: 20_000,
    interval: 10,
  });
}, 60_000);
