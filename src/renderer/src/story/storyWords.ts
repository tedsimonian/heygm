import * as m from "@shared/i18n/messages.generated";
import type { StoryProblem } from "@shared/story/checks";
import type {
  StoryPageKind,
  StoryPageState,
  StoryVariable,
  StoryWriterFailure,
} from "@shared/story/types";

/** The Story screen's words for each typed fact the story holds. */

const KINDS: Record<StoryPageKind, () => string> = {
  rules: m.storyKindRules,
  character: m.storyKindCharacter,
  place: m.storyKindPlace,
  group: m.storyKindGroup,
  item: m.storyKindItem,
  term: m.storyKindTerm,
  lore: m.storyKindLore,
  secret: m.storyKindSecret,
  scene: m.storyKindScene,
  cast: m.storyKindCast,
  note: m.storyKindNote,
};
export const kindWord = (kind: StoryPageKind): string => KINDS[kind]();

const STATES: Record<StoryPageState, () => string> = {
  draft: m.storyStateDraft,
  changed: m.storyStateChanged,
  approved: m.storyStateApproved,
};
export const stateWord = (state: StoryPageState): string => STATES[state]();

const FAILURES: Record<StoryWriterFailure, () => string> = {
  "no-model": m.storyFailedNoModel,
  "model-gone": m.storyFailedModelGone,
  timeout: m.storyFailedTimeout,
  provider: m.storyFailedProvider,
  unreadable: m.storyFailedUnreadable,
};
export const failureWords = (failure: StoryWriterFailure): string => FAILURES[failure]();

export function problemWords(problem: StoryProblem): string {
  switch (problem.code) {
    case "misspelled":
      return m.storyProblemMisspelled({ word: problem.word, name: problem.name });
    case "two-names":
      return m.storyProblemTwoNames();
    case "link-gone":
      return m.storyProblemLinkGone();
    case "choice-open":
      return m.storyProblemChoiceOpen({ choice: problem.choice });
    case "unreachable":
      return m.storyProblemUnreachable();
    case "secret-open":
      return m.storyProblemSecretOpen();
    case "unreadable":
      return m.storyProblemUnreadable({ expression: problem.expression });
    case "mismatch":
      return m.storyProblemMismatch({ expression: problem.expression });
    case "unknown-name":
      return m.storyProblemUnknownName({ expression: problem.expression, name: problem.name });
    case "never-changes":
      return m.storyProblemNeverChanges({ name: problem.name });
    case "never-used":
      return m.storyProblemNeverUsed({ name: problem.name });
  }
}

/** What somebody waits for before saying a line, in the person's own words where they gave some. */
export function whenWords(condition: string, variables: readonly StoryVariable[]): string {
  const held = variables.find(({ id }) => id === condition.trim());
  if (held) return held.description.trim() || held.id;
  const [, name, value] = /^(\w+) == (\w+)$/.exec(condition.trim()) ?? [];
  const list = variables.find(({ id, type }) => id === name && type === "enum");
  return list && value ? `${list.description.trim() || list.id}: ${value}` : condition;
}

/** The name in a model's `provider/id`: what follows the last slash. */
export const modelWord = (model: string): string => model.slice(model.lastIndexOf("/") + 1);
