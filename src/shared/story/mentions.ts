// Adapted from Story Boarder (https://github.com/patricksimonian/story-boarder, commit 5a70620),
// Apache License 2.0; its text is in LICENSE-story-boarder.txt beside this file.
// Changed for HeyGM: it reads HeyGM's pages, a name is a page's title or alias only, and
// a phrase is a match or a near miss, with no model's rulings in between.
import { pageText, type StoryContent } from "./types";

/** A page as the matcher needs it: its id and the content to read. */
export type NamedPage = { id: string; content: StoryContent };

/** Where text names a page: as written (`sure`), or one or two letters off. */
export interface Mention {
  from: number;
  to: number;
  quote: string;
  /** More than one only when one name belongs to two pages. */
  pageIds: string[];
  sure: boolean;
}

interface Entry {
  words: string[];
  /** Between words, white space removed: `:` in "Cold Open: Lowmarket". */
  gaps: string[];
  pageId: string;
}

export interface NameIndex {
  entries: Entry[];
  /** Words too common to be a misspelled name. */
  common: Set<string>;
}

const at = <T>(list: readonly T[], index: number): T => list[index] as T;
const cell = (rows: number[][], i: number, j: number) => rows[i]?.[j] ?? 0;

const ARTICLES = new Set(["the", "a", "an"]);

const COMMON = [
  "the",
  "a",
  "an",
  "and",
  "or",
  "but",
  "of",
  "to",
  "in",
  "on",
  "at",
  "by",
  "for",
  "with",
  "from",
  "into",
  "over",
  "under",
  "that",
  "this",
  "these",
  "those",
  "it",
  "its",
  "he",
  "she",
  "they",
  "them",
  "his",
  "her",
  "their",
  "him",
  "was",
  "were",
  "is",
  "are",
  "be",
  "been",
  "had",
  "has",
  "have",
  "did",
  "does",
  "do",
  "not",
  "no",
  "yes",
  "as",
  "so",
  "if",
  "then",
  "than",
  "when",
  "where",
  "what",
  "who",
  "how",
  "why",
  "which",
  "there",
  "here",
  "out",
  "up",
  "down",
  "back",
  "once",
  "one",
  "two",
  "all",
  "any",
  "some",
  "more",
  "most",
  "very",
  "just",
  "only",
  "even",
  "still",
  "again",
  "never",
  "ever",
  "now",
  "said",
  "says",
  "came",
  "come",
  "went",
  "go",
  "got",
  "get",
  "made",
  "make",
  "like",
  "will",
  "would",
  "could",
  "should",
  "can",
  "may",
  "might",
  "must",
  "about",
  "after",
  "before",
  "through",
  "between",
  "against",
  "off",
  "own",
  "same",
  "other",
  "each",
  "every",
  "both",
  "few",
  "many",
  "much",
  "too",
  "also",
  "well",
  "way",
  "time",
  "day",
  "night",
  "man",
  "men",
  "woman",
  "door",
  "hand",
  "eyes",
  "face",
];

const WORD = /[\p{L}\p{N}_]+(?:['’-][\p{L}\p{N}_]+)*/gu;

interface Token {
  text: string;
  start: number;
  end: number;
}

function tokenize(text: string): Token[] {
  const tokens: Token[] = [];
  for (const match of text.matchAll(WORD)) {
    tokens.push({ text: match[0], start: match.index, end: match.index + match[0].length });
  }
  return tokens;
}

/** A word as compared: lower case, straight apostrophe, possessive dropped. */
function norm(word: string): string {
  return word
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/'s$|'$/, "");
}

const isUpper = (ch: string) => ch !== ch.toLowerCase() && ch === ch.toUpperCase();

function entryFor(term: string, pageId: string): Entry | undefined {
  const tokens = tokenize(term);
  if (tokens.length === 0) return undefined;
  const gaps: string[] = [];
  for (let i = 1; i < tokens.length; i++)
    gaps.push(term.slice(at(tokens, i - 1).end, at(tokens, i).start).replace(/\s+/g, ""));
  return { words: tokens.map((t) => t.text), gaps, pageId };
}

/**
 * The forms a title is also found in: without its article ("The Keepers"
 * is named as "Keepers"), and with its last word in the other number
 * ("the Keeper role" names The Keepers). Derived from the title, never
 * guessed. A bare form is made only when the title writes it as a name —
 * "The Keepers" gives "Keepers", but "The seed" gives nothing, because
 * "seed" in prose is a seed — and only for words of four or more letters,
 * so a short title does not turn every near word into itself.
 */
export function titleVariants(title: string): string[] {
  const out = new Set<string>();
  const trimmed = title.trim();
  const bare = trimmed.replace(/^(the|a|an)\s+/i, "");
  const bareIsName = bare !== trimmed && /^\p{Lu}/u.test(bare);
  for (const base of new Set([trimmed, ...(bare === trimmed || bareIsName ? [bare] : [])])) {
    if (!base) continue;
    out.add(base);
    const words = base.split(/\s+/);
    const last = words.at(-1) ?? "";
    if (last.length < 4) continue;
    const numbered: string[] = [];
    if (/ies$/i.test(last)) numbered.push(last.replace(/ies$/i, "y"));
    else if (/(s|x|z|ch|sh)es$/i.test(last)) numbered.push(last.replace(/es$/i, ""));
    else if (/[^s]s$/i.test(last)) numbered.push(last.slice(0, -1));
    else if (/[^aeiou]y$/i.test(last)) numbered.push(last.replace(/y$/i, "ies"));
    else if (/(s|x|z|ch|sh)$/i.test(last)) numbered.push(`${last}es`);
    else numbered.push(`${last}s`);
    for (const form of numbered) {
      if (form.length < 3) continue;
      out.add([...words.slice(0, -1), form].join(" "));
    }
  }
  out.delete(trimmed);
  return [...out];
}

/** Every name the story knows, ready to be found in text. */
export function nameIndex(pages: readonly NamedPage[]): NameIndex {
  const entries: Entry[] = [];
  for (const { id, content } of pages) {
    const names = [content.title, ...titleVariants(content.title), ...content.aliases];
    for (const name of new Set(names)) {
      const entry = entryFor(name, id);
      if (entry) entries.push(entry);
    }
  }
  return { entries, common: commonWords(pages) };
}

/** The fixed function words plus the story's own most frequent, so a name like "Will" stays quiet. */
function commonWords(pages: readonly NamedPage[]): Set<string> {
  const counts = new Map<string, number>();
  for (const { content } of pages) {
    for (const token of tokenize(pageText(content))) {
      const word = norm(token.text);
      counts.set(word, (counts.get(word) ?? 0) + 1);
    }
  }
  const frequent = [...counts.entries()]
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 100)
    .map(([word]) => word);
  return new Set([...COMMON, ...frequent]);
}

/** Every place `text` names a page, `self` left out. */
export function findMentions(text: string, index: NameIndex, self?: string): Mention[] {
  const tokens = tokenize(text);
  const byFirst = new Map<string, Entry[]>();
  for (const entry of index.entries) {
    const first = norm(at(entry.words, 0));
    byFirst.set(first, [...(byFirst.get(first) ?? []), entry]);
  }
  const found: Mention[] = [];
  const add = (from: Token, to: Token, entries: Entry[], sure: boolean) => {
    const pageIds = [...new Set(entries.map((entry) => entry.pageId))].filter((id) => id !== self);
    if (pageIds.length)
      found.push({
        from: from.start,
        to: to.end,
        quote: text.slice(from.start, to.end),
        pageIds,
        sure,
      });
  };
  const loose: Token[] = [];
  for (let i = 0; i < tokens.length; i++) {
    const token = at(tokens, i);
    const candidates = (byFirst.get(norm(token.text)) ?? []).filter((entry) =>
      matchesAt(entry, tokens, i, text),
    );
    if (candidates.length === 0) {
      loose.push(token);
      continue;
    }
    const longest = Math.max(...candidates.map((entry) => entry.words.length));
    const last = at(tokens, i + longest - 1);
    add(
      token,
      last,
      candidates.filter((entry) => entry.words.length === longest),
      true,
    );
    i += longest - 1;
  }
  for (const token of loose) {
    const near = nearest(token.text, index);
    if (near.length) add(token, token, near, false);
  }
  return found.sort((a, b) => a.from - b.from);
}

/** The one-word names closest to a word that is one or two letters off. */
function nearest(text: string, index: NameIndex): Entry[] {
  const word = norm(text);
  if (word.length < 4 || index.common.has(word)) return [];
  let best = Number.POSITIVE_INFINITY;
  let near: Entry[] = [];
  for (const entry of index.entries) {
    if (entry.words.length !== 1) continue;
    const name = at(entry.words, 0);
    if (isUpper(name.charAt(0)) && !isUpper(text.charAt(0))) continue;
    const term = norm(name);
    const allowed = term.length <= 5 ? 1 : 2;
    if (Math.abs(term.length - word.length) > allowed) continue;
    const distance = editDistance(word, term, allowed);
    if (distance === 0 || distance > allowed || distance > best) continue;
    near = distance < best ? [entry] : [...near, entry];
    best = distance;
  }
  return near;
}

function matchesAt(entry: Entry, tokens: Token[], start: number, text: string): boolean {
  if (start + entry.words.length > tokens.length) return false;
  for (let k = 0; k < entry.words.length; k++) {
    const want = at(entry.words, k);
    const have = at(tokens, start + k).text;
    if (norm(want) !== norm(have)) return false;
    if (isUpper(want.charAt(0)) && !ARTICLES.has(want.toLowerCase()) && !isUpper(have.charAt(0)))
      return false;
    if (k > 0) {
      const gap = text
        .slice(at(tokens, start + k - 1).end, at(tokens, start + k).start)
        .replace(/\s+/g, "");
      if (gap !== entry.gaps[k - 1]) return false;
    }
  }
  return true;
}

/**
 * Edit distance where swapping two neighbours costs one, since that is
 * the typo fingers make most ("Daila" for "Dalia"). Abandoned early once
 * every path exceeds `limit`.
 */
export function editDistance(a: string, b: string, limit: number): number {
  if (a === b) return 0;
  const rows: number[][] = [Array.from({ length: b.length + 1 }, (_, j) => j)];
  for (let i = 1; i <= a.length; i++) {
    const current = [i];
    let rowMin = i;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let value = Math.min(
        cell(rows, i - 1, j) + 1,
        (current[j - 1] ?? 0) + 1,
        cell(rows, i - 1, j - 1) + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        value = Math.min(value, cell(rows, i - 2, j - 2) + 1);
      }
      current.push(value);
      if (value < rowMin) rowMin = value;
    }
    if (rowMin > limit) return limit + 1;
    rows.push(current);
  }
  return cell(rows, a.length, b.length);
}

/** For each page, the other pages whose words name it. */
export function namedBy(pages: readonly NamedPage[]): Map<string, Set<string>> {
  const index = nameIndex(pages);
  const sites = new Map<string, Set<string>>();
  for (const page of pages) {
    for (const mention of findMentions(pageText(page.content), index, page.id)) {
      if (!mention.sure) continue;
      for (const id of mention.pageIds) sites.set(id, (sites.get(id) ?? new Set()).add(page.id));
    }
  }
  return sites;
}
