import { describe, expect, it } from "vitest";
import { publicBuildsUrl, releaseSource, releaseSourceFor } from "./releaseSource";

const github = {
  repository: "someone/game",
  downloadBase: "https://github.com/someone/game/releases/download/",
  feedUrl: "https://raw.githubusercontent.com/someone/game/update-feed/",
};

describe("where installed copies look for a new version", () => {
  it("is this project's own GitHub, which counts no copies", () => {
    expect(releaseSource.releasesUrl).toBe(
      `https://github.com/${releaseSource.repository}/releases`,
    );
    expect(releaseSource.downloadBase).toBe(`${releaseSource.releasesUrl}/download/`);
    expect(publicBuildsUrl).toBe(`${releaseSource.feedUrl}heygm-builds.json`);
    expect(releaseSource.countsCopies).toBe(false);
  });

  it("opens the version's own page, or the one page a source names", () => {
    expect(releaseSourceFor(github).releaseUrl("0.2.0-beta.1")).toBe(
      "https://github.com/someone/game/releases/tag/v0.2.0-beta.1",
    );
    const page = "https://example.com/downloads";
    expect(releaseSourceFor({ ...github, releasePage: page }).releaseUrl("0.2.0")).toBe(page);
  });

  it("refuses an address that is not a plain https folder", () => {
    for (const feedUrl of [
      "http://example.com/",
      "https://example.com/feed",
      "https://name:word@example.com/",
      "https://example.com/?x=1",
    ])
      expect(() => releaseSourceFor({ ...github, feedUrl }), feedUrl).toThrow();
    expect(() => releaseSourceFor({ ...github, repository: "someone" })).toThrow();
  });
});
