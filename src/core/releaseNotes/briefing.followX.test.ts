import { describe, expect, it, vi } from "vitest";
import { inLanguage } from "../../shared/i18n/current";
import { wordSaidMarks } from "../../shared/i18n/said";
import { renderNote } from "./briefing";
import { selectEntries } from "./select";
import { catalogFor, ENTRIES, RELEASES } from "./testCatalog";

vi.mock("../../shared/releaseTracking", async (original) => ({
  ...(await original<typeof import("../../shared/releaseTracking")>()),
  X_PAGE_URL: "https://heygm.invalid/news",
}));

const note = (from: string, to: string, extra: { delivered?: string[]; catalog?: null } = {}) =>
  renderNote({
    mode: "upgrade",
    from,
    to,
    selection: selectEntries({
      catalog: extra.catalog === null ? null : catalogFor(to, RELEASES, ENTRIES),
      from,
      to,
      delivered: new Set(extra.delivered),
      unresolved: [],
      mode: "upgrade",
    }),
  });

const text = (html: string) => html.replace(/<[^>]+>/g, "").trim();

/** The closing line the person chose on an earlier task: a note that lists changes ends by pointing at the project's account on X, once `X_PAGE_URL` names one. */
describe("the line about the account on X", () => {
  it("links only the account's handle, the words around it in the reader's language", () => {
    const { body } = note("0.1.25", "0.1.27");
    const line =
      /<p>(<span data-gm-said[^>]*>[^<]*<\/span>)<a href="([^"]*)">([^<]*)<\/a>(<span data-gm-said[^>]*>[^<]*<\/span>)<\/p>$/.exec(
        body,
      );
    expect(line?.[2]).toBe("https://heygm.invalid/news");
    expect(line?.[3]).toBe("@heygm");
    const german = inLanguage("de", () => wordSaidMarks(line?.[0] ?? ""));
    expect(text(german)).toBe(
      "HeyGM ist auf X: Folge @heygm für Neuigkeiten zwischen den Releases.",
    );
  });

  it("is left out of a note with nothing new and one whose notes could not be read", () => {
    const nothingNew = note("0.1.25", "0.1.27", {
      delivered: ["change-b", "change-c", "change-d"],
    });
    expect(nothingNew.body).not.toContain("@heygm");
    expect(note("0.1.25", "0.1.27", { catalog: null }).body).not.toContain("@heygm");
  });
});
