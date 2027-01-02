import { findMentions, nameIndex } from "./mentions";
import { walkStory } from "./path";
import {
  pageText,
  type StoryBook,
  type StoryCast,
  type StoryContent,
  type StoryOutline,
  type StoryPageKind,
  type StoryValue,
  sceneOrder,
} from "./types";

/**
 * The approved story as a model reads it (docs/story.md, "What a helper
 * reads"). Everything here comes from approved versions; drafts and notes
 * never enter it. All of its words are read by a model, never shown to a
 * person.
 */

export type ApprovedPage = {
  id: string;
  version: number;
  content: StoryContent;
  /** The person has not approved it: only their own writing model ever reads such a page. */
  draft?: true;
};

export type ApprovedStory = { outline: StoryOutline; pages: ApprovedPage[] };

/** The most text one answer holds, so a long story never fills a helper's memory. */
export const PACK_LIMIT = 24_000;
const PAGE_LIMIT = 8_000;
/** A page asked for alone, such as a long script, gets nearly the whole answer. */
const ALONE_LIMIT = 20_000;
const NEIGHBOR_FACTS = 4;

export function approvedStory(book: Pick<StoryBook, "outline" | "pages">): ApprovedStory {
  return {
    outline: book.outline,
    pages: book.pages.flatMap(({ id, draft, approved }) =>
      approved && approved.content.kind !== "note" && draft.kind !== "note"
        ? [{ id, version: approved.version, content: approved.content }]
        : [],
    ),
  };
}

/** The story as the person's own writing model reads it: what is not approved yet is there too, and says so. */
export function writersStory(book: Pick<StoryBook, "outline" | "pages">): ApprovedStory {
  const approved = approvedStory(book);
  const drafts = book.pages.flatMap(({ id, draft, approved: settled }): ApprovedPage[] =>
    settled || draft.kind === "note" ? [] : [{ id, version: 0, content: draft, draft: true }],
  );
  return { ...approved, pages: [...approved.pages, ...drafts] };
}

/** The page a model names: by id, title or alias. */
export function pageNamed(
  pages: readonly { id: string; content: StoryContent }[],
  name: string,
): string | undefined {
  const wanted = name.trim().toLowerCase();
  const by = (test: (content: StoryContent) => boolean) =>
    pages.find((page) => test(page.content))?.id;
  return (
    pages.find((page) => page.id === name.trim())?.id ??
    by((content) => content.title.trim().toLowerCase() === wanted) ??
    by((content) => content.aliases.some((alias) => alias.trim().toLowerCase() === wanted))
  );
}

/** Whether the player already knows a secret when a scene starts: only once its scene is behind them. */
export function secretIsOut(
  outline: StoryOutline,
  secret: StoryContent,
  sceneId: string | undefined,
): boolean {
  const order = sceneOrder(outline);
  const revealed = order.indexOf(secret.revealedIn);
  return sceneId !== undefined && revealed >= 0 && order.indexOf(sceneId) >= revealed;
}

/** At most `limit` of the text: its start, or, when what is asked about comes later, the part around that. */
function clip(text: string, limit: number, about = 0): string {
  if (text.trim().length <= limit) return text.trim();
  const from = about < limit ? 0 : text.lastIndexOf("\n", about - limit / 4) + 1;
  const to = from + limit;
  return [
    // i18n-exempt: served to a model
    from > 0 ? `[cut here: ${from} characters before]` : "",
    text.slice(from, to).trim(),
    // i18n-exempt: served to a model
    to < text.length ? `[cut here: ${text.length - to} more characters]` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

/** The secret's warning, or nothing for any other page. i18n-exempt: served to a model */
function secrecy(
  story: ApprovedStory,
  { id: secretId, content }: ApprovedPage,
  sceneId?: string,
): string {
  if (content.kind !== "secret") return "";
  if (secretIsOut(story.outline, content, sceneId))
    // i18n-exempt: served to a model
    return "SECRET, already revealed at this point.";
  const scene = story.pages.find((page) => page.id === content.revealedIn);
  const pieces = story.pages.flatMap((page) =>
    page.content.clues
      .filter(({ tells }) => tells === secretId)
      .map(({ text }) => `"${text}" on ${page.content.title}`),
  );
  if (!scene && pieces.length)
    // i18n-exempt: served to a model
    return `SECRET. The game never says it. The player works it out from these pieces alone, so show no more than they do: ${pieces.join("; ")}.`;
  return scene
    ? // i18n-exempt: served to a model
      `SECRET. The player learns it in scene "${scene.content.title}". Do not show, say or hint it before then.`
    : // i18n-exempt: served to a model
      "SECRET. Nobody has decided when the player learns it. Do not show, say or hint it.";
}

function facts(content: StoryContent): string[] {
  return content.facts
    .filter((fact) => fact.text.trim() !== "")
    .map((fact) =>
      fact.truth === "believed"
        ? // i18n-exempt: served to a model
          `- People believe (it is NOT true): ${fact.text}`
        : `- ${fact.text}`,
    );
}

/** Each thing to find, with the secret it is a piece of, for a model. */
function finds(story: ApprovedStory, content: StoryContent, sceneId?: string): string[] {
  return content.clues.map(({ text, tells, wrong }) => {
    const secret = story.pages.find(({ id }) => id === tells)?.content;
    if (!secret) return `- ${text}`;
    if (wrong)
      // i18n-exempt: served to a model
      return `- ${text} (whoever says this is wrong or lies about the secret "${secret.title}")`;
    // i18n-exempt: served to a model
    const early = secretIsOut(story.outline, secret, sceneId) ? "" : "; do not say more than this";
    // i18n-exempt: served to a model
    return `- ${text} (hints at the secret "${secret.title}"${early})`;
  });
}

/** The parts and rules of made-up people, for the model that builds the game's own generator. */
function castLines({ say, names, parts, rules, kept }: StoryCast): string[] {
  const word = new Map(
    parts.flatMap(({ choices }) => choices.map(({ id, text }) => [id, text] as const)),
  );
  return [
    // i18n-exempt: served to a model
    "Made-up people: the game picks one choice from each part by its weight, with no AI, and picks again until every rule holds. People with a page of their own are never made this way.",
    ...parts.map(
      ({ name, choices }) =>
        `- ${name}: ${choices.map(({ text, often }) => `${text} (${often})`).join(", ")}`,
    ),
    ...rules.flatMap(({ kind, a, b, on }) => {
      const [first, second] = [word.get(a), word.get(b)];
      if (!on || first === undefined || (kind !== "once" && second === undefined)) return [];
      // i18n-exempt: served to a model
      if (kind === "once") return [`- Rule: only one person in each group has "${first}".`];
      return [
        kind === "with"
          ? // i18n-exempt: served to a model
            `- Rule: "${first}" comes only together with "${second}".`
          : // i18n-exempt: served to a model
            `- Rule: "${first}" never comes together with "${second}".`,
      ];
    }),
    // i18n-exempt: served to a model
    say ? `How one is told: ${say}` : "",
    // i18n-exempt: served to a model
    names.length ? `Names to pick from: ${names.join(", ")}` : "",
    kept.length
      ? // i18n-exempt: served to a model
        `Already met, with pages of their own; they count for the rules: ${kept
          .map(
            ({ name, picks }) =>
              `${name} (${Object.values(picks)
                .flatMap((id) => word.get(id) ?? [])
                .join(", ")})`,
          )
          .join("; ")}`
      : "",
  ];
}

function fullPage(
  story: ApprovedStory,
  page: ApprovedPage,
  sceneId?: string,
  limit = PAGE_LIMIT,
  /** Where in a long page's words to start reading. */
  about: (page: ApprovedPage) => number = () => 0,
): string {
  const { content } = page;
  const { scene } = content;
  const { body } = content;
  const title = (id: string) => story.pages.find((other) => other.id === id)?.content.title;
  const links = content.links.flatMap((link) => {
    const to = title(link.to);
    // i18n-exempt: served to a model
    return to ? [`- ${link.label.trim() || "connected to"}: ${to}`] : [];
  });
  const lines = [
    // i18n-exempt: served to a model
    `## ${content.kind}: ${content.title} (id ${page.id}, ${page.draft ? "draft, not final" : `version ${page.version}`})`,
    // i18n-exempt: served to a model
    content.aliases.length ? `Also called: ${content.aliases.join(", ")}` : "",
    // i18n-exempt: served to a model
    content.want ? `Wants most: ${content.want}` : "",
    // i18n-exempt: served to a model
    content.block ? `In the way: ${content.block}` : "",
    // i18n-exempt: served to a model
    content.rule ? `Different here from our world: ${content.rule}` : "",
    secrecy(story, page, sceneId),
    // i18n-exempt: served to a model
    ...(facts(content).length ? ["Facts:", ...facts(content)] : []),
    ...(content.clues.length
      ? // i18n-exempt: served to a model
        ["What a player can find on it:", ...finds(story, content, sceneId)]
      : []),
    ...(content.lines.length
      ? [
          // i18n-exempt: served to a model
          "What they say in the game, outside the scenes. Of the lines whose conditions all hold, the one with the most conditions is said; among equals, any:",
          ...content.lines.map(
            ({ text, when }) =>
              // i18n-exempt: served to a model
              `- "${text}" ${when.length ? `(when ${when.join(" and ")})` : "(any time)"}`,
          ),
        ]
      : []),
    ...(content.cast ? castLines(content.cast) : []),
    // i18n-exempt: served to a model
    ...(links.length ? ["Connections:", ...links] : []),
  ];
  if (scene) {
    lines.push(
      // i18n-exempt: served to a model
      scene.synopsis ? `What happens: ${scene.synopsis}` : "",
      // i18n-exempt: served to a model
      ...(scene.beats.length
        ? ["Beats:", ...scene.beats.map((beat, i) => `${i + 1}. ${beat}`)]
        : []),
      // i18n-exempt: served to a model
      scene.condition ? `Plays only when: ${scene.condition}` : "",
      // i18n-exempt: served to a model
      scene.effects.length ? `Playing it changes: ${scene.effects.join("; ")}` : "",
      ...scene.choices.map((choice) => {
        // i18n-exempt: served to a model
        const gate = choice.condition ? ` (only when ${choice.condition})` : "";
        // i18n-exempt: served to a model
        const change = choice.effects.length ? ` (changes ${choice.effects.join("; ")})` : "";
        // i18n-exempt: served to a model
        const seen = choice.noticed ? ` The game shows it noticed: ${choice.noticed}` : "";
        // i18n-exempt: served to a model
        return `Choice "${choice.label}" leads to ${title(choice.to) ?? "a scene nobody has approved"}${gate}${change}.${seen}`;
      }),
      // i18n-exempt: served to a model
      scene.leadsTo ? `This leads to: ${scene.leadsTo}` : "",
    );
  }
  if (body.trim()) {
    // i18n-exempt: served to a model
    lines.push(scene ? "Script:" : "", clip(body, limit, about(page)));
  }
  return lines.filter((line) => line !== "").join("\n");
}

function shortPage(story: ApprovedStory, page: ApprovedPage, sceneId?: string): string {
  const said = facts(page.content);
  const lines = [
    `- ${page.content.kind}: ${page.content.title}`,
    secrecy(story, page, sceneId),
    ...said.slice(0, NEIGHBOR_FACTS),
    // i18n-exempt: served to a model
    said.length > NEIGHBOR_FACTS
      ? `- (${said.length - NEIGHBOR_FACTS} more facts on its page)`
      : "",
  ];
  return lines.filter((line) => line !== "").join("\n  ");
}

/** Where a text first names one of the pages for sure. */
const firstNaming = (
  text: string,
  index: ReturnType<typeof nameIndex>,
  ids: ReadonlySet<string>,
): number | undefined =>
  findMentions(text, index).find(({ sure, pageIds }) => sure && pageIds.some((id) => ids.has(id)))
    ?.from;

/** The pages a page touches: the ones it links to or names, and the ones that link to it or name it. */
export function neighbors(pages: readonly ApprovedPage[], ids: ReadonlySet<string>): string[] {
  const index = nameIndex(pages);
  const near = new Set<string>();
  for (const page of pages) {
    if (ids.has(page.id)) {
      for (const link of page.content.links) near.add(link.to);
      for (const { tells } of page.content.clues) if (tells) near.add(tells);
      for (const mention of findMentions(pageText(page.content), index, page.id))
        if (mention.sure) for (const id of mention.pageIds) near.add(id);
      for (const choice of page.content.scene?.choices ?? []) near.add(choice.to);
    } else if (
      page.content.links.some((link) => ids.has(link.to)) ||
      page.content.clues.some(({ tells }) => ids.has(tells)) ||
      firstNaming(pageText(page.content), index, ids) !== undefined
    )
      near.add(page.id);
  }
  return [...near].filter((id) => !ids.has(id) && pages.some((page) => page.id === id));
}

function valueWords(values: StoryValue[]): string {
  // i18n-exempt: served to a model
  if (values.length > 12)
    return `one of ${values.length} values, such as ${values.slice(0, 6).join(", ")}`;
  return values.join(" or ");
}

/** What can be true as a scene starts, for a model. */
function stateAt(story: ApprovedStory, sceneId: string): string {
  const walk = walkStory(story.outline, new Map(story.pages.map((p) => [p.id, p.content])));
  const entry = walk.scenes.get(sceneId);
  // i18n-exempt: served to a model
  const cut = "This story loops too far to follow every path, so other values may be possible too.";
  if (!entry) {
    if (walk.cut) return cut;
    // i18n-exempt: served to a model
    return "No path in the approved story reaches this scene yet, so nothing can be said about what is true when it starts.";
  }
  const names = Object.entries(entry.values);
  if (names.length === 0) return "";
  // i18n-exempt: served to a model
  return [
    "When this scene starts:",
    ...names.map(([name, v]) => `- ${name} is ${valueWords(v)}`),
    ...(walk.cut ? [cut] : []),
  ].join("\n");
}

const titled = ({ content, draft }: ApprovedPage): string =>
  // i18n-exempt: served to a model
  draft ? `${content.title} (draft)` : content.title;

const KIND_ORDER: StoryPageKind[] = [
  "character",
  "place",
  "group",
  "item",
  "term",
  "lore",
  "secret",
  "cast",
];

/** Every page's name, so a model knows what it can ask for. */
function contents(story: ApprovedStory): string {
  const lines = KIND_ORDER.flatMap((kind) => {
    const titles = story.pages.filter((p) => p.content.kind === kind).map(titled);
    return titles.length ? [`${kind}: ${titles.join(", ")}`] : [];
  });
  const byId = new Map(story.pages.map((page) => [page.id, page]));
  story.outline.chapters.forEach((chapter, index) => {
    const scenes = chapter.scenes.flatMap((id) =>
      [byId.get(id)].flatMap((page) => (page ? [titled(page)] : [])),
    );
    // i18n-exempt: served to a model
    const which = chapter.end ? "the end" : `chapter ${index + 1}`;
    const name = chapter.title ? `${which}, ${chapter.title}` : which;
    if (scenes.length) lines.push(`${name}: ${scenes.join(" > ")}`);
  });
  const placed = new Set(sceneOrder(story.outline));
  const loose = story.pages.filter((p) => p.content.scene && !placed.has(p.id));
  // i18n-exempt: served to a model
  if (loose.length) lines.push(`scenes in no chapter: ${loose.map(titled).join(", ")}`);
  return lines.join("\n");
}

export type StoryPack = {
  text: string;
  /** Every page whose words the text holds, with the version it held. */
  used: { pageId: string; version: number }[];
};

/**
 * One answer: the rules, the pages asked for in full, their neighbors' facts
 * in short, what can be true at the scene, and every other page's name. With
 * nothing asked for, the rules and the names.
 */
export function storyPack(
  story: ApprovedStory,
  ask: { pageIds: readonly string[]; sceneId?: string | undefined },
): StoryPack {
  return pack(story, story, ask);
}

/**
 * The approved story around a page someone is working on: the rules and every
 * page that page touches, in full. The page itself is read as `content` has
 * it, for what it names and where it plays, and is not in the answer.
 */
export function storyAround(
  approved: ApprovedStory,
  page: { id: string; content: StoryContent },
  /** Pages it is read with whether or not they touch it, such as the one the story is told on. */
  also: readonly string[] = [],
): StoryPack {
  const others = approved.pages.filter((other) => other.id !== page.id);
  return pack(
    { ...approved, pages: others },
    { ...approved, pages: [...others, { ...page, version: 0 }] },
    { pageIds: [page.id], ...(page.content.scene ? { sceneId: page.id } : {}), whole: true, also },
  );
}

/** `story` is what may be printed; `known` is what links and paths are read from. */
function pack(
  story: ApprovedStory,
  known: ApprovedStory,
  ask: {
    pageIds: readonly string[];
    sceneId?: string | undefined;
    whole?: boolean;
    also?: readonly string[];
  },
): StoryPack {
  const { pages } = story;
  const { sceneId } = ask;
  const wanted = new Set([...(sceneId ? [sceneId] : []), ...ask.pageIds]);
  const used = new Map<string, number>();
  const parts: string[] = [];
  let length = 0;
  const left: string[] = [];
  const add = (page: ApprovedPage, text: string) => {
    if (length + text.length > PACK_LIMIT) {
      left.push(page.content.title);
      return;
    }
    length += text.length;
    parts.push(text);
    used.set(page.id, page.version);
  };
  const section = (
    heading: string,
    list: ApprovedPage[],
    render: (page: ApprovedPage) => string,
  ) => {
    if (list.length === 0) return;
    parts.push(heading);
    for (const page of list) add(page, render(page));
  };

  const rules = pages.filter((page) => page.content.kind === "rules" && !wanted.has(page.id));
  const full = [...wanted].flatMap((id) => pages.find((page) => page.id === id) ?? []);
  const near = [...new Set([...(ask.also ?? []), ...neighbors(known.pages, wanted)])].flatMap(
    (id) => pages.find((page) => page.id === id) ?? [],
  );
  const index = nameIndex(known.pages);
  const about = (page: ApprovedPage) => firstNaming(page.content.body, index, wanted) ?? 0;
  // i18n-exempt: served to a model
  section("# Rules that nothing may break", rules, (page) => fullPage(story, page, sceneId));
  // i18n-exempt: served to a model
  section("# The pages you asked for", full, (page) =>
    fullPage(story, page, sceneId, full.length === 1 ? ALONE_LIMIT : PAGE_LIMIT),
  );
  if (sceneId) parts.push(stateAt(known, sceneId));
  section(
    // i18n-exempt: served to a model
    ask.whole ? "# Connected pages" : "# Connected pages, in short",
    near.filter((page) => page.content.kind !== "rules"),
    (page) =>
      ask.whole
        ? fullPage(story, page, sceneId, PAGE_LIMIT, about)
        : shortPage(story, page, sceneId),
  );
  if (left.length) {
    // i18n-exempt: served to a model
    parts.push(
      `Left out because the answer was full: ${left.join(", ")}. Read them in a separate call.`,
    );
  }
  // i18n-exempt: served to a model
  parts.push(
    `# Every ${pages.some(({ draft }) => draft) ? "" : "approved "}page\n${contents(story) || "None yet."}`,
  );
  return {
    text: parts.filter((part) => part !== "").join("\n\n"),
    used: [...used].map(([pageId, version]) => ({ pageId, version })),
  };
}

/** Pages whose name or words hold every word of the query, best first. */
export function searchStory(story: ApprovedStory, query: string): ApprovedPage[] {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  const scored = story.pages.flatMap((page) => {
    const names = [page.content.title, ...page.content.aliases].join(" ").toLowerCase();
    const all = `${names}\n${pageText(page.content).toLowerCase()}`;
    if (!words.every((word) => all.includes(word))) return [];
    return [{ page, score: words.filter((word) => names.includes(word)).length }];
  });
  return scored.sort((a, b) => b.score - a.score).map(({ page }) => page);
}

/** What text a helper wrote gets wrong that no AI is needed to see: near-miss names and early secrets. */
export function textProblems(
  story: ApprovedStory,
  text: string,
  sceneId?: string,
): { misspelled: { word: string; name: string }[]; early: string[] } {
  const titles = new Map(story.pages.map((page) => [page.id, page.content]));
  const misspelled = new Map<string, string>();
  const early = new Set<string>();
  for (const mention of findMentions(text, nameIndex(story.pages))) {
    for (const id of mention.pageIds) {
      const content = titles.get(id);
      if (!content) continue;
      if (!mention.sure) misspelled.set(mention.quote, content.title);
      else if (content.kind === "secret" && !secretIsOut(story.outline, content, sceneId))
        early.add(content.title);
    }
  }
  return { misspelled: [...misspelled].map(([word, name]) => ({ word, name })), early: [...early] };
}
