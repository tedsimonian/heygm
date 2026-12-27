import { describe, expect, it } from "vitest";
import { foldLongBody } from "./bodyFold";

const words = (count: number) => Array.from({ length: count }, (_, n) => `word${n}`).join(" ");
const rest = `<h3>Checked</h3><p>${words(80)}</p>`;
const fold = (html: string) => foldLongBody(html, "Read more").split('<details class="inf-more">');

describe("a long card's first look", () => {
  it("shows what changed beside a short why", () => {
    const [lead, more] = fold(
      `<h3>Why</h3><p>${words(5)}</p><h3>What changed</h3><ul><li>${words(30)}</li></ul>${rest}`,
    );
    expect(lead).toContain("What changed");
    expect(lead).not.toContain("Checked");
    expect(more).toContain("Checked");
  });

  it("stops at the next heading once enough is said", () => {
    const [lead, more] = fold(`<h3>Why</h3><p>${words(30)}</p>${rest}`);
    expect(lead).toBe(`<h3>Why</h3><p>${words(30)}</p>`);
    expect(more).toContain("Checked");
  });

  it("leaves a short rest open", () => {
    expect(fold(`<p>${words(40)}</p><h3>More</h3><p>${words(20)}</p>`)).toHaveLength(1);
  });
});
