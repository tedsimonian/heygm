import { escapeHtml } from "@shared/cardBodyMarkup";
import { z } from "zod";

/**
 * A card of picture questions from a short list (docs/card-authoring.md,
 * "Picture options"). The author writes what only it can: the questions, the
 * drawings and where each stands. The form around them, which is the same
 * every time and about half of such a body, is written here, so it costs no
 * model anything.
 */

const text = z.string().trim().min(1);
const question = z.strictObject({
  ask: text,
  options: z.array(z.strictObject({ says: text, draw: z.array(text).min(1) })).min(2),
  /** The author's suggestion, counted from 1. */
  best: z.int().min(1),
  /** The label of the box for the person's own words. */
  more: text,
});
const list = z.strictObject({
  /** Each thing once, as SVG in a box of 40 by 40. */
  things: z.record(z.string().regex(/^[a-z][\w-]*$/i), text),
  questions: z.array(question).min(1),
  /** The last question, in words only. */
  last: z.strictObject({ ask: text, suggestion: text }).optional(),
});

const WIDTH = 160;
const HEIGHT = 90;
const COLOR = /^(#[0-9a-f]{3,8}|[a-z]+)(?: (\d{1,2}))?$/i;
const PLACED = /^([a-z][\w-]*) (-?[\d.]+) (-?[\d.]+) ([\d.]+)$/i;

// i18n-exempt: a refusal read by the card's author
const refuse = (why: string) => new Error(`Card refused: the list of questions ${why}`);

/** One step of a drawing, as SVG: a thing, a color, or the author's own SVG. */
function drawn(step: string, things: ReadonlySet<string>): string {
  if (step.startsWith("<")) return step;
  const [, name, x, y, size] = PLACED.exec(step) ?? [];
  if (name) {
    // i18n-exempt: a refusal read by the card's author
    if (!things.has(name)) throw refuse(`draws "${name}", which is not in its things.`);
    return `<use href="#${name}" x="${x}" y="${y}" width="${size}" height="${size}"/>`;
  }
  const [, color, from = "0"] = COLOR.exec(step) ?? [];
  if (!color || things.has(color))
    throw refuse(
      // i18n-exempt: a refusal read by the card's author
      `has the drawing step "${step}". A step is a color ("#7ab"), a color from a height down ("#352 60"), a thing with its x, y and size ("hero 20 50 30"), or SVG.`,
    );
  return `<rect y="${from}" width="${WIDTH}" height="${HEIGHT - Number(from)}" fill="${color}"/>`;
}

/** The card's body: every question with its pictures and a box for the person's own words. */
export function pictureQuestionsBody(source: string): string {
  let written: unknown;
  try {
    written = JSON.parse(source);
  } catch (error) {
    // i18n-exempt: a refusal read by the card's author
    throw refuse(`is not JSON: ${error instanceof Error ? error.message : String(error)}`);
  }
  const read = list.safeParse(written);
  if (!read.success) {
    const [issue] = read.error.issues;
    // i18n-exempt: a refusal read by the card's author
    throw refuse(`is wrong at ${issue?.path.join(".") || "its top"}: ${issue?.message}`);
  }
  const { things, questions, last } = read.data;
  const names = new Set(Object.keys(things));
  const symbols = Object.entries(things).map(
    ([name, svg]) => `<symbol id="${name}" viewBox="0 0 40 40">${svg}</symbol>`,
  );
  const fields = questions.map(({ ask, options, best, more }, at) => {
    const name = `q${at + 1}`;
    // i18n-exempt: a refusal read by the card's author
    if (best > options.length) throw refuse(`has no option ${best} in question ${at + 1}.`);
    const tiles = options.map(
      ({ says, draw }, n) =>
        `<label><input type="radio" name="${name}" value="${String.fromCharCode(97 + n)}"${n + 1 === best ? " data-gm-recommended" : ""}><svg viewBox="0 0 ${WIDTH} ${HEIGHT}">${draw.map((step) => drawn(step, names)).join("")}</svg>${escapeHtml(says)}</label>`,
    );
    return `<fieldset class="gm-picture-options" data-gm-options-only><legend>${escapeHtml(ask)}</legend>${tiles.join("")}<label>${escapeHtml(more)}<textarea name="${name}_words" rows="1"></textarea></label></fieldset>`;
  });
  return [
    `<svg width="0" height="0"><defs>${symbols.join("")}</defs></svg>`,
    ...fields,
    ...(last
      ? [
          `<p><label>${escapeHtml(last.ask)}<br>${escapeHtml(last.suggestion)}<br><textarea name="q${questions.length + 1}"></textarea></label></p>`,
        ]
      : []),
  ].join("\n");
}
