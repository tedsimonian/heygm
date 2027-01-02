import { describe, expect, it } from "vitest";
import { workModePlace } from "./place";

/**
 * Where the app keeps its data when it runs work for another Mac
 * (docs/work-mode.md): `work/` in its own folder for its flavor, and only a
 * development run may be isolated elsewhere.
 */

const APP_DATA = "/Users/builder/Library/Application Support";

describe("where the app keeps its data when it runs work", () => {
  it("keeps it in work/ inside the app's own folder for its flavor", () => {
    expect(
      workModePlace({ packaged: true, flavor: "release", appData: APP_DATA, env: {} }),
    ).toEqual({
      packaged: true,
      flavor: "release",
      dataDir: `${APP_DATA}/heygm/work`,
    });
    expect(
      workModePlace({ packaged: true, flavor: "dev", appData: APP_DATA, env: {} }).dataDir,
    ).toBe(`${APP_DATA}/heygm-dev/work`);
    expect(
      workModePlace({ packaged: false, flavor: "dev", appData: APP_DATA, env: {} }).dataDir,
    ).toBe(`${APP_DATA}/heygm-dev/work`);
  });

  it("lets only a development run take its folder from the environment", () => {
    const env = { HEYGM_WORK_MODE_DATA_DIR: " /tmp/run-1 " };
    expect(workModePlace({ packaged: false, flavor: "dev", appData: APP_DATA, env }).dataDir).toBe(
      "/tmp/run-1",
    );
    expect(
      workModePlace({ packaged: true, flavor: "release", appData: APP_DATA, env }).dataDir,
    ).toBe(`${APP_DATA}/heygm/work`);
  });
});
