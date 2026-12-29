import { describe, expect, it } from "vitest";
import { registerBuiltinPlugin } from "../plugins/builtin";
import { pluginHost } from "../plugins/host";
import { settingsPlaceWords } from "./placeWords";

// Outside request #385: a card's Open Settings button said nothing of where the
// setting it asked for lives, so its label on rest and focus names the place.
describe("a card's Settings button names its place", () => {
  it("names the section and the row the shared list holds, the section alone otherwise, and nothing for a button with no section of its own", () => {
    const remove = registerBuiltinPlugin(pluginHost);
    try {
      expect(
        settingsPlaceWords({
          effect: { kind: "open", target: "settings", section: "integrations", item: "inbox" },
        }),
      ).toBe("Settings › Games and tools › HeyGM command");
      expect(
        settingsPlaceWords({
          effect: { kind: "open", target: "settings", section: "general", item: "start-at-login" },
        }),
      ).toBe("Settings › Basics › Start with my computer");
      // A section's own item, such as a project's id, names the page.
      expect(
        settingsPlaceWords({
          effect: { kind: "open", target: "projects", section: "projects", item: "meter" },
        }),
      ).toBe("Settings › Your games");
      expect(settingsPlaceWords({ effect: { kind: "open", target: "subscriptions" } })).toBe(
        "Settings › AI accounts",
      );
      expect(settingsPlaceWords({ effect: { kind: "open", target: "settings" } })).toBeUndefined();
      expect(
        settingsPlaceWords({ effect: { kind: "open", target: "projects", folder: true } }),
      ).toBeUndefined();
      expect(settingsPlaceWords({ effect: { kind: "open", target: "wrapped" } })).toBeUndefined();
      expect(settingsPlaceWords({})).toBeUndefined();
    } finally {
      remove();
    }
  });
});
