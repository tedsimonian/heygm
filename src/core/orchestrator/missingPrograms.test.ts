import { chmodSync, mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { missingPrograms, missingProgramsLine } from "./missingPrograms";

function folder(path: string, ...programs: string[]): string {
  const dir = join(scratchDir("heygm-programs-"), path);
  mkdirSync(dir, { recursive: true });
  for (const program of programs) {
    writeFileSync(join(dir, program), "");
    chmodSync(join(dir, program), 0o755);
  }
  return dir;
}

describe("programs a computer lacks", () => {
  it.skipIf(process.platform === "win32")(
    "names what is not on the search path, and nothing when all is there",
    async () => {
      const PATH = folder("bin", "node");
      expect(await missingPrograms({ PATH }, "linux")).toEqual(["Python"]);
      expect(missingProgramsLine(["Python"])).toContain("has no Python:");
      const all = `${PATH}:${folder("more", "python3")}`;
      expect(await missingPrograms({ PATH: all }, "linux")).toEqual([]);
      expect(missingProgramsLine([])).toBeUndefined();
    },
  );

  it("does not take Windows' opener of its store for Python", async () => {
    // A Windows path list on any computer that runs this test.
    const store = folder(join("Microsoft", "WindowsApps"), "python.exe", "python3.exe");
    const env = { PATH: `${folder("nodejs", "node.exe")};${store}`, PATHEXT: ".EXE" };
    expect(await missingPrograms(env, "win32")).toEqual(["Python"]);
    const installed = async () => ["PythonSoftwareFoundation.Python.3.13_qbz5n2kfra8p0"];
    expect(await missingPrograms(env, "win32", installed)).toEqual([]);
  });
});
