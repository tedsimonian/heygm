import { describe, expect, it } from "vitest";
import { ownComputerName } from "./computerName";

describe("this computer's own name", () => {
  it("takes a development run's stand-in", async () => {
    expect(
      await ownComputerName({ packaged: false, env: { HEYGM_DEVICE_NAME: "Newer Mac" } }),
    ).toBe("Newer Mac");
  });
});
