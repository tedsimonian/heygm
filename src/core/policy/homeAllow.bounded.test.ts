import { expect, it } from "vitest";
import { scratchDir } from "../../../tests/helpers/scratchDirs";
import { answerLocalYes } from "../workMode/cli";
import { createLocalYes } from "./localYes";
import { LocalYesDoorServer } from "./localYesDoor";

// docs/managed-policy.md: a controlling window waits for the person at this computer, never the studio.
it("a terminal allow grants only the named waiting controller and only to a readable non-studio caller", async () => {
  for (const caller of ["person", "studio", "unreadable"])
    for (const count of [1, 2])
      for (const named of ["", "Studio", "Other"]) {
        const folder = scratchDir("heygm-allow-");
        const yes = createLocalYes({ folder, required: () => true, computer: () => "Office" });
        const door = new LocalYesDoorServer({
          folder,
          yes,
          caller: async () =>
            caller === "unreadable"
              ? { status: "unreadable" }
              : { status: "checked", studio: caller === "studio" },
        });
        await door.open();
        try {
          yes.gate({ deviceId: "studio-key", device: "Studio", kind: "control" });
          if (count === 2) yes.gate({ deviceId: "phone-key", device: "Phone", kind: "control" });
          const answer = await answerLocalYes(folder, "home-allow", named);
          const allowed = caller === "person" && (named === "Studio" || (!named && count === 1));
          expect(answer.ok).toBe(allowed);
          expect(yes.holds("studio-key")).toBe(allowed);
          expect(yes.holds("phone-key")).toBe(false);
        } finally {
          door.close();
          yes.stop();
        }
      }
});
