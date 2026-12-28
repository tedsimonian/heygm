import { escapeHtml } from "@shared/cardBodyMarkup";
import { ElementType, parseDocument } from "htmlparser2";

/**
 * A card says one thing at a time (docs/card-authoring.md, "Read more"): its
 * first words, its first picture and what the person must do after a yes
 * stand, and a long rest waits behind one line the person opens. Only whole parts at the top of the body move, in the
 * order they were written, so nothing is lost or said twice.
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
 * `html` with its long rest folded behind `readMore`, or as it was. A body
 * with a style sheet of its own lays itself out, so it is left alone. A rest
 * that holds something new since the person last looked opens by itself.
 */
export function foldLongBody(html: string, readMore: string): string {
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
