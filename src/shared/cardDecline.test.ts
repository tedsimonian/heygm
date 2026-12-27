import { describe, expect, it } from "vitest";
import { appDeclineOf } from "./cardDecline";
import { DECLINE_LABEL, NEW_CHOICES_LABEL } from "./cardLeave";
import type { Card, CardAction } from "./cards";

const card = (...actions: CardAction[]): Pick<Card, "author" | "actions"> => ({
  author: "crewmate",
  actions,
});
const lamp: CardAction = { id: "lamp", label: "Only the lamp", variant: "primary" };
const boat: CardAction = { id: "boat", label: "The boat shed", variant: "secondary" };

describe("the app's way out of a decision", () => {
  it("offers other choices where there were several", () => {
    expect(appDeclineOf(card(lamp, boat))?.label).toBe(NEW_CHOICES_LABEL);
  });

  it("says no where there was one choice, or where a choice runs a step of the app's own", () => {
    expect(appDeclineOf(card(lamp))?.label).toBe(DECLINE_LABEL);
    const step: CardAction = {
      ...boat,
      effect: { kind: "host", op: "defer-required-action", arg: "task" },
    };
    expect(appDeclineOf(card(lamp, step))?.label).toBe(DECLINE_LABEL);
  });

  it("adds nothing beside a choice that already says no", () => {
    expect(appDeclineOf(card(lamp, { ...boat, declines: true }))).toBeUndefined();
  });
});
