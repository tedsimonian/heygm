import type { GmsView } from "@shared/gms";
import * as m from "@shared/i18n/messages.generated";
import { describe, expect, it } from "vitest";
import { gmSearchRows } from "./gmSearchRows";

// The approved plan for outside request #341: a kept GM that turned off this computer's
// Can control your GM is listed "with no way to switch to it" (docs/view.md, "Whether each answers").
describe("command search's GMs", () => {
  it("refuses showing a GM that cannot be controlled from here, and says why", () => {
    const view: GmsView = {
      shown: "own",
      rows: [
        {
          id: "own",
          name: "Mac mini",
          own: true,
          reach: "shown",
          runsWork: false,
          listedAsWork: false,
        },
        {
          id: "pro",
          name: "MacBook Pro",
          own: false,
          reach: "cannot-control",
          runsWork: true,
          listedAsWork: false,
        },
      ],
      joinsByAddress: true,
      keeps: true,
    };
    expect(gmSearchRows(view, "MacBook Pro")).toEqual([
      {
        gmId: "pro",
        label: m.commandGmsShow({ name: "MacBook Pro" }),
        context: m.devicesGmsCannotControl(),
        refusal: m.refuseGmCannotControl(),
      },
    ]);
  });
});
