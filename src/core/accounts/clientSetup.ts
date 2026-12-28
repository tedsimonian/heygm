import { execFile } from "node:child_process";
import { randomUUID } from "node:crypto";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { promisify } from "node:util";
import {
  type ClientSetupFailure,
  type ClientSetupState,
  type ClientSetupStep,
  clientSetupNotice,
  type SetupClient,
} from "@shared/clientSetup";
import * as m from "@shared/i18n/messages.generated";
import { said } from "@shared/i18n/said";
import { checkClaudeClient } from "../claude/claudeCli";
import { checkCodexCli } from "../codex/codexCli";
import type { Computer, ComputerSignInsSide } from "../computers/computers";
import { contractChange } from "../connection/contractChanges";
import { hostEnv } from "../hostEnv";
import { hostPlatform } from "../platform";
import { windowsPowerShellEnv } from "../storage/ownerOnly";
import type { TaskService } from "../tasks/taskService";

const CLIENT_SETUP = contractChange("prompts-reach-you");
const exec = promisify(execFile);
type InstallerRun = (
  command: string,
  args: string[],
  options: { cwd: string; env: NodeJS.ProcessEnv; windowsHide: boolean; timeout: number },
) => Promise<unknown>;
const vendor = { claude: "https://claude.ai/install", codex: "https://chatgpt.com/codex/install" };

/** Hears each step of an install, and what stopped one that failed. */
export type SetupReport = (step: ClientSetupStep, why?: ClientSetupFailure) => void;

const runUnattended: InstallerRun = (command, args, options) => {
  const done = exec(command, args, options);
  done.child.stdin?.end();
  return done;
};

export async function missingClients(): Promise<SetupClient[]> {
  const [claude, codex] = await Promise.all([checkClaudeClient(), checkCodexCli()]);
  const missing: SetupClient[] = [];
  if (claude.state === "missing") missing.push("claude");
  if (codex.state === "missing") missing.push("codex");
  return missing;
}

/** The order selects a vendor, never a URL, path or command. Fetch the entire installer before starting it. */
export async function runClientInstaller(
  client: SetupClient,
  run: InstallerRun = runUnattended,
  platform = hostPlatform(),
  report: SetupReport = () => {},
): Promise<void> {
  const windows = platform === "win32";
  const file = windows ? "install.ps1" : "install.sh";
  const cwd = await mkdtemp(join(tmpdir(), "heygm-setup-"));
  // Codex also reads /dev/tty when HeyGM runs from a terminal, even with stdin closed.
  const env = hostEnv(client === "codex" ? { CODEX_NON_INTERACTIVE: "1" } : {});
  const options = { cwd, env, windowsHide: true, timeout: 5 * 60_000 };
  try {
    report("downloading");
    await run(
      windows ? "curl.exe" : "curl",
      [
        "-q",
        "--fail",
        "--silent",
        "--show-error",
        "--location",
        "--proto",
        "=https",
        "--proto-redir",
        "=https",
        "--output",
        file,
        `${vendor[client]}.${windows ? "ps1" : "sh"}`,
      ],
      options,
    );
    report("installing");
    if (windows)
      await run(
        "powershell.exe",
        // i18n-exempt: PowerShell switches for this process only, not interface text.
        ["-NoProfile", "-NonInteractive", "-ExecutionPolicy", "Bypass", "-File", file],
        // An app opened from PowerShell 7 hands on modules this PowerShell cannot load.
        { ...options, env: windowsPowerShellEnv(env) },
      );
    else await run(client === "claude" ? "bash" : "sh", [file], options);
  } finally {
    await rm(cwd, { recursive: true, force: true });
  }
}

const installing = new Map<SetupClient, Promise<boolean>>();
type ClientCheck = (client: SetupClient) => Promise<{ state: string }>;
export function installClient(
  client: SetupClient,
  install: (client: SetupClient, report: SetupReport) => Promise<void> = (which, hear) =>
    runClientInstaller(which, undefined, undefined, hear),
  check: ClientCheck = async (which) =>
    which === "claude" ? checkClaudeClient() : checkCodexCli(),
  report: SetupReport = () => {},
): Promise<boolean> {
  const busy = installing.get(client);
  if (busy) return busy;
  let step: ClientSetupStep = "working";
  const done = (async () => {
    if ((await check(client)).state === "missing")
      await install(client, (next) => {
        step = next;
        report(next);
      });
    const { state } = await check(client);
    if (state === "ready") return true;
    console.warn(`[heygm] ${client} is ${state} after its installer ended`);
    report("failed", "install");
    return false;
  })()
    .catch((error: unknown) => {
      // The screen says what to do next; the log keeps what the installer said.
      console.warn(`[heygm] ${client} was not installed: ${String(error)}`);
      // The time limit ends a step by killing its program.
      const killed = (error as { killed?: unknown } | null)?.killed === true;
      report("failed", killed ? "time" : step === "downloading" ? "download" : "install");
      return false;
    })
    .finally(() => installing.delete(client));
  installing.set(client, done);
  return done;
}

type SetupStands = Omit<ClientSetupState, "running">;
const SETUP_CLIENTS: readonly SetupClient[] = ["claude", "codex"];
const SETUP_PREFIX = "client-setup-";

function finishSetup(tasks: TaskService, id: string, ok: boolean): void {
  tasks.close(id, {
    actor: "host",
    status: ok ? "done" : "dropped",
    reason: ok ? "settled" : "failed",
    said: said(ok ? "accountsClientReady" : "accountsInstallFailed"),
  });
}

/** Only this home held the install reply, even when a work computer ran the command. */
export function closeInterruptedSetups(tasks: TaskService): void {
  for (const task of tasks.listActive()) {
    if (task.kind === "operation" && task.id.startsWith(SETUP_PREFIX))
      finishSetup(tasks, task.id, false);
  }
}

/** A setup operation needs no model account: the missing client may be the person's first. */
export function clientSetup(services: {
  tasks: TaskService;
  setupNotice: (words: string) => void;
  computerPort: {
    at: (
      id: string | null,
    ) => Pick<Computer, "supports"> & { signIns: Pick<ComputerSignInsSide, "clients"> };
  };
}) {
  const { tasks, computerPort, setupNotice } = services;
  const clientsAt = (device?: string) => {
    const computer = computerPort.at(device ?? null);
    return computer.supports(CLIENT_SETUP) ? computer.signIns.clients : undefined;
  };
  const running = new Map<string, Promise<boolean>>();
  // Kept past the end, so a window opened after an install still says how it went.
  const stands = new Map<string, { startedAt: number; endedAt?: number } & SetupStands>();
  return {
    wsl: async ({ deviceId }: { deviceId?: string }): Promise<boolean> =>
      (await clientsAt(deviceId)?.wsl?.()) ?? false,
    states: ({ deviceId: device }: { deviceId?: string }): ClientSetupState[] =>
      SETUP_CLIENTS.flatMap((client) => {
        const at = stands.get(JSON.stringify([client, device]));
        if (!at) return [];
        const { startedAt, endedAt, ...state } = at;
        return [{ ...state, running: Math.max(0, (endedAt ?? Date.now()) - startedAt) }];
      }),
    missing: async (device?: string): Promise<SetupClient[]> => {
      return clientsAt(device)?.missing() ?? [];
    },
    install: (client: SetupClient, device?: string): Promise<boolean> => {
      const clients = clientsAt(device);
      if (!clients) return Promise.resolve(false);
      const key = JSON.stringify([client, device]);
      const existing = running.get(key);
      if (existing) return existing;
      const id = SETUP_PREFIX + randomUUID();
      const title = client === "claude" ? m.accountsInstallClaude() : m.accountsInstallCodex();
      tasks.create({
        id,
        kind: "operation",
        actor: "host",
        status: "active",
        activity: "running",
        repoId: null,
        prompt: "",
        title,
        deviceId: device ?? null,
      });
      const run = (async () => {
        const startedAt = Date.now();
        let why: ClientSetupFailure | undefined;
        stands.set(key, { client, step: "working", startedAt });
        let ok = false;
        try {
          ok = await clients.install(client, (step, failure) => {
            if (failure) why = failure;
            else stands.set(key, { client, step, startedAt });
          });
        } catch {
          ok = false;
        }
        const ended: SetupStands = ok
          ? { client, step: "ready" }
          : { client, step: "failed", why: why ?? "install" };
        stands.set(key, { ...ended, startedAt, endedAt: Date.now() });
        setupNotice(clientSetupNotice({ ...ended, running: 0 }));
        if (tasks.get(id)?.status === "active") finishSetup(tasks, id, ok);
        return ok;
      })().finally(() => running.delete(key));
      running.set(key, run);
      return run;
    },
  };
}
