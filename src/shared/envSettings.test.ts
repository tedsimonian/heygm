import { describe, expect, it } from "vitest";
import { settingFrom } from "./envSettings";

describe("settings an environment variable names", () => {
  it("reads HeyGM's name, a deliberately empty value too", () => {
    expect(settingFrom({ HEYGM_TELEMETRY: "1" }, "TELEMETRY")).toBe("1");
    expect(settingFrom({ HEYGM_URL: "" }, "URL")).toBe("");
    expect(settingFrom({}, "TELEMETRY")).toBeUndefined();
  });
});
