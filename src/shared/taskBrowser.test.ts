import { describe, expect, it } from "vitest";
import {
  heldHttpOffer,
  OWN_CAPTION,
  PERSON_CAPTION,
  RETURNED_CAPTION,
  SIGN_IN_CAPTION,
  savedSignInLabel,
  signInCaption,
  signInPlace,
  signInRuleLegend,
  type TaskBrowserFact,
} from "./taskBrowser";

/** What a task's browser says it holds of the person's own (docs/task-browser.md, "Signed-in sites"). */

const OPEN: Extract<TaskBrowserFact, { state: "open" }> = {
  state: "open",
  site: "aurora.example",
  url: "https://aurora.example/",
  title: "Aurora",
};

describe("the browser view's foot line", () => {
  it("names a kept sign-in in use, after the person's own control and before a page the person handed back", () => {
    expect(signInCaption(OPEN, false)).toBe(SIGN_IN_CAPTION);
    expect(signInCaption({ ...OPEN, returned: true }, false)).toBe(RETURNED_CAPTION);
    expect(signInCaption({ ...OPEN, returned: true, saved: ["aurora.example"] }, false)).toBe(
      "signed in on aurora.example · kept on this computer",
    );
    expect(signInCaption({ ...OPEN, saved: ["aurora.example", "bank.example"] }, false)).toBe(
      "signed in on aurora.example and bank.example · kept on this computer",
    );
    expect(signInCaption({ ...OPEN, saved: ["aurora.example"] }, true)).toBe(PERSON_CAPTION);
  });

  // The person's answer on a review: "Say the sign-in stays."
  it("says what the person signs in to in the kept profile stays, while they hold it and once handed back", () => {
    expect(signInCaption({ ...OPEN, kept: true }, true)).toBe(
      "what you sign in to here stays on this computer",
    );
    expect(signInCaption({ ...OPEN, kept: true, returned: true }, false)).toBe(
      "what you signed in to here stays on this computer",
    );
    expect(signInCaption({ ...OPEN, kept: true, saved: ["aurora.example"] }, false)).toBe(
      "signed in on aurora.example · kept on this computer",
    );
    expect(signInCaption({ ...OPEN, kept: true, own: true }, true)).toBe(OWN_CAPTION);
  });

  it("words the return question and the request card's choice by the site", () => {
    expect(signInRuleLegend("aurora.example")).toBe(
      "Your aurora.example sign-in stays on this computer. Later tasks:",
    );
    expect(savedSignInLabel("aurora.example")).toBe("Use my aurora.example sign-in");
  });

  // The person's answer on a review: "Name the GM's
  // computer, as other words on a second computer already do."
  it("names the GM's computer where a sign-in is kept, on a computer that controls it", () => {
    const place = { this: "Mac mini" };
    expect(signInRuleLegend("aurora.example", place)).toBe(
      "Your aurora.example sign-in stays on Mac mini. Later tasks:",
    );
    expect(signInCaption({ ...OPEN, saved: ["aurora.example"] }, false, place)).toBe(
      "signed in on aurora.example · kept on Mac mini",
    );
  });

  it("names the computer that runs work a browser runs on where its sign-in is kept", () => {
    const there = { ...OPEN, kept: true as const, computer: "Mac mini" };
    expect(signInCaption(there, true, signInPlace(there))).toBe(
      "what you sign in to here stays on Mac mini",
    );
    expect(signInRuleLegend("aurora.example", signInPlace(there, { this: "MacBook Pro" }))).toBe(
      "Your aurora.example sign-in stays on Mac mini. Later tasks:",
    );
    expect(
      signInCaption({ ...OPEN, kept: true }, true, signInPlace(OPEN, { this: "MacBook Pro" })),
    ).toBe("what you sign in to here stays on MacBook Pro");
  });
});

/**
 * Intent: the approved plan's part "browser-native rules": the organization's
 * http lock (`disableBrowserHttpOverride`) hides Open over http from the view.
 */
describe("Open over http on a page that rests on plain http", () => {
  const held = { ...OPEN, url: "http://neverssl.com/online", blocked: "insecure" as const };

  it("is offered for the page's own address", () => {
    expect(heldHttpOffer(held)).toBe("http://neverssl.com/online");
  });

  it("is not offered once the organization removed it, nor on a page over https", () => {
    expect(heldHttpOffer({ ...held, httpLocked: true })).toBeUndefined();
    expect(heldHttpOffer(OPEN)).toBeUndefined();
  });
});
