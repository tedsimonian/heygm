import { inLanguage } from "@shared/i18n/current";
import { describe, expect, it } from "vitest";
import { automationRunbookName, automationRunbookNote } from "./automationWords";

/**
 * The runbook a rule comes with, as Settings, Automation names it (an earlier task's
 * review, builtin-runbook-name-untranslated): a built-in's name in the app's
 * words, as the Guides page shows it, and a person's own runbook as they
 * named it. The views are what the host sends for the Heartbeat runbook's
 * rule and for a personal copy of it.
 */
describe("the runbook a rule comes with, in Settings, GM and helpers", () => {
  const builtin = { id: "heartbeat", name: "Heartbeat", brought: true, builtin: true } as const;
  const copy = { id: "heartbeat", name: "Mein Herzschlag", brought: true } as const;

  it("names a built-in in the person's language", () => {
    expect(inLanguage("de", () => automationRunbookName(builtin))).toBe("Herzschlag");
    expect(inLanguage("de", () => automationRunbookNote(builtin))).toBe(
      "Gehört zum Leitfaden Herzschlag. Um sie zu ändern oder zu entfernen, schalte den Leitfaden unter Einstellungen, GM und Helfer aus.",
    );
  });

  it("names a personal copy as its author did", () => {
    expect(inLanguage("de", () => automationRunbookName(copy))).toBe("Mein Herzschlag");
  });
});
