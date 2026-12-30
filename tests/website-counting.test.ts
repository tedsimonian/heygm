import { describe, expect, it } from "vitest";
import { settings } from "../website/src/counting/index.mjs";
import { linkName, pageOf } from "../website/src/counting/names.mjs";

const site = {
  ...settings({ POSTHOG_TOKEN: " phc_example ", POSTHOG_REGION: "EU" })!,
  site: "https://heygm.dev",
  base: "",
  repoUrl: "https://github.com/tedsimonian/heygm",
  coffeeUrl: "https://buymeacoffee.com/tedsimonian",
  downloads: { windows: "https://example.com/HeyGM.exe", linux: "" },
  locales: ["fr"],
};
const name = (url: string, from = { page: "/", step: false }) => linkName(new URL(url), from, site);

describe("the website's visitor numbers", () => {
  it("stay off without a token", () => {
    expect(settings({})).toBeUndefined();
    expect(settings({ POSTHOG_TOKEN: "", POSTHOG_REGION: "us" })).toBeUndefined();
  });

  it("go to the region of the project", () => {
    expect(site).toMatchObject({ token: "phc_example", host: "https://eu.i.posthog.com" });
    expect(() => settings({ POSTHOG_TOKEN: "phc_example", POSTHOG_REGION: "" })).toThrow(
      "us or eu",
    );
  });

  it("refuse a private key, because the page shows it to everybody", () => {
    expect(() => settings({ POSTHOG_TOKEN: "phx_secret", POSTHOG_REGION: "us" })).toThrow(
      "project token",
    );
  });

  it("count a page once for all its languages", () => {
    expect(pageOf("/fr/start/install/", site)).toBe("/start/install/");
    expect(pageOf("/fr/", site)).toBe("/");
    expect(pageOf("/start/install/", site)).toBe("/start/install/");
    expect(pageOf("/heygm/fr/learn/", { base: "/heygm", locales: ["fr"] })).toBe("/learn/");
  });

  it("name the links that matter", () => {
    expect(name("https://heygm.dev/fr/start/what-it-is/")).toBe("View the docs");
    expect(name("https://heygm.dev/start/what-it-is/", { page: "/learn/", step: false })).toBe(
      "Page: /start/what-it-is/",
    );
    expect(
      name("https://heygm.dev/fr/features/roadmap/#4-construire", { page: "/", step: true }),
    ).toBe("Roadmap step 4");
    expect(name("https://github.com/tedsimonian/heygm")).toBe("View the code");
    expect(name("https://buymeacoffee.com/tedsimonian")).toBe("Support");
    expect(name("https://example.com/HeyGM.exe")).toBe("Download for windows");
    expect(name("https://posthog.com/docs")).toBe("Outside: posthog.com");
  });
});
