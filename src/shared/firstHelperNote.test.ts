import { DomUtils, parseDocument } from "htmlparser2";
import { describe, expect, it } from "vitest";
import { isPreviewBody } from "./cards";
import { FIRST_HELPER_BODY } from "./firstHelperNote";

type Element = ReturnType<typeof DomUtils.getElementsByTagName>[number];

const marked = (name: string) => (node: Element) => node.attribs[name] !== undefined;

// An approved plan: the note draws the live stage through the app's
// stage part, and a reader that does not ship the part - an older phone or
// view - keeps today's still helper and no empty stage.
describe("the first helper's note", () => {
  it("stays a note: the stage's part reference sits inside its figure", () => {
    expect(isPreviewBody(FIRST_HELPER_BODY)).toBe(false);
  });

  it("shows the still helper and no stage to a reader without the part", () => {
    const document = parseDocument(FIRST_HELPER_BODY);
    const [stage, ...others] = DomUtils.findAll(marked("data-gm-stage"), document.children);
    expect(stage?.name).toBe("figure");
    expect(stage?.attribs["data-gm-stage"]).toBe("sendoff");
    expect(stage?.attribs.hidden).toBeDefined();
    // The Now panel's live helper is an empty mark over the still one.
    expect(others.map((node) => node.attribs["data-gm-stage"])).toEqual(["helper"]);
    expect(DomUtils.textContent(others[0] as Element)).toBe("");
    const stills = DomUtils.findAll(marked("data-gm-stage-still"), document.children);
    expect(stills.map((node) => node.name)).toEqual(["svg"]);
    expect(DomUtils.findAll((node) => node.name === "path", stills)).toHaveLength(1);
  });
});
