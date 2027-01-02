import { describe, expect, it } from "vitest";
import { HISTORY, oldNamesIn, oldNamesInPath } from "../scripts/old-names";

const names = (text: string, file = "src/core/x.ts") =>
  oldNamesIn(file, text).map(({ name }) => name);

describe("the old names' check", () => {
  it("names each old name with its line and what to write instead", () => {
    expect(oldNamesIn("src/core/x.ts", "first\nconst a = crewmates;\n")).toEqual([
      { file: "src/core/x.ts", line: 2, name: "crewmates", write: "a helper" },
    ]);
    expect(names("firstmateSeat, the First Mate, FIRSTMATE_CARD")).toEqual([
      "firstmate",
      "First Mate",
      "FIRSTMATE",
    ]);
    expect(
      names("crew crewed CREW_SIZE crewLabels taskCrew captainAsks a mate's settingsMate"),
    ).toEqual(["crew", "crewed", "CREW", "crew", "Crew", "captain", "mate", "Mate"]);
    expect(
      names('INF-1887 on("inf:cards"); <i data-fm-action="a">; fm-card fmEvent FM_OP'),
    ).toEqual(["INF-1887", "inf:", "fm-", "fm-", "fm", "FM_OP"]);
  });

  it("lets HeyGM's own names and longer words pass", () => {
    expect(
      names(
        "window.gm gm:cards data-gm-action a corkscrew, screws, a team mate, a teammate, animate, FM_CELESTA",
      ),
    ).toEqual([]);
  });

  it("reads a file's own path too", () => {
    expect(oldNamesInPath("src/core/crewLabels.ts").map(({ name }) => name)).toEqual(["crew"]);
  });

  it("leaves credits and what was published alone", () => {
    for (const file of ["NOTICE", "LICENSE", "CHANGELOG.md", "release-notes/archive.json"])
      expect(names("the crew", file)).toEqual([]);
    expect(HISTORY.test("src/NOTICE")).toBe(false);
  });

  it("lets a file that opens older work name what it reads, and nothing else", () => {
    const tested = "src/shared/codeNames.test.ts";
    expect(names('<i data-inf-demo="a">', tested)).toEqual([]);
    expect(names('<i data-inf-demo="a">')).toEqual(["inf-"]);
    expect(names("the crew", tested)).toEqual(["crew"]);
  });
});
