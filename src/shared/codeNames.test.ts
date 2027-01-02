import { describe, expect, it } from "vitest";
import {
  channelIn,
  hasHook,
  hasHookClass,
  hookSelector,
  hookValue,
  ownChannel,
  readSpellings,
  spellingFor,
  workLabelOf,
} from "./codeNames";

/**
 * Code names in two spellings: this build writes its own and reads the other too.
 */
describe("code names in two spellings", () => {
  it("reads a channel in either spelling as this build's, and writes it in the one asked", () => {
    expect(ownChannel("inf:cards:reply")).toBe("gm:cards:reply");
    expect(ownChannel("gm:cards:reply")).toBe("gm:cards:reply");
    expect(channelIn("inf:cards", "gm")).toBe("gm:cards");
    expect(channelIn("gm:cards", "inf")).toBe("inf:cards");
    // A name in no spelling it knows is left for the contract to refuse.
    expect(ownChannel("other:cards")).toBe("other:cards");
  });

  it("writes a side's own spelling only to a side that said it reads it", () => {
    expect(spellingFor(["gm", "inf"], "inf")).toBe("inf");
    expect(spellingFor(["gm"], "inf")).toBe("gm");
    // A side that says nothing reads only the first.
    expect(spellingFor(undefined, "inf")).toBe("gm");
    expect(spellingFor(undefined, "gm")).toBe("gm");
    expect(readSpellings(["gm", "later", "inf"])).toEqual(["gm", "inf"]);
    expect(readSpellings(undefined)).toBeUndefined();
  });

  it("reads a card hook and a stylesheet class in either spelling", () => {
    expect(hasHook({ "data-gm-write-in": "" }, "write-in")).toBe(true);
    expect(hasHook({ "data-inf-write-in": "" }, "write-in")).toBe(true);
    expect(hasHook({ "data-write-in": "" }, "write-in")).toBe(false);
    expect(hookValue({ "data-gm-demo": "b.mp4", "data-inf-demo": "a.mp4" }, "demo")).toBe("b.mp4");
    expect(hookValue({ "data-inf-demo": "a.mp4" }, "demo")).toBe("a.mp4");
    expect(hookSelector("action")).toBe("[data-gm-action],[data-inf-action]");
    expect(hasHookClass("wide gm-pictures", "pictures")).toBe(true);
    expect(hasHookClass("inf-pictures", "pictures")).toBe(true);
    expect(hasHookClass("pictures", "pictures")).toBe(false);
  });

  it("names the app's background work by its bundle id, one per flavor", () => {
    expect(workLabelOf("release")).toBe("com.heygm.heygm.work");
    expect(workLabelOf("dev")).toBe("com.heygm.heygm.dev.work");
  });
});
