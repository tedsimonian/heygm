import { describe, expect, it } from "vitest";
import { readerFormatPage } from "./AllowanceReaderSheet";

/**
 * The allowance reader sheet links the docs site's section on the JSON a
 * reader prints, in the person's language.
 */

describe("the reader sheet's docs link", () => {
  it("names the page in the person's language", () => {
    expect(readerFormatPage("en")).toBe(
      "https://docs.heygm.invalid/subscriptions-and-quota/#claude-code-access-through-a-hub",
    );
    expect(readerFormatPage("zh-Hans")).toBe(
      "https://docs.heygm.invalid/zh-hans/subscriptions-and-quota/#claude-code-access-through-a-hub",
    );
  });
});
