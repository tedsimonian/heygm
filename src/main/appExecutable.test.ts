import { describe, expect, it } from "vitest";
import { appExecutable } from "./appExecutable";

describe("the app's own program", () => {
  it("reads a Mac app's background file as the main executable beside it", () => {
    expect(appExecutable("/Applications/HeyGM.app/Contents/MacOS/HeyGM Background", "darwin")).toBe(
      "/Applications/HeyGM.app/Contents/MacOS/HeyGM",
    );
    expect(
      appExecutable(
        "/Users/a/Applications/HeyGM Dev.app/Contents/MacOS/HeyGM Dev Background",
        "darwin",
      ),
    ).toBe("/Users/a/Applications/HeyGM Dev.app/Contents/MacOS/HeyGM Dev");
  });

  it("leaves every other program as it is", () => {
    for (const [execPath, platform] of [
      ["/Applications/HeyGM.app/Contents/MacOS/HeyGM", "darwin"],
      ["/Applications/HeyGM.app/Contents/MacOS/HeyGM Background", "linux"],
      ["/opt/HeyGM Background", "darwin"],
      ["/Applications/HeyGM.app/Contents/MacOS/ Background", "darwin"],
      ["C:\\Program Files\\HeyGM\\HeyGM.exe", "win32"],
    ] as const)
      expect(appExecutable(execPath, platform)).toBe(execPath);
  });
});
