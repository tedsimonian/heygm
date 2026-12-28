import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { playtestPlanSchema } from "@shared/playtest";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { framesShown, keyReport, layersOf, screenPicture } from "./androidGame";
import { whyClosed } from "./androidPhone";
import { findAndroidSdk } from "./androidSdk";

const GAME = "dev.heygm.catchdrops";

/** Two pixels, red and blue, as `screencap` gives them. */
function raw(head: number, format = 1): Buffer {
  const start = Buffer.alloc(head);
  start.writeUInt32LE(2, 0);
  start.writeUInt32LE(1, 4);
  start.writeUInt32LE(format, 8);
  return Buffer.concat([start, Buffer.from([255, 0, 0, 255, 0, 0, 255, 255])]);
}

describe("what the phone answers", () => {
  it("reads a picture from older and newer phones, and refuses what it cannot read", () => {
    for (const head of [12, 16])
      expect(screenPicture(raw(head))).toEqual({
        width: 2,
        height: 1,
        rgb: Buffer.from([255, 0, 0, 0, 0, 255]),
      });
    expect(() => screenPicture(Buffer.alloc(0))).toThrow("no picture");
    expect(() => screenPicture(raw(16, 4))).toThrow("cannot read");
    expect(() => screenPicture(raw(16).subarray(0, 18))).toThrow("cannot read");
  });

  it("finds the game's own layers and no other's, on newer and older phones", () => {
    // Printed by a real Android 15 emulator.
    const list = `RequestedLayerState{Leaf:36:36#40 parentId=41 z=2}
RequestedLayerState{Background for SurfaceView[${GAME}/${GAME}.Game]#115 parentId=113 relativeParentId=109 z=-2147483648}
RequestedLayerState{SurfaceView[${GAME}/${GAME}.Game](BLAST)#114 parentId=113}
RequestedLayerState{Surface(name=a612714 ${GAME}/${GAME}.Game)/@0x299a9d - animation-leash of starting_reveal#116}
RequestedLayerState{4e0410f StatusBar#75 parentId=110}
RequestedLayerState{${GAME}/${GAME}.Game#109 parentId=107}
RequestedLayerState{Bounds for - ${GAME}/${GAME}.Game#112 parentId=109}
RequestedLayerState{ActivityRecord{cb5a09f u0 ${GAME}/.Game#96 parentId=95}
RequestedLayerState{f78fa3e ActivityRecordInputSink ${GAME}/.Game#100 parentId=96 z=-2147483648}`;
    expect(layersOf(list, GAME)).toEqual([
      `SurfaceView[${GAME}/${GAME}.Game](BLAST)#114`,
      `${GAME}/${GAME}.Game#109`,
    ]);
    expect(layersOf(`StatusBar#0\r\nSurfaceView - ${GAME}/${GAME}.Game#0\r\n`, GAME)).toEqual([
      `SurfaceView - ${GAME}/${GAME}.Game#0`,
    ]);
  });

  it("holds keys as a keyboard does", () => {
    expect(keyReport(new Set())).toEqual([0, 0, 0, 0, 0, 0, 0, 0]);
    expect(keyReport(new Set(["ArrowLeft", "Shift", "Control"]))).toEqual([
      3, 0, 80, 0, 0, 0, 0, 0,
    ]);
    expect(keyReport(new Set(["a", "z", "1", "9", "0"]))).toEqual([0, 0, 4, 29, 30, 38, 39, 0]);
  });

  it("counts only the frames that reached the screen", () => {
    const latency = `16666666
0\t0\t0
45752730209\t45769396875\t45760000000
45769396875\t9223372036854775807\t45776000000

`;
    expect(framesShown(latency)).toEqual([45769.396875]);
  });
});

describe("the person's own Android tools", () => {
  const put = (folder: string, ...files: string[]) => {
    for (const file of files) {
      mkdirSync(join(folder, file, ".."), { recursive: true });
      writeFileSync(join(folder, file), "", { mode: 0o755 });
    }
  };

  it("are found where Android Studio puts them, or where the person said", async () => {
    const home = scratchDir("heygm-android-");
    const usual = join(home, "Android", "Sdk");
    expect(await findAndroidSdk({ HOME: home }, "linux")).toBeNull();
    put(usual, "platform-tools/adb");
    // Without the emulator there is no phone to test on.
    expect(await findAndroidSdk({ HOME: home }, "linux")).toBeNull();
    put(usual, "emulator/emulator");
    expect((await findAndroidSdk({ HOME: home }, "linux"))?.folder).toBe(usual);
    const own = join(home, "own");
    put(own, "platform-tools/adb", "emulator/emulator");
    const env = { HOME: home, ANDROID_HOME: own };
    expect((await findAndroidSdk(env, "linux"))?.folder).toBe(own);
    put(usual, "platform-tools/adb.exe", "emulator/emulator.exe");
    expect((await findAndroidSdk({ LOCALAPPDATA: home }, "win32"))?.folder).toBe(usual);
  });
});

describe("an emulator that closed", () => {
  it("says to close the phone the person has open, or gives the emulator's own reason", () => {
    // Printed by the real emulator, version 37.
    const open =
      "ERROR        | Another emulator instance is running. Please close it or run all emulators with -read-only flag.";
    expect(whyClosed(["INFO         | Boot", open])).toContain("already open on this computer");
    expect(whyClosed(["ERROR        | Not enough space", "INFO | bye"])).toBe(
      "The Android emulator closed. Not enough space",
    );
  });
});

describe("an Android game's plan", () => {
  const plan = (more: object) =>
    playtestPlanSchema.safeParse({
      name: "Catch",
      target: "android",
      start: { apk: "build/game.apk", package: GAME },
      seed: null,
      steps: [{ forMs: 500, picture: "start" }],
      ...more,
    });

  it("names an APK and its package, and no key that closes it", () => {
    expect(plan({}).success).toBe(true);
    for (const [more, why] of [
      [{ start: { program: "build/game" } }, "starts from an apk"],
      [{ target: "linux" }, "starts a program"],
      [{ target: "web" }, "folder and a page"],
      [{ quitKey: "Escape" }, "no quitKey"],
    ] as const)
      expect(JSON.stringify(plan(more).error?.issues)).toContain(why);
    // The name goes into a command line inside the phone.
    expect(plan({ start: { apk: "a.apk", package: "a.b; reboot" } }).success).toBe(false);
  });
});
