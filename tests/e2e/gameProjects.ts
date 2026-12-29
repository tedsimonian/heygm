/**
 * Local game projects for the journeys of HeyGM's checks and its judge.
 *
 * @journey-area src/core/factory/gameChecks.ts
 * @journey-area src/core/factory/gameJudge.ts
 */
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { openDatabase } from "../../src/core/storage/db";
import { scratchDir } from "../helpers/scratchDirs";
import { baseEnv } from "../helpers/standInGh";
import { seedProject } from "./projectSeed";

/** Local projects with these files committed, each known to the app under its folder's name. */
export function seedGames<Name extends string>(
  games: Record<Name, Readonly<Record<string, string>>>,
) {
  const userDataDir = scratchDir("heygm-game-check-");
  const git = (...args: string[]) =>
    execFileSync("git", args, { env: baseEnv(userDataDir), stdio: "pipe" });
  const dirs = {} as Record<Name, string>;
  const db = openDatabase(userDataDir);
  for (const name of Object.keys(games) as Name[]) {
    const dir = join(userDataDir, name);
    dirs[name] = dir;
    git("init", "--initial-branch=main", dir);
    git("-C", dir, "config", "user.name", "Test");
    git("-C", dir, "config", "user.email", "test@localhost");
    for (const [file, text] of Object.entries(games[name])) {
      // e2e-fixture: input -- Author the real game files these journeys check and merge.
      mkdirSync(dirname(join(dir, file)), { recursive: true });
      // e2e-fixture: input -- The same game files, written into their folders.
      writeFileSync(join(dir, file), text);
    }
    git("-C", dir, "add", "-A");
    git("-C", dir, "commit", "-m", "chore: seed the game");
    seedProject(db, {
      id: `repo-${name}`,
      path: dir,
      name,
      setupKind: "init",
      origin: null,
      runsOn: null,
      delivery: "local-only",
      autonomy: false,
      rigor: "quick",
      addedAt: 1,
    });
  }
  db.close();
  return { userDataDir, git, dirs };
}
