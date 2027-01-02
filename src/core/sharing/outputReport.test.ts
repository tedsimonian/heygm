import * as m from "@shared/i18n/messages.generated";
import type { OutputReportSends } from "@shared/outputReport";
import { describe, expect, it } from "vitest";
import { type OutputReportReads, OutputReports } from "./outputReport";

/**
 * The person's choice "Privately to HeyGM contributors, typed facts
 * only, no words": a report names the kind of model (such as Claude), never a
 * custom connection's own name, and a card the app wrote is no model's words.
 */
function reportsOn(gm: string | null, studio: string | null) {
  const reads: OutputReportReads = {
    card: (cardId) =>
      ({
        "card-studio": { author: "helper" as const, taskId: "HGM-4821" },
        "card-gm": { author: "gm" as const },
        "card-app": { author: "host" as const },
      })[cardId] ?? null,
    taskProvider: () => studio,
    gmProvider: () => gm,
  };
  const sends: OutputReportSends = "yes";
  return new OutputReports({ reportSends: () => sends, sendReport: async () => "sent" }, reads);
}

describe("what a report names as its writer and model", () => {
  it("names the GM's model for its reply and its cards, by the app's own name", () => {
    const reports = reportsOn("anthropic-claude", "openai-codex");
    expect(reports.preview({ place: "reply" })).toEqual({
      place: "reply",
      writer: "gm",
      model: { kind: "named", name: "Claude" },
      sends: "yes",
    });
    expect(reports.preview({ place: "card", cardId: "card-gm" }).model).toEqual({
      kind: "named",
      name: "Claude",
    });
  });

  it("says only custom for a custom connection, and not known for a task with no session", () => {
    expect(
      reportsOn(null, "gm-custom-office-llama").preview({ place: "card", cardId: "card-studio" }),
    ).toEqual({
      place: "card",
      writer: "helper",
      model: { kind: "custom" },
      sends: "yes",
    });
    expect(reportsOn(null, null).preview({ place: "card", cardId: "card-studio" }).model).toEqual({
      kind: "unknown",
    });
  });

  it("refuses a card the app wrote and a card this computer never kept", () => {
    const reports = reportsOn("anthropic-claude", null);
    expect(() => reports.preview({ place: "card", cardId: "card-app" })).toThrow(
      m.settingsSharingReportAppCard(),
    );
    expect(() => reports.preview({ place: "card", cardId: "card-gone" })).toThrow(
      m.settingsSharingReportNoCard(),
    );
  });
});
