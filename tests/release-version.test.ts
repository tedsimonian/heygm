import { describe, expect, it } from "vitest";
import {
  bumpOf,
  changelogSection,
  nextVersion,
  releaseBody,
  sectionOf,
} from "../scripts/release-version";
import type { Bump, EntryKind, NoteEntry, NoteFile } from "../src/core/releaseNotes/catalog";

const next = (released: string[], bumps: Bump[], current = "0.1.30") =>
  nextVersion({ released, bumps, current });
const entry = (kind: EntryKind, title: string, body?: string) =>
  ({ id: title, kind, title, body }) as NoteEntry;

describe("the next version", () => {
  it("raises the last version by the biggest change since it", () => {
    expect(next([], ["patch"])).toBe("0.1.31");
    expect(next(["0.2.0"], ["patch"])).toBe("0.2.1");
    expect(next(["0.2.0", "0.2.10", "0.2.9"], ["patch"])).toBe("0.2.11");
    expect(next(["0.2.1"], ["patch", "minor"])).toBe("0.3.0");
  });

  it("follows the versions with a beta tag with the plain one they led to", () => {
    const betas = ["0.2.0-beta.9", "0.2.0-beta.22"];
    expect(next(betas, ["patch"], "0.2.0-beta.9")).toBe("0.2.0");
    expect(next(betas, ["major"], "0.2.0-beta.9")).toBe("0.2.0");
    expect(next([...betas, "0.2.0"], ["patch"], "0.2.0-beta.9")).toBe("0.2.1");
  });

  it("never reaches 1.0 by itself", () => {
    expect(next(["0.2.3"], ["major"])).toBe("0.3.0");
    expect(next(["0.99.0"], ["major"])).toBe("0.100.0");
    expect(next(["1.2.3"], ["major"])).toBe("2.0.0");
  });

  it("goes by the kind of change for a file from before files named a size", () => {
    const file = (kind: EntryKind, bump?: Bump) =>
      ({ entries: [entry(kind, "x")], bump }) as NoteFile;
    expect(bumpOf(file("feature"))).toBe("minor");
    expect(bumpOf(file("fix"))).toBe("patch");
    expect(bumpOf(file("fix", "major"))).toBe("major");
  });
});

describe("the notes", () => {
  it("puts what is new first and reads one version's section back", () => {
    const section = changelogSection("0.2.0-beta.2", "2026-12-28", [
      entry("fix", "Saving works", "Your game saves again."),
      entry("feature", "A new board"),
    ]);
    expect(section).toBe(
      "## 0.2.0-beta.2 (2026-12-28)\n\n### New\n\n- **A new board**\n\n### Fixed\n\n- **Saving works**: Your game saves again.\n",
    );
    const changelog = `# What's new\n\n${section}\n${changelogSection("0.2.0-beta.1", "2026-12-27", [])}`;
    expect(sectionOf(changelog, "0.2.0-beta.2")).not.toContain("Small work");
    expect(sectionOf(changelog, "0.2.0-beta.1")).toBe(
      "Small work behind the scenes. Nothing you use looks or works differently.",
    );
    expect(() => sectionOf(changelog, "0.2.0-beta.20")).toThrow("no section");
  });

  it("names the downloads, then what is new", () => {
    const body = releaseBody({
      version: "0.2.0",
      downloadBase: "https://x.example/",
      section: "Words",
      installers: true,
    });
    expect(body).toMatch(/^## Download\n/);
    expect(body).toContain("(https://x.example/v0.2.0/HeyGM-0.2.0-windows-x64-setup.exe)");
    expect(body).toMatch(/\n\n## What's new\n\nWords\n$/);
  });

  it("holds only what is new when there are no installers", () => {
    const body = releaseBody({
      version: "0.2.0",
      downloadBase: "https://x.example/",
      section: "Words",
      installers: false,
    });
    expect(body).toBe("## What's new\n\nWords\n");
  });
});
