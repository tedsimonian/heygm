import { escapeHtml } from "@shared/cardBodyMarkup";
import { TIERED_STORY_HEADINGS, textOf } from "@shared/cardHeadings";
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
const CONTROL_HOOKS = ["data-inf-action", "data-inf-draft", "data-facts", "data-followups"];
const WRAPPERS = new Set(["section", "article", "div", "main"]);

const some = (node: Node, test: (node: Node) => boolean): boolean =>
  test(node) || (node.children ?? []).some((child) => some(child, test));

const isControl = (node: Node) =>
  CONTROLS.has(node.name ?? "") ||
  CONTROL_HOOKS.some((hook) => node.attribs?.[hook] !== undefined) ||
  /^(?:group|radiogroup|button)$/.test(node.attribs?.role ?? "");
const isPicture = (node: Node) => PICTURES.has(node.name ?? "");

/** What the person must do once the work is added: they read it before they say yes. */
const isTheirStep = (node: Node) => node.attribs?.["data-inf-after-merge-lead"] === "captain";

/** The words a reader sees without opening anything. */
function wordsIn(node: Node): number {
  if (node.type === ElementType.Text) return node.data?.match(/\S+/g)?.length ?? 0;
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
  const shown = parts
    .slice(heading, next < 0 ? undefined : next)
    .find((part) => part.name === "section" && some(part, isPicture));
  const top = parts[0]?.startIndex;
  const from = shown?.startIndex;
  const to = shown?.endIndex;
  if (!shown || typeof top !== "number" || typeof from !== "number" || typeof to !== "number")
    return html;
  const look = alone(html, shown);
  return `${html.slice(0, top)}${look ?? html.slice(from, to + 1)}${html.slice(top, from)}${html.slice(to + 1)}`;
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
  return `<section class="inf-first-look">${written(figure)}${written(caption)}</section>`;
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
    (node) => node.attribs?.["data-inf-bars"] === undefined,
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
  const open = html.slice(start, end + 1).includes(" data-inf-changed=") ? " open" : "";
  // i18n-exempt: not shown (markup); its words are the catalog's
  return `${html.slice(0, start)}<details class="inf-more"${open}><summary>${escapeHtml(readMore)}</summary>${html.slice(start, end + 1)}</details>${html.slice(end + 1)}`;
}
