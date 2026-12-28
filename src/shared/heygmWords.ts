import * as m from "./i18n/messages.generated.ts";
import type { WordPattern } from "./wordMatch.ts";

/**
 * HeyGM's own words and what each means (docs/words.md): the one list the
 * underlines in the window, in card pages and the word list all read. A
 * word's forms are one message, separated by `|`, the first the name its card
 * shows. A small letter in a form also matches a capital; a capital only
 * itself, which keeps out a common word that is HeyGM's only as a title. Its
 * text says what it is in one or two short sentences.
 */
export const WORD_GROUPS = ["people", "game", "work", "ai"] as const;
export type WordGroup = (typeof WORD_GROUPS)[number];

type WordRow = {
  group: WordGroup;
  /**
   * A word a game has too, such as a token to collect or a skill to level:
   * underlined only where the screen talks about HeyGM itself.
   */
  settingsOnly?: true;
  forms: () => string;
  text: () => string;
};

const WORDS = {
  gm: { group: "people", forms: m.wordGmForms, text: m.wordGmText },
  helper: { group: "people", forms: m.wordHelperForms, text: m.wordHelperText },
  design: { group: "people", forms: m.wordDesignForms, text: m.wordDesignText },
  story: { group: "people", forms: m.wordStoryForms, text: m.wordStoryText },
  levels: { group: "people", forms: m.wordLevelsForms, text: m.wordLevelsText },
  ui: { group: "people", forms: m.wordUiForms, text: m.wordUiText },
  sound: { group: "people", forms: m.wordSoundForms, text: m.wordSoundText },
  art: { group: "people", forms: m.wordArtForms, text: m.wordArtText },
  animation: { group: "people", forms: m.wordAnimationForms, text: m.wordAnimationText },
  code: { group: "people", forms: m.wordCodeForms, text: m.wordCodeText },
  tests: { group: "people", forms: m.wordTestsForms, text: m.wordTestsText },
  release: { group: "people", forms: m.wordReleaseForms, text: m.wordReleaseText },
  random: { group: "people", forms: m.wordRandomForms, text: m.wordRandomText },
  engine: { group: "game", forms: m.wordEngineForms, text: m.wordEngineText },
  prototype: { group: "game", forms: m.wordPrototypeForms, text: m.wordPrototypeText },
  demo: { group: "game", forms: m.wordDemoForms, text: m.wordDemoText },
  playtest: { group: "game", forms: m.wordPlaytestForms, text: m.wordPlaytestText },
  backlog: { group: "work", forms: m.wordBacklogForms, text: m.wordBacklogText },
  workingCopy: { group: "work", forms: m.wordWorkingCopyForms, text: m.wordWorkingCopyText },
  repository: { group: "work", forms: m.wordRepositoryForms, text: m.wordRepositoryText },
  pullRequest: { group: "work", forms: m.wordPullRequestForms, text: m.wordPullRequestText },
  branch: {
    group: "work",
    settingsOnly: true,
    forms: m.wordBranchForms,
    text: m.wordBranchText,
  },
  commit: {
    group: "work",
    settingsOnly: true,
    forms: m.wordCommitForms,
    text: m.wordCommitText,
  },
  merge: { group: "work", settingsOnly: true, forms: m.wordMergeForms, text: m.wordMergeText },
  rigor: { group: "work", settingsOnly: true, forms: m.wordRigorForms, text: m.wordRigorText },
  automation: { group: "work", forms: m.wordAutomationForms, text: m.wordAutomationText },
  runbook: { group: "work", forms: m.wordRunbookForms, text: m.wordRunbookText },
  model: { group: "ai", settingsOnly: true, forms: m.wordModelForms, text: m.wordModelText },
  reasoning: {
    group: "ai",
    settingsOnly: true,
    forms: m.wordReasoningForms,
    text: m.wordReasoningText,
  },
  token: { group: "ai", settingsOnly: true, forms: m.wordTokenForms, text: m.wordTokenText },
  allowance: { group: "ai", forms: m.wordAllowanceForms, text: m.wordAllowanceText },
  costLimit: { group: "ai", forms: m.wordCostLimitForms, text: m.wordCostLimitText },
  provider: {
    group: "ai",
    settingsOnly: true,
    forms: m.wordProviderForms,
    text: m.wordProviderText,
  },
  skill: { group: "ai", settingsOnly: true, forms: m.wordSkillForms, text: m.wordSkillText },
  mcp: { group: "ai", forms: m.wordMcpForms, text: m.wordMcpText },
  hook: { group: "ai", settingsOnly: true, forms: m.wordHookForms, text: m.wordHookText },
  panel: { group: "ai", settingsOnly: true, forms: m.wordPanelForms, text: m.wordPanelText },
  secret: { group: "ai", settingsOnly: true, forms: m.wordSecretForms, text: m.wordSecretText },
} as const satisfies Record<string, WordRow>;

export type WordId = keyof typeof WORDS;
export const WORD_IDS = Object.keys(WORDS) as WordId[];

const row = (id: WordId): WordRow => WORDS[id];

export function isWordId(id: string): id is WordId {
  return Object.hasOwn(WORDS, id);
}

/** Every way the word is written in the language spoken now, its name first. */
export function wordForms(id: WordId): string[] {
  return row(id).forms().split("|");
}

/** The word as its card and the list show it. */
export function wordName(id: WordId): string {
  return wordForms(id)[0] ?? id;
}

export function wordText(id: WordId): string {
  return row(id).text();
}

export function wordsIn(group: WordGroup): WordId[] {
  return WORD_IDS.filter((id) => row(id).group === group);
}

export function isSettingsOnly(id: WordId): boolean {
  return row(id).settingsOnly === true;
}

/** Letters that stand in words split by spaces; Chinese, Japanese and Korean words touch their neighbours. */
const LETTER = "[\\p{Script=Latin}\\p{Script=Cyrillic}\\p{Script=Arabic}\\p{M}\\p{N}_]";

/** Whether a word is what `search` looks for: it, or a word in its meaning, starts so. */
export function wordAnswers(id: WordId, search: string): boolean {
  const typed = search.trim().toLowerCase();
  const start = new RegExp(`(?<!${LETTER})${typed.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&")}`, "u");
  return [...wordForms(id), wordText(id)].some((words) => start.test(words.toLowerCase()));
}

/** A form as written, each word also with a capital where a sentence or a title starts with it. */
function withCapitals(form: string): string {
  const escaped = (text: string) => text.replace(/[\\^$.*+?()[\]{}|/]/g, "\\$&");
  return form
    .split(" ")
    .map((word) => {
      const [first = "", ...rest] = word;
      const high = first.toUpperCase();
      const start = high !== first && high.length === 1 ? `[${first}${high}]` : escaped(first);
      return start + escaped(rest.join(""));
    })
    .join("\\s+");
}

/** Built with the `u` flag. A word inside a longer one, a path or an address is no match. */
export function wordPattern(ids: readonly WordId[]): WordPattern {
  const longest = (id: WordId) => Math.max(...wordForms(id).map((form) => form.length));
  const sorted = [...ids].sort((a, b) => longest(b) - longest(a));
  const groups = sorted.map(
    (id) =>
      `(${wordForms(id)
        .sort((a, b) => b.length - a.length)
        .map(withCapitals)
        .join("|")})`,
  );
  return {
    source: `(?<!${LETTER}|${LETTER}[-./@])(?:${groups.join("|")})(?!${LETTER}|[-./@]${LETTER})`,
    ids: sorted,
  };
}
