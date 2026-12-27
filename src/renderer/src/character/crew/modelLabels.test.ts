import { expect, it } from "vitest";
import { CREW_MODEL_LABEL, crewNameWidth } from "./modelLabels";

it("caps a name in screen pixels and narrows it at the scene's edge", () => {
  expect(crewNameWidth({ x: 0 }, 0.75, 280)).toBe(CREW_MODEL_LABEL.maxWidthPx);
  expect(crewNameWidth({ x: 240 }, 0.75, 280)).toBe(44);
  expect(crewNameWidth({ x: -240 }, 0.75, 280)).toBe(44);
  expect(crewNameWidth({ x: 300 }, 0.75, 280)).toBe(1);
});
