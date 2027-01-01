import { describe, expect, it } from "vitest";
import { projectFilesPage } from "./ProjectFilesLink";

/**
 * Learn more, beside a setting or an automation that comes from a
 * repository's `.heygm` folder, opens the docs site's Project files page
 * at the section that explains it, in the person's language (the ask: "do we
 * not have any documentation that explains to users how to use the shared
 * config files in .heygm?").
 */

describe("the project files Learn more link", () => {
  it("names the page in the person's language", () => {
    expect(projectFilesPage("settings", "en")).toBe(
      "https://docs.heygm.invalid/project-files/#settings",
    );
    expect(projectFilesPage("automations", "fr")).toBe(
      "https://docs.heygm.invalid/fr/project-files/#automations",
    );
  });
});
