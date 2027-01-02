import { escapeHtml } from "@shared/cardBodyMarkup";
import { COMPLETION_CARD_HEADINGS, TIERED_STORY_HEADINGS, textOf } from "@shared/cardHeadings";
import type { Card } from "@shared/cards";
import { ElementType, parseDocument } from "htmlparser2";

/**
 * A card says one thing at a time (docs/card-authoring.md, "Read more"): its
 * first words, its first picture and what the person must do after a yes
 * stand, and a long rest waits behind one line the person opens. Only whole
 * parts at the top of the body move, so nothing is lost or said twice, and
 * they keep the order they were written in, but for one: finished work shows
 * its first picture before it tells of it.
 */

/** A rest shorter than this many words is quicker to read than to open. */
const FOLD_FROM_WORDS = 60;
/** The first words stop here, unless a heading stops them earlier. */
const LEAD_WORDS = 60;
/** A first section shorter than this says too little alone, so the next one stands too. */
const LEAD_FROM_WORDS = 30;
/** A picture this near the top belongs to the first look. */
const LEAD_PICTURE_WITHIN = 5;

type Node = {
  type: string;
  name?: string;
  data?: string;
  attribs?: Record<string, string>;
  children?: Node[];
  startIndex?: number | null;
  endIndex?: number | null;
};

const HEADINGS = new Set(["h1", "h2", "h3", "h4", "h5", "h6"]);
const PICTURES = new Set(["img", "svg", "picture", "video"]);
const CONTROLS = new Set(["input", "select", "textarea", "button", "fieldset", "canvas", "script"]);
const CONTROL_HOOKS = ["data-gm-action", "data-gm-draft", "data-facts", "data-followups"];
const WRAPPERS = new Set(["section", "article", "div", "main"]);

const some = (node: Node, test: (node: Node) => boolean): boolean =>
  test(node) || (node.children ?? []).some((child) => some(child, test));

const isControl = (node: Node) =>
  CONTROLS.has(node.name ?? "") ||
  CONTROL_HOOKS.some((hook) => node.attribs?.[hook] !== undefined) ||
  /^(?:group|radiogroup|button)$/.test(node.attribs?.role ?? "");
const isPicture = (node: Node) => PICTURES.has(node.name ?? "");

/**
 * What a yes lets through, as the app wrote it: the exact call
 * (`requestStrips.ts`) and the work that starts after it (`afterMergeStrip.ts`).
 * Nobody says yes to what they cannot see.
 */
const isTheirYes = (node: Node) =>
  node.attribs?.["data-gm-call"] !== undefined ||
  node.attribs?.["data-gm-after-merge"] !== undefined;

/** Text the person takes out of the app: its Copy is no use where they do not see it. */
const isToCopy = (node: Node) => node.attribs?.["data-gm-copy"] !== undefined;

/** The app's own stamp of the offer a page draws, which a page must hold to find a part in it (`frameScript.ts`, "reveal"). */
const isStamp = (node: Node) => node.attribs?.["data-gm-revision-offer"] !== undefined;

/** A demo the person plays says more than words. */
const isDemo = (node: Node) => node.attribs?.["data-gm-demo"] !== undefined;

/** What the person must do once the work is added: they read it before they say yes. */
const isTheirStep = (node: Node) => node.attribs?.["data-gm-after-merge-lead"] === "person";

/** The words a reader sees without opening anything. */
/** Words as a reader counts them; Chinese, Japanese and Thai leave no spaces, so two of their characters count as one. */
const WORDS =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]{1,2}|[^\s\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]+/gu;

function wordsIn(node: Node): number {
  if (node.type === ElementType.Text) return node.data?.match(WORDS)?.length ?? 0;
  if (node.type === ElementType.Style || node.type === ElementType.Script) return 0;
  const closed = node.name === "details" && node.attribs?.open === undefined;
  return (node.children ?? [])
    .filter((child) => !closed || child.name === "summary")
    .reduce((sum, child) => sum + wordsIn(child), 0);
}

/** The body's top parts, inside the one plain box that holds them all, if there is one. */
function topParts(nodes: Node[]): Node[] {
  const parts = nodes.filter((node) => node.type !== ElementType.Text || node.data?.trim());
  const [only] = parts;
  return parts.length === 1 && only?.children && WRAPPERS.has(only.name ?? "")
    ? topParts(only.children)
    : parts;
}

/** How many of the top parts stand before the fold. */
function leadParts(parts: readonly Node[]): number {
  const picture = parts.findIndex((part) => some(part, isPicture));
  const through = picture >= 0 && picture < LEAD_PICTURE_WITHIN ? picture + 1 : 0;
  // A question is what the card is for, so it and what it stands on stay in sight.
  const asked = parts.findLastIndex((part) => some(part, isControl)) + 1;
  let words = 0;
  let end = 0;
  for (const part of parts) {
    if (words >= (HEADINGS.has(part.name ?? "") ? LEAD_FROM_WORDS : LEAD_WORDS)) break;
    if (!HEADINGS.has(part.name ?? "")) words += wordsIn(part);
    end += 1;
  }
  return Math.max(end, through, asked);
}

/**
 * A finished piece of work with the first picture of what it made on top. Only
 * the app's own story moves, whose words never point at where a picture stands.
 */
function pictureFirst(html: string): string {
  const { children } = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const parts = topParts(children as Node[]);
  const heading = parts.findIndex(
    (part) => HEADINGS.has(part.name ?? "") && textOf(part).trim() === TIERED_STORY_HEADINGS[2],
  );
  if (heading <= 0) return html;
  const next = parts.findIndex((part, at) => at > heading && HEADINGS.has(part.name ?? ""));
  const under = parts.slice(heading + 1, next < 0 ? undefined : next);
  const shown = under.find((part) => part.name === "section" && some(part, isPicture));
  const top = parts[0]?.startIndex;
  const from = shown?.startIndex;
  const to = shown?.endIndex;
  if (!shown || typeof top !== "number" || typeof from !== "number" || typeof to !== "number")
    return html;
  const look = alone(html, shown);
  // A heading with nothing left under it goes with its picture.
  const cut = under.length === 1 ? (parts[heading]?.startIndex ?? from) : from;
  return `${html.slice(0, top)}${look ?? html.slice(from, to + 1)}${html.slice(top, cut)}${html.slice(to + 1)}`;
}

/** Every element under `node` that `test` takes, in document order. */
const all = (node: Node, test: (node: Node) => boolean): Node[] => [
  ...(test(node) ? [node] : []),
  ...(node.children ?? []).flatMap((child) => all(child, test)),
];

/** One new picture needs no table around it: the picture, then its caption. Null for any other view. */
function alone(html: string, view: Node): string | null {
  const named = (name: string) => all(view, (node) => node.name === name);
  const [figure] = named("figure");
  const [caption] = named("p");
  if (named("img").length !== 1 || named("th").length !== 1 || !figure || !caption) return null;
  const written = ({ startIndex, endIndex }: Node) =>
    html.slice(startIndex ?? 0, (endIndex ?? 0) + 1);
  return `<section class="gm-first-look">${written(figure)}${written(caption)}</section>`;
}

/**
 * `html` with its long rest folded behind `readMore`, or as it was. A body
 * with a style sheet of its own lays itself out, so it is left alone. A rest
 * that holds something new since the person last looked opens by itself.
 */
export function foldLongBody(body: string, readMore: string): string {
  const html = pictureFirst(body);
  const { children } = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const written = (children as Node[]).filter(
    (node) => node.attribs?.["data-gm-bars"] === undefined,
  );
  const bars = written.length < children.length;
  if (some({ type: "root", children: written }, (node) => node.name === "style") && !bars)
    return html;
  const parts = topParts(written.filter((node) => node.name !== "style"));
  const theirStep = parts.findLastIndex((part) => some(part, isTheirStep));
  const rest = parts.slice(leadParts(parts), theirStep < 0 ? undefined : theirStep);
  const start = rest[0]?.startIndex;
  const end = rest.at(-1)?.endIndex;
  if (typeof start !== "number" || typeof end !== "number") return html;
  if (rest.reduce((sum, part) => sum + wordsIn(part), 0) < FOLD_FROM_WORDS) return html;
  const open = html.slice(start, end + 1).includes(" data-gm-changed=") ? " open" : "";
  // i18n-exempt: not shown (markup); its words are the catalog's
  return `${html.slice(0, start)}<details class="gm-more"${open}><summary>${escapeHtml(readMore)}</summary>${html.slice(start, end + 1)}</details>${html.slice(end + 1)}`;
}

/** With Advanced information beside it, a card says this much before the rest moves there. */
const CARD_WORDS = 30;
/** A first section shorter than this names nothing yet, so the next one stands too. */
const CARD_FROM_WORDS = 6;
/** A rest this short is quicker to read than to look for. */
const REST_FROM_WORDS = 12;

export type CutBody = { first: string; rest: string };

/** Where one sentence ends and the next begins: "2.5" and "e.g. this" are no end. */
const SENTENCE_END = /[.!?]["”’)]?\s+(?=["“‘(]?(?:\p{Lu}|\p{Lo}|\d))|[。！？]/gu;

/**
 * The body with a long first paragraph in two, at a sentence's end, so a card
 * whose author wrote one block of words still keeps only the first of them.
 * It splits between the paragraph's own words, never inside a link or a mark.
 */
function splitOpening(html: string): string {
  const { children } = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const opening = topParts(children as Node[]).find((part) => !HEADINGS.has(part.name ?? ""));
  if (opening?.name !== "p" || Object.keys(opening.attribs ?? {}).length > 0) return html;
  if (wordsIn(opening) < CARD_WORDS + REST_FROM_WORDS || some(opening, isControl)) return html;
  let at: number | null = null;
  let words = 0;
  for (const child of opening.children ?? []) {
    if (child.type !== "text" || typeof child.startIndex !== "number") {
      words += wordsIn(child);
      continue;
    }
    const raw = html.slice(child.startIndex, (child.endIndex ?? child.startIndex) + 1);
    for (const end of raw.matchAll(SENTENCE_END)) {
      const cut = end.index + end[0].length;
      const upTo = words + wordsIn({ type: "text", data: raw.slice(0, cut) } as Node);
      if (at !== null && upTo > CARD_WORDS) break;
      at = child.startIndex + cut;
    }
    words += wordsIn(child);
    if (at !== null && words > CARD_WORDS) break;
  }
  return at === null ? html : `${html.slice(0, at)}</p><p>${html.slice(at)}`;
}

/**
 * Whether a card's rest waits in Advanced information. A card that hands the
 * person a web page to sign in or pay on keeps every fact in sight.
 */
export const cutsCard = (card: Pick<Card, "attachment">, body: string): boolean =>
  !(card.attachment?.kind === "browser" && card.attachment.handoff) && cutBody(body) !== null;

/**
 * A body in two: what its card says, and the rest, which Advanced information
 * holds (docs/advanced-information.md). The card keeps the first words, the
 * first picture of how it looks now, every question with the words right before it, what the
 * person must do after a yes, everything a yes lets through, a demo to
 * play, and anything new since they last looked. Null
 * where the body stays whole: a page with its own script or style, or one
 * that is short already.
 */
export function cutBody(body: string): CutBody | null {
  const html = splitOpening(pictureFirst(body));
  const { children } = parseDocument(html, { withStartIndices: true, withEndIndices: true });
  const written = children as Node[];
  const ownPage = (node: Node) =>
    node.name === "style" || node.name === "script" || node.name === "canvas";
  if (some({ type: "root", children: written }, ownPage)) return null;
  const parts = topParts(written);
  const after = parts.findIndex(
    (part) => HEADINGS.has(part.name ?? "") && textOf(part).trim() === COMPLETION_CARD_HEADINGS[3],
  );
  // How it looks now says more than how it looked before.
  const now = parts.findIndex((part, at) => after >= 0 && at > after && some(part, isPicture));
  const picture = now >= 0 ? now : parts.findIndex((part) => some(part, isPicture));
  const isNew = (part: Node) =>
    some(part, (node) => node.attribs?.["data-gm-changed"] !== undefined);
  let words = 0;
  let open = true;
  const kept = parts.map((part, at) => {
    // That it was added to the game stands beside why, and never in place of it.
    if (part.attribs?.["data-merge-line"] !== undefined || isStamp(part)) return true;
    const heading = HEADINGS.has(part.name ?? "");
    const adds = heading ? 0 : wordsIn(part);
    if (words >= (heading ? CARD_FROM_WORDS : CARD_WORDS)) open = false;
    // The first words stand however long they are; the next stand only where they still fit.
    if (words > 0 && words + adds > CARD_WORDS) open = false;
    if (open) words += adds;
    return (
      open ||
      at === picture ||
      some(part, isDemo) ||
      some(part, isTheirYes) ||
      some(part, isTheirStep) ||
      isNew(part)
    );
  });
  // The words right before a question say what it is about.
  parts.forEach((part, at) => {
    if (!some(part, isControl) && !some(part, isToCopy)) return;
    kept[at] = true;
    for (let before = at - 1; before >= 0 && !kept[before]; before--) {
      const lead = parts[before] as Node;
      if (!HEADINGS.has(lead.name ?? "") && before < at - 1) break;
      if (wordsIn(lead) > CARD_WORDS) break;
      kept[before] = true;
    }
  });
  // "The picture tool refused:" says nothing without the part it points at.
  parts.forEach((part, at) => {
    if (kept[at] && at + 1 < parts.length && /[:：]\s*$/u.test(textOf(part))) kept[at + 1] = true;
  });
  const moved = parts.filter((_, at) => !kept[at]);
  if (moved.reduce((sum, part) => sum + wordsIn(part), 0) < REST_FROM_WORDS) return null;
  let first = "";
  let rest = "";
  let from = 0;
  for (const { startIndex, endIndex } of moved) {
    if (typeof startIndex !== "number" || typeof endIndex !== "number") return null;
    first += html.slice(from, startIndex);
    rest += html.slice(startIndex, endIndex + 1);
    from = endIndex + 1;
  }
  // Each half is a page of its own, so each holds the stamp.
  const stamp = parts.find(isStamp);
  if (typeof stamp?.startIndex === "number" && typeof stamp.endIndex === "number")
    rest += html.slice(stamp.startIndex, stamp.endIndex + 1);
  return { first: first + html.slice(from), rest };
}
