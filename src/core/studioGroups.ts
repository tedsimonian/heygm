import { execFile } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync } from "node:fs";
import { delimiter, join } from "node:path";
import { hostEnv } from "./hostEnv";
import { hostPlatform } from "./platform";

/**
 * On Linux, where the person's own systemd runs and hands the memory controller
 * to them, each program the app starts for a task runs in a group of its own:
 * a transient scope in that task's slice, inside one studio slice (#480, an earlier task's
 * plan, part 2). The app's own processes, and the GM's model client, stay
 * in the app's group outside it.
 *
 *   heygm.slice                 CPUWeight
 *   └ heygm-studio.slice          CPUWeight, MemoryHigh, MemoryMax, MemorySwapMax
 *     └ heygm-studio-<task>.slice  one per task, its programs' memory counted together
 *       └ heygm-task-<task>-<n>.scope   one per program the app started
 *
 * The studio slice runs at a lower processor weight, Linux's counterpart of the
 * Mac's below-the-UI clamp (`atUtilityQos`), and holds every task program under
 * one memory ceiling: the computer's memory less a reserve for the app and the
 * desktop (`studioCeiling`). At 90% of it the kernel slows the studio's programs
 * rather than stopping one; only once that fails does it stop one, inside the
 * studio. A scope carries `OOMPolicy=continue` where systemd takes it (253 and
 * later; an older one already behaves so), so a stopped program leaves its
 * task's other programs running.
 *
 * Without a user systemd that delegates memory (a container, WSL without
 * systemd, an older system), or when systemd refuses the slice or a scope at
 * startup, nothing here applies and part 1's higher out-of-memory score alone
 * keeps the app running (`asTaskProgram`).
 */

export const STUDIO_SLICE = "heygm-studio.slice";
const STUDIO_PARENT_SLICE = "heygm.slice";
/** Below the default 100 every other user slice and service runs at. */
export const STUDIO_CPU_WEIGHT = 20;
const GIB = 1024 ** 3;
const MIB = 1024 ** 2;
/** The least kept back for the app and the desktop, and the least share of memory. */
export const RESERVE_FLOOR_BYTES = 1.5 * GIB;
export const RESERVE_SHARE = 0.2;
/** What the desktop and the person's other programs need beside the app's own peak. */
export const DESKTOP_RESERVE_BYTES = 1 * GIB;
/** The share of the ceiling where the kernel starts slowing the studio's programs. */
export const HIGH_SHARE = 0.9;
/**
 * Swap the studio may use, as a share of its ceiling: enough to page out idle task
 * memory, never enough that a runaway fills swap and stalls the computer for
 * minutes before anything is stopped (#759's comment, about 12 minutes).
 */
export const SWAP_SHARE = 1 / 8;
/**
 * The most of memory the app's own share of the reserve may claim, so a
 * ceiling sized from a growing app never comes down far enough to stop every
 * task program rather than one.
 */
export const APP_RESERVE_MAX_SHARE = 0.5;
/** A reserve that grew by less than this leaves the slice as it is. */
export const RESERVE_STEP_BYTES = 64 * MIB;

export type StudioCeiling = {
  /** Installed memory, or the lower limit of a container or slice above the person's systemd. */
  totalBytes: number;
  reserveBytes: number;
  ceilingBytes: number;
  highBytes: number;
  swapMaxBytes: number;
};

/**
 * The studio's ceiling on a computer with `totalBytes` of memory whose app has
 * measured `appPeakBytes` at most: the computer's memory less a reserve of the
 * larger of 1.5 GiB, a fifth of memory, or the app's peak with room for the
 * desktop beside it, that last share never past half of memory (an earlier task,
 * the person's "Hold them at a ceiling").
 */
export function studioCeiling(totalBytes: number, appPeakBytes = 0): StudioCeiling {
  const appShare = Math.min(
    appPeakBytes + DESKTOP_RESERVE_BYTES,
    totalBytes * APP_RESERVE_MAX_SHARE,
  );
  const reserveBytes = Math.ceil(
    Math.max(RESERVE_FLOOR_BYTES, totalBytes * RESERVE_SHARE, appShare),
  );
  const ceilingBytes = Math.max(0, Math.floor(totalBytes - reserveBytes));
  return {
    totalBytes,
    reserveBytes,
    ceilingBytes,
    highBytes: Math.floor(ceilingBytes * HIGH_SHARE),
    swapMaxBytes: Math.floor(ceilingBytes * SWAP_SHARE),
  };
}

/** The properties the studio slice carries, as `systemctl set-property` takes them. */
export function studioSliceProperties(ceiling: StudioCeiling): string[] {
  return [
    `CPUWeight=${STUDIO_CPU_WEIGHT}`,
    `MemoryHigh=${ceiling.highBytes}`,
    `MemoryMax=${ceiling.ceilingBytes}`,
    `MemorySwapMax=${ceiling.swapMaxBytes}`,
  ];
}

/**
 * A task's word in unit names. A dash in a slice's name makes a level of
 * nesting, so only letters, digits and underscores pass as they are; any other
 * owner is named by a digest of it.
 */
export function ownerWord(owner: string): string {
  if (/^[A-Za-z0-9_]{1,64}$/.test(owner)) return owner;
  let hash = 0x811c9dc5;
  for (const char of owner) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0;
  return `x${hash.toString(16).padStart(8, "0")}`;
}

export function taskSlice(owner: string): string {
  return `heygm-studio-${ownerWord(owner)}.slice`;
}

export type StudioGroupsOff =
  | "not-linux"
  | "no-user-systemd"
  | "memory-not-delegated"
  | "no-systemd-run"
  | "slice-refused"
  | "scope-refused";

export type StudioGroups =
  | ({
      kind: "on";
      /** The studio slice's folder in the cgroup file system. */
      studioFolder: string;
      /** The app's own group's folder, whose memory sizes the reserve. */
      appFolder?: string;
      systemdRun: string;
      runtimeDir: string;
      /** Whether systemd takes OOMPolicy on a scope; before version 253 it refuses. */
      oomPolicy: boolean;
    } & StudioCeiling)
  | { kind: "off"; why: StudioGroupsOff };

/** What the detection reads and runs; tests and the lab give their own. */
export type StudioHost = {
  platform: NodeJS.Platform;
  uid: number;
  env: NodeJS.ProcessEnv;
  read: (path: string) => string | undefined;
  exists: (path: string) => boolean;
  run: (
    file: string,
    args: string[],
    env: NodeJS.ProcessEnv,
  ) => Promise<{ ok: boolean; out: string }>;
};

const CGROUP_ROOT = "/sys/fs/cgroup";

const localHost = (): StudioHost => ({
  platform: hostPlatform(),
  uid: process.getuid?.() ?? -1,
  env: hostEnv(),
  read: (path) => {
    try {
      return readFileSync(path, "utf8");
    } catch {
      return undefined;
    }
  },
  exists: existsSync,
  run: (file, args, env) =>
    new Promise((resolve) => {
      execFile(file, args, { env, timeout: 10_000, encoding: "utf8" }, (error, stdout) =>
        resolve({ ok: !error, out: stdout }),
      );
    }),
});

let current: StudioGroups = { kind: "off", why: "not-linux" };
let starting: Promise<StudioGroups> | undefined;

/** The groups as the last start found them; off until one has finished. */
export function studioGroups(): StudioGroups {
  return current;
}

/** The studio's memory ceiling where the groups are on, which the heavy-run line keeps to. */
export function studioCeilingBytes(): number | undefined {
  return current.kind === "on" ? current.ceilingBytes : undefined;
}

/**
 * Finds whether this computer can hold task programs in groups, and sets the
 * studio slice's ceiling. Launches before it finishes, and every launch when it
 * finds no way, start as part 1 alone starts them. One start per process.
 */
export function startStudioGroups(host: StudioHost = localHost()): Promise<StudioGroups> {
  starting ??= detect(host).then((found) => {
    current = found;
    console.info(
      found.kind === "on"
        ? `[studio-groups] on: ceiling ${Math.round(found.ceilingBytes / MIB)} MiB of ${Math.round(found.totalBytes / MIB)} MiB`
        : `[studio-groups] off: ${found.why}`,
    );
    return found;
  });
  return starting;
}

/** Tests only: forget what a start found. */
export function resetStudioGroups(groups: StudioGroups = { kind: "off", why: "not-linux" }): void {
  current = groups;
  starting = undefined;
  appMost = 0;
}

const numberIn = (text: string | undefined): number | undefined => {
  const value = Number(text?.trim());
  return text !== undefined && Number.isFinite(value) && value > 0 ? value : undefined;
};

/** `/proc/self/cgroup`'s unified line, `0::<path>`. */
function ownCgroup(host: StudioHost): string | undefined {
  return host
    .read("/proc/self/cgroup")
    ?.split("\n")
    .find((line) => line.startsWith("0::"))
    ?.slice(3)
    .trim();
}

/**
 * The memory the groups below `cgroup` can have: installed memory, or the
 * lowest limit set on the way down to it, such as a container's.
 */
function memoryAbove(host: StudioHost, cgroup: string): number | undefined {
  const kib = host.read("/proc/meminfo")?.match(/^MemTotal:\s+(\d+) kB/m)?.[1];
  let total = kib ? Number(kib) * 1024 : undefined;
  const parts = cgroup.split("/").filter(Boolean);
  for (let depth = 0; depth <= parts.length; depth++) {
    const limit = numberIn(host.read(join(CGROUP_ROOT, ...parts.slice(0, depth), "memory.max")));
    if (limit !== undefined) total = total === undefined ? limit : Math.min(total, limit);
  }
  return total;
}

function findSystemdRun(host: StudioHost): string | undefined {
  const dirs = ["/usr/bin", "/bin", ...(host.env.PATH ?? "").split(delimiter).filter(Boolean)];
  return dirs.map((dir) => join(dir, "systemd-run")).find((path) => host.exists(path));
}

async function detect(host: StudioHost): Promise<StudioGroups> {
  if (host.platform !== "linux") return { kind: "off", why: "not-linux" };
  const runtimeDir = host.env.XDG_RUNTIME_DIR || `/run/user/${host.uid}`;
  // A service or a desktop launch has these; a launch from elsewhere may not.
  const env = { ...host.env, XDG_RUNTIME_DIR: runtimeDir };
  const manager = await host.run(
    "systemctl",
    ["--user", "show", "--property=ControlGroup", "--value"],
    env,
  );
  const managerGroup = manager.ok ? manager.out.trim() : "";
  if (!managerGroup.startsWith("/")) return { kind: "off", why: "no-user-systemd" };
  const delegated = host.read(join(CGROUP_ROOT, managerGroup, "cgroup.subtree_control"));
  if (!delegated?.split(/\s+/).includes("memory"))
    return { kind: "off", why: "memory-not-delegated" };
  const systemdRun = findSystemdRun(host);
  if (!systemdRun) return { kind: "off", why: "no-systemd-run" };
  const totalBytes = memoryAbove(host, managerGroup);
  if (totalBytes === undefined) return { kind: "off", why: "memory-not-delegated" };
  const app = ownCgroup(host);
  const appFolder = app ? join(CGROUP_ROOT, app) : undefined;
  const ceiling = studioCeiling(totalBytes, appMemory(host, appFolder));
  const set = await host.run(
    "systemctl",
    ["--user", "set-property", "--runtime", STUDIO_SLICE, ...studioSliceProperties(ceiling)],
    env,
  );
  // Processor weight divides time only among siblings, and the studio slice is
  // its parent's only child: the parent carries the weight beside the app's
  // and the desktop's slices.
  const parent = await host.run(
    "systemctl",
    ["--user", "set-property", "--runtime", STUDIO_PARENT_SLICE, `CPUWeight=${STUDIO_CPU_WEIGHT}`],
    env,
  );
  if (!set.ok || !parent.ok) return { kind: "off", why: "slice-refused" };
  // One scope started and ended proves every later start can make one. A
  // systemd before 253 refuses OOMPolicy on a scope, and never stops a
  // scope's other programs after one is stopped, so its scopes start without it.
  let oomPolicy = true;
  let probe = await host.run(
    systemdRun,
    [...scopeArgs(STUDIO_SLICE, "heygm-probe", true), "true"],
    env,
  );
  if (!probe.ok) {
    oomPolicy = false;
    probe = await host.run(
      systemdRun,
      [...scopeArgs(STUDIO_SLICE, "heygm-probe", false), "true"],
      env,
    );
  }
  if (!probe.ok) return { kind: "off", why: "scope-refused" };
  return {
    kind: "on",
    studioFolder: join(CGROUP_ROOT, managerGroup, STUDIO_PARENT_SLICE, STUDIO_SLICE),
    ...(appFolder ? { appFolder } : {}),
    systemdRun,
    runtimeDir,
    oomPolicy,
    ...ceiling,
  };
}

let appMost = 0;

/**
 * The most anonymous memory the app's own group held at any read so far.
 * Page cache from git and file reads in that group stays out: the kernel
 * reclaims it, yet `memory.peak` keeps it, which would lower the ceiling for good.
 */
function appMemory(host: StudioHost, appFolder: string | undefined): number {
  const anon = appFolder
    ? host.read(join(appFolder, "memory.stat"))?.match(/^anon (\d+)$/m)?.[1]
    : undefined;
  appMost = Math.max(appMost, anon ? Number(anon) : 0);
  return appMost;
}

/**
 * Sizes the reserve again from the app's most memory so far: when the app has grown
 * past what the reserve allowed for, the studio's ceiling comes down. Never
 * raises it. Answers the ceiling now in force.
 */
export async function refreshStudioCeiling(
  host: StudioHost = localHost(),
): Promise<number | undefined> {
  const groups = current;
  if (groups.kind !== "on") return undefined;
  const next = studioCeiling(groups.totalBytes, appMemory(host, groups.appFolder));
  if (next.reserveBytes < groups.reserveBytes + RESERVE_STEP_BYTES) return groups.ceilingBytes;
  const set = await host.run(
    "systemctl",
    ["--user", "set-property", "--runtime", STUDIO_SLICE, ...studioSliceProperties(next)],
    { ...host.env, XDG_RUNTIME_DIR: groups.runtimeDir },
  );
  if (set.ok && current === groups) current = { ...groups, ...next };
  return studioCeilingBytes();
}

function scopeArgs(slice: string, unit: string, oomPolicy: boolean): string[] {
  return [
    "--user",
    "--scope",
    "--quiet",
    "--collect",
    `--slice=${slice}`,
    `--unit=${unit}`,
    // A program the kernel stops leaves the rest of its scope running.
    ...(oomPolicy ? ["--property=OOMPolicy=continue"] : []),
    "--",
  ];
}

/** A program the app started in a task's group, for naming it when the system holds or stops it. */
export type StudioProgram = { owner: string; program: string; unit: string; started: number };

const MAX_LAUNCHED = 512;
const launched = new Map<string, StudioProgram>();

/** The programs started in groups, newest last, which the memory watch reads. */
export function studioPrograms(): StudioProgram[] {
  return [...launched.values()];
}

/** The memory watch forgets a program once its scope is gone and was read. */
export function forgetStudioProgram(unit: string): void {
  launched.delete(unit);
}

/**
 * The words that start `file args` in the task's group, or undefined where the
 * groups are off. `systemd-run` makes the scope, moves itself into it and execs
 * the program, so the pid, signals, output and exit status stay the program's
 * own. `runtimeDir` is where `systemd-run` reaches the person's systemd, for a
 * caller whose environment lacks `XDG_RUNTIME_DIR`.
 */
export function inTaskGroup(
  owner: string,
  program: string,
  file: string,
  args: readonly string[],
): { args: string[]; runtimeDir: string } | undefined {
  const groups = current;
  if (groups.kind !== "on") return undefined;
  const unit = `heygm-task-${ownerWord(owner)}-${randomBytes(4).toString("hex")}`;
  if (launched.size >= MAX_LAUNCHED) {
    const oldest = launched.keys().next().value;
    if (oldest !== undefined) launched.delete(oldest);
  }
  launched.set(unit, { owner, program: program.slice(0, 200), unit, started: Date.now() });
  return {
    args: [
      groups.systemdRun,
      ...scopeArgs(taskSlice(owner), unit, groups.oomPolicy),
      file,
      ...args,
    ],
    runtimeDir: groups.runtimeDir,
  };
}

/** Where a task's slice and a program's scope sit in the cgroup file system. */
export function taskFolder(studioFolder: string, owner: string): string {
  return join(studioFolder, taskSlice(owner));
}

export function scopeFolder(studioFolder: string, program: StudioProgram): string {
  return join(taskFolder(studioFolder, program.owner), `${program.unit}.scope`);
}
