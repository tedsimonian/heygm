import { describe, expect, it } from "vitest";
import {
  bumpOf,
  changelogSection,
  nextVersion,
  type Pre,
  releaseBody,
  sectionOf,
} from "../scripts/release-version";
import type { Bump, EntryKind, NoteEntry, NoteFile } from "../src/core/releaseNotes/catalog";

const beta: Pre = { tag: "beta", initialVersion: "0.1.30" };
const next = (released: string[], bumps: Bump[], pre: Pre | null = beta, current = "0.1.30") =>
  nextVersion({ released, bumps, current, pre });
const entry = (kind: EntryKind, title: string, body?: string) =>
  ({ id: title, kind, title, body }) as NoteEntry;

describe("the next version", () => {
  it("counts up the betas of the version they lead to", () => {
    expect(next([], ["minor"])).toBe("0.2.0-beta.1");
    expect(next(["0.2.0-beta.1"], ["minor", "patch"])).toBe("0.2.0-beta.2");
    expect(next(["0.2.0-beta.9", "0.2.0-beta.10"], ["minor"])).toBe("0.2.0-beta.11");
  });

  it("starts a bigger version when a bigger change comes in", () => {
    expect(next(["0.1.31-beta.1", "0.1.31-beta.2"], ["patch", "minor"])).toBe("0.2.0-beta.1");
    expect(next(["0.2.0-beta.4"], ["minor", "major"])).toBe("1.0.0-beta.1");
  });

  it("drops the tag once the beta is over, then raises the official version", () => {
    expect(next(["0.2.0-beta.4"], ["minor"], null, "0.2.0-beta.4")).toBe("0.2.0");
    expect(next(["0.2.0-beta.4", "0.2.0"], ["patch"], null, "0.2.0")).toBe("0.2.1");
    expect(next(["0.2.0"], ["patch", "minor"], null, "0.2.0")).toBe("0.3.0");
    expect(next(["0.2.0"], ["major"], null, "0.2.0")).toBe("1.0.0");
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

  it("calls only an early version a beta", () => {
    const body = (version: string) =>
      releaseBody({
        version,
        downloadBase: "https://x.example/",
        section: "Words",
        installers: true,
      });
    expect(body("0.2.0-beta.1")).toContain("This is a beta");
    expect(body("0.2.0")).not.toContain("beta");
    expect(body("0.2.0")).toContain("(https://x.example/v0.2.0/HeyGM-0.2.0-windows-x64-setup.exe)");
  });

  it("offers no download when there are no installers", () => {
    const body = releaseBody({
      version: "0.2.0-beta.1",
      downloadBase: "https://x.example/",
      section: "Words",
      installers: false,
    });
    expect(body).toContain("## No download yet");
    expect(body).toContain("## What's new\n\nWords");
    expect(body).not.toMatch(/x\.example|Update button|Open Anyway/);
  });
});
