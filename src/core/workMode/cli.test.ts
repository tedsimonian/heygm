import { existsSync, mkdirSync } from "node:fs";
import { join } from "node:path";
import { PassThrough } from "node:stream";
import { OWN_IDENTITY } from "@shared/codeNames";
import { afterEach, describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { JoinedHome } from "../devices/joinedHome";
import { createLocalYes } from "../policy/localYes";
import { LOCAL_YES_STUDIO_REFUSED, LocalYesDoorServer } from "../policy/localYesDoor";
import { serviceLabel } from "./background";
import { type CliContext, runCli } from "./cli";
import { workModeWords } from "./words";

/** The command on a computer with no service manager: its exit code and what it said. */
async function run(dataDir: string, args: string[], held: Partial<CliContext> = {}) {
  const out = new PassThrough();
  let text = "";
  out.on("data", (chunk) => {
    text += String(chunk);
  });
  const code = await runCli(args, {
    version: "0.8.18",
    place: {
      packaged: false,
      flavor: "dev",
      spelling: OWN_IDENTITY,
      dataDir,
      folderSpelling: OWN_IDENTITY,
      move: null,
      retired: false,
    },
    launcher: { executable: "/usr/bin/heygm", args: [] },
    serviceManager: null,
    homeDir: scratchDir("heygm-cli-yes-user-"),
    backgroundEnv: {},
    env: {},
    stdin: new PassThrough(),
    stdout: out,
    stopSignal: () => new Promise(() => {}),
    ...held,
  });
  return { code, text };
}

/**
 * Review an earlier task of an earlier task: a Windows PC's work runs as a
 * Task Scheduler task that starts `work run` every minute whatever its
 * folder holds, where launchd and systemd start it only while a home is
 * joined. After a removal whose `schtasks /Delete` failed, HeyGM
 * started every minute for as long as the person was signed in. A run that
 * finds no home joined takes its task away. schtasks is a stand-in that
 * writes down what it was asked: no test registers a task.
 */
describe("the work's run on a Windows PC with no home joined", () => {
  it("takes its own Task Scheduler task away and ends", async () => {
    const dataDir = join(scratchDir("heygm-cli-work-"), "work");
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const asked: string[][] = [];
    const out = new PassThrough();
    const code = await runCli(["run"], {
      version: "0.8.2",
      place: {
        packaged: false,
        flavor: "dev",
        spelling: OWN_IDENTITY,
        dataDir,
        folderSpelling: OWN_IDENTITY,
        move: null,
        retired: false,
      },
      launcher: { executable: "C:\\Programs\\HeyGM\\HeyGM.exe", args: [] },
      serviceManager: {
        account: "DESKTOP-7Q2\\ada",
        schtasks: async (args) => {
          asked.push([...args]);
          return { ok: true, output: "SUCCESS" };
        },
      },
      homeDir: scratchDir("heygm-cli-work-user-"),
      backgroundEnv: {},
      env: {},
      stdin: new PassThrough(),
      stdout: out,
      stopSignal: () => new Promise(() => {}),
    });
    expect(code).toBe(1);
    expect(asked).toEqual([["/Delete", "/TN", serviceLabel("dev"), "/F"]]);
  });
});

/**
 * The run's own watch on its crash files kept Windows from deleting
 * them, so a removed PC's Task Scheduler task stayed and started the run every
 * minute (docs/crash-file.md). Here the work folder is the real one a removal
 * noted as not finished; Windows' own refusal is crashFile.windows' to show.
 */
describe("a run that finishes a removal", () => {
  it("lets go of its own folder before it deletes any of it, and deletes all of it", async () => {
    const dataDir = join(scratchDir("heygm-cli-removed-"), "work");
    const crashFiles = join(dataDir, "chromium", "Crashpad");
    mkdirSync(crashFiles, { recursive: true, mode: 0o700 });
    mkdirSync(join(dataDir, "accounts"));
    new JoinedHome(dataDir).leave({ name: "MacBook Pro", reason: "removed", at: 0 }, []);
    const there = () => [crashFiles, join(dataDir, "accounts")].map((path) => existsSync(path));
    const asLetGo: boolean[][] = [];
    const { code } = await run(dataDir, ["run"], {
      letGoOfFolder: async () => {
        asLetGo.push(there());
      },
    });
    expect({ code, asLetGo, after: there() }).toEqual({
      code: 0,
      asLetGo: [[true, true]],
      after: [false, false],
    });
  });
});

/**
 * An approved plan: on a computer whose own policy asks for a yes,
 * `work status` names each ask waiting, `work allow` and `work end` answer
 * the running work through its door, and the door refuses a program the
 * studio started. The door is the real one over loopback; the reading of who
 * asked is a stand-in that names the caller the studio's or the person's.
 */
describe("answering the yes at this computer from a terminal", () => {
  async function computer(studio: boolean) {
    const dataDir = join(scratchDir("heygm-cli-yes-"), "work");
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    const yes = createLocalYes({
      folder: dataDir,
      required: () => true,
      computer: () => "Build Mac",
    });
    const door = new LocalYesDoorServer({
      folder: dataDir,
      yes,
      caller: async () => ({ status: "checked", studio }),
    });
    await door.open();
    doors.push(door);
    return { dataDir, yes };
  }
  const doors: LocalYesDoorServer[] = [];
  afterEach(() => {
    for (const door of doors.splice(0)) door.close();
  });

  it("names what waits, allows the only device asking, and ends its yes", async () => {
    const { dataDir, yes } = await computer(false);
    yes.gate({ deviceId: "home-key", device: "Office Mac", kind: "session" });

    expect((await run(dataDir, ["status"])).text).toContain(
      "Office Mac asks for a yes here: Open helper conversations here and give them words.",
    );
    expect(await run(dataDir, ["allow"])).toEqual({
      code: 0,
      text: `${workModeWords.localYesAllowed(["Office Mac"])}\n`,
    });
    expect(yes.holds("home-key")).toBe(true);
    expect((await run(dataDir, ["status"])).text).toContain("Office Mac may drive");
    expect(await run(dataDir, ["end"])).toEqual({
      code: 0,
      text: `${workModeWords.localYesEnded(1)}\n`,
    });
    expect(yes.holds("home-key")).toBe(false);
  });

  it("leaves an update waiting at a plain allow, naming both versions, and allows that one update with --update", async () => {
    const { dataDir, yes } = await computer(false);
    const update = {
      deviceId: "home-key",
      device: "Office Mac",
      kind: "update" as const,
      versions: { from: "0.8.18", to: "0.8.19" },
    };
    yes.gate({ deviceId: "home-key", device: "Office Mac", kind: "session" });
    yes.gate(update);

    const asks = "Office Mac asks for a yes here: Update HeyGM here from 0.8.18 to 0.8.19.";
    const plain = await run(dataDir, ["allow"]);
    expect(plain.code).toBe(0);
    expect(plain.text.split("\n")).toEqual([
      workModeWords.localYesAllowed(["Office Mac"]),
      expect.stringContaining(asks),
      workModeWords.localYesUpdateHow,
      "",
    ]);
    expect(yes.holds("home-key")).toBe(true);
    // The device's yes does not cover its update, which still waits.
    expect(yes.gate(update)).toMatchObject({ allowed: false, refusal: { state: "waiting" } });

    const again = await run(dataDir, ["allow"]);
    expect(again.code).toBe(1);
    expect(again.text).toContain(asks);

    expect(await run(dataDir, ["allow", "--update", "Office Mac"])).toEqual({
      code: 0,
      text: "Allowed Office Mac to update HeyGM here from 0.8.18 to 0.8.19, this once.\n",
    });
    expect(yes.gate(update)).toEqual({ allowed: true });
    expect(yes.gate(update)).toMatchObject({ allowed: false });
  });

  it("refuses a program the studio started, changing nothing", async () => {
    const { dataDir, yes } = await computer(true);
    yes.gate({ deviceId: "home-key", device: "Office Mac", kind: "session" });

    const answered = await run(dataDir, ["allow", "Office Mac"]);
    expect(answered).toEqual({ code: 1, text: `${LOCAL_YES_STUDIO_REFUSED}\n` });
    expect(yes.holds("home-key")).toBe(false);
    expect(yes.state().asks).toHaveLength(1);
  });

  it("says so when no work runs here", async () => {
    const dataDir = join(scratchDir("heygm-cli-yes-"), "work");
    mkdirSync(dataDir, { recursive: true, mode: 0o700 });
    expect(await run(dataDir, ["allow"])).toEqual({
      code: 1,
      text: `${workModeWords.localYesNoRun.join("\n")}\n`,
    });
  });
});
