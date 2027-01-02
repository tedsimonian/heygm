import * as m from "@shared/i18n/messages.generated";
import { describe, expect, it } from "vitest";
import { SCREEN_ADDRESS, screenActionOf, screenBody } from "./screen";

/**
 * The reset on the screens shown when HeyGM cannot open (docs/reset.md,
 * "Where a reset can start"): its question waits for the typed
 * words, as the Settings row's box does.
 */
const words = { title: "Title", message: "Message", next: "Next" };

describe("the reset screen", () => {
  it("reads only its own buttons' answers", () => {
    const typed = encodeURIComponent(` ${m.uiAgreePhrase().toUpperCase()}`);
    expect(screenActionOf(`${SCREEN_ADDRESS}?words=${typed}&do=reset`)).toBe("reset");
    expect(screenActionOf(`${SCREEN_ADDRESS}?words=&do=keep`)).toBe("keep");
    expect(screenActionOf(`${SCREEN_ADDRESS}?do=wipe`)).toBeUndefined();
    expect(screenActionOf("https://example.com/?do=reset")).toBeUndefined();
  });

  it("asks again when the words were not typed", () => {
    expect(screenActionOf(`${SCREEN_ADDRESS}?do=reset`)).toBe("ask");
    expect(screenActionOf(`${SCREEN_ADDRESS}?words=no&do=reset`)).toBe("ask");
  });

  it("asks for the typed words before it resets, and lets go without them", () => {
    const body = screenBody({ kind: "question" });
    expect(body).toContain(m.settingsGeneralResetQuestion());
    expect(body).toMatch(/name="words"[^>]*required[^>]*autofocus/);
    expect(body).toMatch(/value="keep"[^>]*formnovalidate/);
    expect(body).not.toMatch(/value="reset"[^>]*(autofocus|formnovalidate)/);
  });

  it("offers Try again first where the app could not start, and only reset on a refusal", () => {
    expect(screenBody({ kind: "offer", words, again: true })).toMatch(
      /value="again"[^>]*autofocus.*value="ask".*value="quit"/s,
    );
    const refusal = screenBody({ kind: "offer", words, again: false });
    expect(refusal).toContain('value="ask"');
    expect(refusal).not.toContain('value="again"');
  });
});
