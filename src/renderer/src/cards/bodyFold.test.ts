import { TIERED_STORY_HEADINGS } from "@shared/cardHeadings";
import { describe, expect, it } from "vitest";
import { cutBody, cutsCard, foldLongBody } from "./bodyFold";

const words = (count: number) => Array.from({ length: count }, (_, n) => `word${n}`).join(" ");
const rest = `<h3>Checked</h3><p>${words(80)}</p>`;
const fold = (html: string) => foldLongBody(html, "Read more").split('<details class="gm-more">');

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
      `<div data-gm-after-merge="end"><p data-gm-after-merge-lead="${who}">After</p></div>`;
    const lead = `<h3>Why</h3><p>${words(30)}</p>`;
    expect(fold(`${lead}${rest}${strip("person")}`)[1]).toMatch(/<\/details><div data-gm-after/);
    expect(fold(`${lead}${rest}${strip("studio")}`)[1]).toMatch(/<\/div><\/details>$/);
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
      `<section class="gm-first-look">${picture}<p>The coin</p></section><h3>Why</h3>`,
    );
  });

  it("leaves a short rest open", () => {
    expect(fold(`<p>${words(40)}</p><h3>More</h3><p>${words(20)}</p>`)).toHaveLength(1);
  });
});

describe("cutsCard", () => {
  it("keeps every fact on a card that asks the person to pay on a page", () => {
    const body = `<p>${"word ".repeat(20)}</p><p>${"word ".repeat(40)}</p>`;
    expect(cutsCard({}, body)).toBe(true);
    expect(
      cutsCard(
        {
          attachment: {
            kind: "browser",
            label: "Airline",
            taskId: "t",
            session: "s",
            generation: 1,
            handoff: true,
          },
        },
        body,
      ),
    ).toBe(false);
  });
});

describe("cutBody", () => {
  it("keeps everything a yes lets through, and a demo to play", () => {
    const words = (count: number) => `<p>${"word ".repeat(count)}</p>`;
    const call = `<section data-gm-call="gate"><pre>${"rm ".repeat(40)}</pre></section>`;
    const after =
      '<div data-gm-after-merge="lead"><section><p data-gm-after-merge-lead="person">You do this</p></section></div>';
    const demo = '<figure data-gm-demo=""><img src="a.png" alt=""></figure>';
    const cut = cutBody(`${words(20)}${words(40)}${call}${words(40)}${after}${words(40)}${demo}`);
    expect(cut?.first).toContain("data-gm-call");
    expect(cut?.first).toContain("data-gm-demo");
    expect(cut?.first).toContain("You do this");
    expect(cut?.rest).not.toMatch(/data-gm-(?:call|demo)/);
  });

  const long = (words: number) => `<p>${"word ".repeat(words).trim()}</p>`;

  it("keeps the first words and the first picture, and moves the rest", () => {
    const cut = cutBody(
      `<p>The road is drawn.</p><p>Look at it here.</p><img src="data:," alt="road"><h3>Why</h3>${long(40)}`,
    );
    expect(cut?.first).toContain("The road is drawn.");
    expect(cut?.first).toContain("<img");
    expect(cut?.first).not.toContain("Why");
    expect(cut?.rest).toContain("<h3>Why</h3>");
  });

  it("shows how it looks now, not how it looked before", () => {
    const cut = cutBody(
      `<h3>Why</h3><p>Hard to read.</p><h3>Before</h3>${long(40)}<img alt="old"><h3>After</h3><img alt="new"><img alt="list">`,
    );
    expect(cut?.first).toContain('alt="new"');
    expect(cut?.first).not.toContain('alt="old"');
    expect(cut?.rest).toContain('alt="old"');
    expect(cut?.rest).toContain('alt="list"');
  });

  it("takes a heading along with the picture that stood alone under it", () => {
    const [why, changed, look, checked] = TIERED_STORY_HEADINGS;
    const folded = foldLongBody(
      `<h3>${why}</h3><p>It broke.</p><h3>${changed}</h3><p>Fixed.</p><h3>${look}</h3><section><table><tr><th>After</th></tr><tr><td><img alt="new"></td></tr></table></section><h3>${checked}</h3><p>Yes.</p>`,
      "Read more",
    );
    expect(folded.startsWith("<section>")).toBe(true);
    expect(folded).not.toContain(`<h3>${look}</h3>`);
  });

  it("keeps every question with its heading, wherever it stands", () => {
    const cut = cutBody(
      `<p>There are two things for you to pick.</p><h3>Plan</h3>${long(60)}<h3>Speed</h3><fieldset><legend>How fast?</legend><input type="radio" name="a" value="b"></fieldset>`,
    );
    expect(cut?.first).toContain("<h3>Speed</h3>");
    expect(cut?.first).toContain("How fast?");
    expect(cut?.rest).toContain("<h3>Plan</h3>");
    expect(cut?.rest).not.toContain("Speed");
  });

  it("keeps what is new since the person last looked", () => {
    const cut = cutBody(`${long(35)}${long(40)}<p data-gm-changed="">New here</p>`);
    expect(cut?.first).toContain("New here");
    expect(cut?.rest).not.toContain("New here");
  });

  it("keeps why beside the line that says it was added", () => {
    const line = `<p class="gm-panel" data-merge-line>${words(9)}</p>`;
    const cut = cutBody(`${line}<h3>Why</h3><p>${words(12)} so</p>${rest}`);
    expect(cut?.first).toContain("Why");
    expect(cut?.first).toContain("data-merge-line");
    expect(cut?.rest).not.toContain("Why");
  });

  it("leaves a short body and a page with its own script whole", () => {
    expect(cutBody("<p>Done.</p><p>All good.</p>")).toBeNull();
    expect(cutBody(`<script>1</script>${long(200)}`)).toBeNull();
  });

  it("keeps the first sentences of one long block of words", () => {
    const cut = cutBody(
      `<p>Hearts now stay, up to 2.5 of them. The save file is <b>new</b>. ${"Old saves still open and nobody loses a game. ".repeat(6)}</p>`,
    );
    expect(cut?.first).toBe(
      "<p>Hearts now stay, up to 2.5 of them. The save file is <b>new</b>. Old saves still open and nobody loses a game. </p>",
    );
    expect(cut?.rest.match(/Old saves/g)).toHaveLength(5);
  });

  it("counts words in a language that writes no spaces", () => {
    const cut = cutBody(`<p>ハートが残ります。${"古いセーブもそのまま開きます。".repeat(12)}</p>`);
    expect(cut?.first).toContain("ハートが残ります。");
    expect(cut?.rest).toContain("古いセーブ");
  });

  it("keeps what a line ending in a colon points at", () => {
    const why = `<blockquote>${words(40)}</blockquote>`;
    const cut = cutBody(
      `<p>${words(12)}</p><p>The picture tool refused:</p>${why}<p>${words(30)}</p>`,
    );
    expect(cut?.first).toContain(why);
    expect(cut?.rest).not.toContain("blockquote");
    expect(cut?.rest).toContain("<p>");
  });

  it("keeps text to copy on the card, with the words that say what it is", () => {
    const copy = `<div data-gm-copy=""><p>${words(40)}</p></div>`;
    const cut = cutBody(`<p>${words(28)}</p><p>Found it.</p><p>Send this:</p>${copy}${long(40)}`);
    expect(cut?.first).toContain(copy);
    expect(cut?.first).toContain("Send this:");
    expect(cut?.rest).not.toContain("data-gm-copy");
  });

  it("puts the offer's stamp in both halves, so a link from the thread finds its part in either", () => {
    const stamp = '<i hidden data-gm-revision-offer="offer-1"></i>';
    const cut = cutBody(`${long(20)}${long(60)}${stamp}`);
    expect(cut?.first).toContain(stamp);
    expect(cut?.rest).toContain(stamp);
  });

  it("loses no word", () => {
    const body = `<div><p>One.</p><h3>Two</h3>${long(50)}<ul><li>Three</li></ul>${long(20)}</div>`;
    const cut = cutBody(body);
    const words = (html: string) =>
      html
        .replace(/<[^>]+>/g, " ")
        .match(/\S+/g)
        ?.sort();
    expect(words(`${cut?.first} ${cut?.rest}`)).toEqual(words(body));
  });
});
