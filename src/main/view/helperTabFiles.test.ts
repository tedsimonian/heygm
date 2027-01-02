import { TURN_IMAGE_MAX_BYTES, TURN_IMAGES_MAX } from "@shared/cards";
import { PASTE_FILE_MAX_BYTES, PASTE_FILES_MAX } from "@shared/composer";
import { describe, expect, it } from "vitest";
import { HELPER_TAB_FILES, helperFilesUnheard, helperLineTooLong } from "./helperTabFiles";

/**
 * A view refuses a Helper tab line its home
 * would lose (files dropped, a line of pictures alone refused), so the box keeps it, and lets
 * every line an older home reads as before go.
 */
const PICTURE = { mimeType: "image/png", data: "iVBORw0KGgo=", name: "settings-dark.png" };
const FILE = { name: "notes.md", text: "# Settings\n" };
const NOTE = { kind: "text", text: "This row" };
const steer = (words: string, more?: object) => ["task-1", words, more];

describe("a Helper tab line from a view, against its home", () => {
  it("refuses files, and pictures with nothing else, for a home without the change", () => {
    expect(helperFilesUnheard("gm:task:steer", steer("Match this", { files: [FILE] }), [])).toBe(
      true,
    );
    expect(helperFilesUnheard("gm:task:steer", steer("  ", { images: [PICTURE] }), [])).toBe(true);
  });

  it("lets an older home's lines go: words, words with pictures, and notes with pictures", () => {
    expect(helperFilesUnheard("gm:task:steer", steer("Match this"), [])).toBe(false);
    expect(
      helperFilesUnheard("gm:task:steer", steer("Match this", { images: [PICTURE] }), []),
    ).toBe(false);
    expect(
      helperFilesUnheard("gm:task:steer", steer("", { notes: [NOTE], images: [PICTURE] }), []),
    ).toBe(false);
  });

  it("lets every line go to a home that lists the change", () => {
    expect(
      helperFilesUnheard("gm:task:steer", steer("", { images: [PICTURE], files: [FILE] }), [
        HELPER_TAB_FILES,
      ]),
    ).toBe(false);
  });

  // Attached files from the Helper tab require `message-any-files` on the home.
  it("refuses attachedFiles for a home without message-any-files and allows them once listed", () => {
    const attached = [{ name: "report.pdf", data: "JVBERi0xLjQK" }];
    expect(
      helperFilesUnheard("gm:task:steer", steer("Check this", { attachedFiles: attached }), [
        HELPER_TAB_FILES,
      ]),
    ).toBe(true);
    expect(
      helperFilesUnheard("gm:task:steer", steer("Check this", { attachedFiles: attached }), [
        HELPER_TAB_FILES,
        "message-any-files",
      ]),
    ).toBe(false);
  });
});

// A line within each picture and file cap can still be
// longer than one frame of the link once encoded, which would close the link and lose the line.
describe("a Helper tab line from a view, against the link's frame", () => {
  const picture = (name: string) => ({
    mimeType: "image/png",
    data: Buffer.alloc(TURN_IMAGE_MAX_BYTES, 7).toString("base64"),
    name,
  });
  // A sparse sheet saved as tab-separated text: every tab and line end doubles once encoded.
  const sheet = (name: string) => ({
    name,
    text: "\t\t\t\t\t\t\t\t\t\n".repeat(PASTE_FILE_MAX_BYTES / 10),
  });

  it("refuses the largest pictures and files one line takes together", () => {
    const pictures = Array.from({ length: TURN_IMAGES_MAX }, (_, at) => picture(`shot-${at}.png`));
    const files = Array.from({ length: PASTE_FILES_MAX }, (_, at) => sheet(`q${at + 1}.tsv`));
    expect(helperLineTooLong("gm:task:steer", steer("", { images: pictures, files }), [])).toBe(
      true,
    );
  });

  it("lets a line of full-size pictures alone go", () => {
    const pictures = Array.from({ length: TURN_IMAGES_MAX }, (_, at) => picture(`shot-${at}.png`));
    expect(helperLineTooLong("gm:task:steer", steer("Match these", { images: pictures }), [])).toBe(
      false,
    );
  });

  // A home that lists `message-picture-sets` receives
  // long `gm:task:steer` requests as staged frames (`stagedText.ts`).
  it("allows staged Helper tab lines over one frame when the home lists message-picture-sets", () => {
    const pictures = Array.from({ length: TURN_IMAGES_MAX }, (_, at) => picture(`shot-${at}.png`));
    const files = Array.from({ length: PASTE_FILES_MAX }, (_, at) => sheet(`q${at + 1}.tsv`));
    expect(
      helperLineTooLong("gm:task:steer", steer("", { images: pictures, files }), [
        "message-picture-sets",
      ]),
    ).toBe(false);
  });
});
