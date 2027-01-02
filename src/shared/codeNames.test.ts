import { describe, expect, it } from "vitest";
import {
  channelIn,
  hasHook,
  hasHookClass,
  hookSelector,
  hookValue,
  OWN_IDENTITY,
  ownChannel,
  ownHostModule,
  readSpellings,
  spellingFor,
  spellingOfMacApp,
  workLabelOf,
  workLabels,
} from "./codeNames";
import {
  DEV_USER_DATA_FOLDER,
  RELEASE_USER_DATA_FOLDER,
  USER_DATA_FOLDERS,
} from "./userDataFolders";
import { WORK_UPDATE_ORDER } from "./workUpdate";

/**
 * Code names in both spellings (the HeyGM rename, an earlier task and
 * 8): this build writes HeyGM's and reads GM 3000's too.
 */
describe("code names in two spellings", () => {
  it("reads a channel in either spelling as this build's, and writes it in the one asked", () => {
    expect(ownChannel("gm:cards:reply")).toBe("gm:cards:reply");
    expect(ownChannel("gm:cards:reply")).toBe("gm:cards:reply");
    expect(channelIn("gm:cards", "gm")).toBe("gm:cards");
    expect(channelIn("gm:cards", "gm")).toBe("gm:cards");
    // A name in no spelling it knows is left for the contract to refuse.
    expect(ownChannel("other:cards")).toBe("other:cards");
  });

  it("keeps the update order's one name whichever spelling a side writes", () => {
    expect(channelIn(WORK_UPDATE_ORDER, "gm")).toBe("gm:gm:update");
    expect(ownChannel(WORK_UPDATE_ORDER)).toBe("gm:gm:update");
    // Another spelling of it is not that order.
    expect(ownChannel("gm:gm:update")).toBe("gm:gm:update");
  });

  it("writes a side's own spelling only to a side that said it reads it", () => {
    expect(spellingFor(["gm", "gm"], "gm")).toBe("gm");
    expect(spellingFor(["gm"], "gm")).toBe("gm");
    // A side from before the rename says nothing, and reads only the first.
    expect(spellingFor(undefined, "gm")).toBe("gm");
    expect(spellingFor(undefined, "gm")).toBe("gm");
    expect(readSpellings(["gm", "later", "gm"])).toEqual(["gm", "gm"]);
    expect(readSpellings(undefined)).toBeUndefined();
  });

  it("reads a card hook and a stylesheet class in either spelling", () => {
    expect(hasHook({ "data-gm-write-in": "" }, "write-in")).toBe(true);
    expect(hasHook({ "data-gm-write-in": "" }, "write-in")).toBe(true);
    expect(hasHook({ "data-write-in": "" }, "write-in")).toBe(false);
    expect(hookValue({ "data-gm-demo": "b.mp4", "data-gm-demo": "a.mp4" }, "demo")).toBe("b.mp4");
    expect(hookValue({ "data-gm-demo": "a.mp4" }, "demo")).toBe("a.mp4");
    expect(hookSelector("action")).toBe("[data-gm-action],[data-gm-action]");
    expect(hasHookClass("wide gm-pictures", "pictures")).toBe(true);
    expect(hasHookClass("gm-pictures", "pictures")).toBe(true);
    expect(hasHookClass("pictures", "pictures")).toBe(false);
  });

  it("names a panel's host module as this build does", () => {
    expect(ownHostModule("@gm/ui")).toBe("@heygm/ui");
    expect(ownHostModule("@gm/contracts")).toBe("@heygm/contracts");
    expect(ownHostModule("@heygm/ui")).toBe("@heygm/ui");
    expect(ownHostModule("react")).toBe("react");
  });

  it("names each app's background work by its bundle id, and its own label first", () => {
    expect(workLabelOf("gm", "release")).toBe("com.kunchenguid.gm3000.work");
    expect(workLabelOf("gm", "dev")).toBe("com.kunchenguid.gm3000.dev.work");
    expect(workLabelOf("gm", "release")).toBe("com.heygm.heygm.work");
    expect(workLabelOf("gm", "dev")).toBe("com.heygm.heygm.dev.work");
    // This build is HeyGM (the rename's step 10): its own label first.
    expect(workLabels("release")).toEqual(["com.heygm.heygm.work", "com.kunchenguid.gm3000.work"]);
    expect(spellingOfMacApp("HeyGM.app", "release")).toBe("gm");
    expect(spellingOfMacApp("GM 3000 Dev.app", "dev")).toBe("gm");
    expect(spellingOfMacApp("HeyGM.app", "dev")).toBeUndefined();
    expect(spellingOfMacApp("Other.app", "release")).toBeUndefined();
  });

  // The rename's step 10: this build is HeyGM, so it opens HeyGM's
  // folders, which the folder module also writes out for plain-Node scripts.
  it("opens its own identity's folders", () => {
    expect(OWN_IDENTITY).toBe("gm");
    expect(USER_DATA_FOLDERS[OWN_IDENTITY]).toEqual({
      release: RELEASE_USER_DATA_FOLDER,
      dev: DEV_USER_DATA_FOLDER,
    });
  });
});
