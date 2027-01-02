import { expect, it } from "vitest";
import { pictureQuestionsBody } from "./pictureQuestions";

const LIST = {
  things: { car: '<rect y="15" width="40" height="15" fill="#c33"/>' },
  questions: [
    {
      ask: "How does the car take a corner?",
      options: [
        { says: "It grips & turns", draw: ["#7ab", "#352 60", "car 20 50 30"] },
        { says: "The tail slides out", draw: ["#7ab", '<path d="M0 0L9 9"/>', "car 90.5 50 30"] },
      ],
      best: 2,
      more: "How fast is it?",
    },
  ],
  last: { ask: "What would annoy you?", suggestion: "Suggestion: long menus" },
};
const body = (change: object = {}) => pictureQuestionsBody(JSON.stringify({ ...LIST, ...change }));

it("writes the whole form around the drawings", () => {
  expect(
    body(),
  ).toBe(`<svg width="0" height="0"><defs><symbol id="car" viewBox="0 0 40 40"><rect y="15" width="40" height="15" fill="#c33"/></symbol></defs></svg>
<fieldset class="gm-picture-options" data-gm-options-only><legend>How does the car take a corner?</legend><label><input type="radio" name="q1" value="a"><svg viewBox="0 0 160 90"><rect y="0" width="160" height="90" fill="#7ab"/><rect y="60" width="160" height="30" fill="#352"/><use href="#car" x="20" y="50" width="30" height="30"/></svg>It grips &amp; turns</label><label><input type="radio" name="q1" value="b" data-gm-recommended><svg viewBox="0 0 160 90"><rect y="0" width="160" height="90" fill="#7ab"/><path d="M0 0L9 9"/><use href="#car" x="90.5" y="50" width="30" height="30"/></svg>The tail slides out</label><label>How fast is it?<textarea name="q1_words" rows="1"></textarea></label></fieldset>
<p><label>What would annoy you?<br>Suggestion: long menus<br><textarea name="q2"></textarea></label></p>`);
});

it("names what is wrong in a list it cannot draw", () => {
  const [first] = LIST.questions;
  const drawing = (step: string) => ({
    questions: [{ ...first, options: [first?.options[0], { says: "x", draw: [step] }] }],
  });
  expect(() => pictureQuestionsBody("{")).toThrow(/is not JSON/);
  expect(() => body({ questions: [{ ...first, best: 3 }] })).toThrow(/no option 3 in question 1/);
  expect(() => body({ questions: [{ ...first, more: "" }] })).toThrow(/questions\.0\.more/);
  expect(() => body(drawing("bee 1 2 3"))).toThrow(/draws "bee"/);
  expect(() => body(drawing('red"/><script>'))).toThrow(/drawing step/);
});
