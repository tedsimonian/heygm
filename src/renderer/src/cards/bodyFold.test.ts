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

  it("keeps what the person must do after a yes in sight, under the fold", () => {
    const strip = (who: string) =>
      `<div data-inf-after-merge="end"><p data-inf-after-merge-lead="${who}">After</p></div>`;
    const lead = `<h3>Why</h3><p>${words(30)}</p>`;
    expect(fold(`${lead}${rest}${strip("captain")}`)[1]).toMatch(/<\/details><div data-inf-after/);
    expect(fold(`${lead}${rest}${strip("crew")}`)[1]).toMatch(/<\/div><\/details>$/);
  });

  it("shows what finished work looks like before it tells of it", () => {
    const view = (name: string) =>
      `<section><p>${name}</p><table><tr><td><img src="${name}"></td></tr></table></section>`;
    const story = `<h3>Why</h3><p>${words(30)}</p><h3>Before and after</h3><p>Before</p>${view("coin")}${view("shine")}`;
    const [lead, more] = fold(`${story}${rest}`);
    expect(lead).toBe(`${view("coin")}<h3>Why</h3><p>${words(30)}</p>`);
    expect(more).not.toContain("coin");
    expect(more).toContain(view("shine"));
    // Words another author wrote may point at their picture, so it stays where it was put.
    const own = `<h3>Why</h3><p>${words(30)}</p>${rest}<p>Below</p>${view("coin")}`;
    expect(fold(own)[0]).not.toContain("coin");
  });

  it("shows one new picture without the table around it", () => {
    const picture = `<figure style="margin:0"><img src="coin"></figure>`;
    const [lead] = fold(
      `<h3>Why</h3><p>${words(30)}</p><h3>Before and after</h3><section><p>The coin</p><table><thead><tr><th>New</th></tr></thead><tbody><tr><td>${picture}</td></tr></tbody></table></section>${rest}`,
    );
    expect(lead).toContain(
      `<section class="inf-first-look">${picture}<p>The coin</p></section><h3>Why</h3>`,
    );
  });

  it("leaves a short rest open", () => {
    expect(fold(`<p>${words(40)}</p><h3>More</h3><p>${words(20)}</p>`)).toHaveLength(1);
  });
});
