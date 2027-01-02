import { execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SH_PATH } from "./programName";
import { scratchDir } from "./scratchDirs";

/**
 * A program HeyGM starts by its path, standing in for an installed one. A Mac
 * or Linux starts a script by its first line; Windows starts only a real
 * program, so there a script is given one, built once per test process by the
 * C# compiler every Windows carries with its .NET Framework.
 */

/**
 * Starts the command line its own `.command` file holds, with the words it
 * was given after it, on its own input and output. Both are in one job, so
 * ending this program ends the script it started, as ending a script does.
 */
const LAUNCHER_SOURCE = `
using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;

static class Launcher {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  struct Startup {
    public int size; public string reserved; public string desktop; public string title;
    public int x, y, width, height, columns, rows, fill, flags;
    public short show, reservedSize; public IntPtr reservedBytes, input, output, error;
  }
  [StructLayout(LayoutKind.Sequential)]
  struct Started { public IntPtr process, thread; public int processId, threadId; }
  [StructLayout(LayoutKind.Sequential)]
  struct Limits {
    public long processTime, jobTime; public uint flags; public UIntPtr least, most;
    public uint active; public UIntPtr affinity; public uint priority, scheduling;
    public ulong a, b, c, d, e, f; public UIntPtr g, h, i, j;
  }
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern IntPtr GetCommandLineW();
  [DllImport("kernel32")] static extern IntPtr GetStdHandle(int which);
  [DllImport("kernel32")] static extern bool SetHandleInformation(IntPtr handle, int mask, int flags);
  [DllImport("kernel32")] static extern IntPtr GetCurrentProcess();
  [DllImport("kernel32", CharSet = CharSet.Unicode)] static extern IntPtr CreateJobObjectW(IntPtr security, string name);
  [DllImport("kernel32")] static extern bool SetInformationJobObject(IntPtr job, int kind, ref Limits limits, int size);
  [DllImport("kernel32")] static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);
  [DllImport("kernel32", CharSet = CharSet.Unicode, SetLastError = true)]
  static extern bool CreateProcessW(string program, StringBuilder line, IntPtr a, IntPtr b, bool inherit,
    int flags, IntPtr environment, string folder, ref Startup startup, out Started started);
  [DllImport("kernel32")] static extern uint WaitForSingleObject(IntPtr handle, uint ms);
  [DllImport("kernel32")] static extern bool GetExitCodeProcess(IntPtr process, out uint code);

  static int Main() {
    string line = Marshal.PtrToStringUni(GetCommandLineW());
    int end = line.StartsWith("\\"") ? line.IndexOf('"', 1) + 1 : line.IndexOf(' ');
    string rest = end <= 0 ? "" : line.Substring(end);
    string command = File.ReadAllText(System.Reflection.Assembly.GetEntryAssembly().Location + ".command");

    IntPtr job = CreateJobObjectW(IntPtr.Zero, null);
    Limits limits = new Limits();
    limits.flags = 0x2000;
    SetInformationJobObject(job, 9, ref limits, Marshal.SizeOf(typeof(Limits)));
    AssignProcessToJobObject(job, GetCurrentProcess());

    Startup startup = new Startup();
    startup.size = Marshal.SizeOf(typeof(Startup));
    startup.flags = 0x100;
    startup.input = GetStdHandle(-10);
    startup.output = GetStdHandle(-11);
    startup.error = GetStdHandle(-12);
    foreach (IntPtr handle in new IntPtr[] { startup.input, startup.output, startup.error })
      SetHandleInformation(handle, 1, 1);
    Started started;
    if (!CreateProcessW(null, new StringBuilder(command + rest), IntPtr.Zero, IntPtr.Zero, true,
        0, IntPtr.Zero, null, ref startup, out started)) {
      Console.Error.WriteLine("could not start " + command + ": " + Marshal.GetLastWin32Error());
      return 127;
    }
    WaitForSingleObject(started.process, 0xffffffff);
    uint code;
    GetExitCodeProcess(started.process, out code);
    return unchecked((int)code);
  }
}
`;

const BUILT_KEY = Symbol.for("heygm.tests.windowsLauncher");
const holder = globalThis as { [BUILT_KEY]?: string };

function windowsLauncher(): string {
  if (holder[BUILT_KEY]) return holder[BUILT_KEY];
  const dir = scratchDir("heygm-windows-launcher-");
  const source = join(dir, "launcher.cs");
  const built = join(dir, "launcher.exe");
  writeFileSync(source, LAUNCHER_SOURCE);
  const compiler = join(
    process.env.SystemRoot ?? "C:\\Windows",
    "Microsoft.NET",
    "Framework64",
    "v4.0.30319",
    "csc.exe",
  );
  execFileSync(compiler, ["/nologo", "/target:exe", `/out:${built}`, source], {
    stdio: "pipe",
    windowsHide: true,
  });
  holder[BUILT_KEY] = built;
  return built;
}

/**
 * Makes the program `path` that runs `command` with its own words after
 * those, on Windows, and answers the path to start it by, which ends in
 * `.exe` there.
 */
export function windowsProgram(path: string, command: readonly string[]): string {
  const program = path.endsWith(".exe") ? path : `${path}.exe`;
  mkdirSync(dirname(program), { recursive: true });
  writeFileSync(
    `${program}.command`,
    command.map((word) => `"${word.replaceAll('"', '\\"')}"`).join(" "),
  );
  copyFileSync(windowsLauncher(), program);
  return program;
}

/** The path that starts a Node script with a first line of its own: itself, or its program on Windows. */
export function startableScript(script: string): string {
  return process.platform === "win32"
    ? windowsProgram(script.replace(/\.[cm]?js$/, ""), [process.execPath, script])
    : script;
}

/** The path that starts a shell script by its first line: itself, or its program on Windows. */
export function shellProgram(script: string): string {
  return process.platform === "win32" ? windowsProgram(script, [SH_PATH, script]) : script;
}
