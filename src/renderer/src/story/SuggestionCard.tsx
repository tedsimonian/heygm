import * as m from "@shared/i18n/messages.generated";
import type { StoryChange, StoryContent, StorySuggestion } from "@shared/story/types";
import { useState } from "react";
import { Button } from "../design";
import { modelWord } from "./storyWords";

type Shown = { title: string; now?: string | undefined; next: string };

/** Each part a suggestion changes, beside what the draft says now where it would replace it. */
function shownParts(change: StoryChange, draft: StoryContent | undefined): Shown[] {
  const replaced = (title: string, next: string | undefined, now: string | undefined): Shown[] =>
    next === undefined || next === now ? [] : [{ title, now: now || undefined, next }];
  const added = (title: string, lines: string[] | undefined): Shown[] =>
    lines?.length ? [{ title, next: lines.join("\n") }] : [];
  return [
    ...replaced(m.storyPageTitle(), change.title, draft?.title),
    ...added(m.storyAliases(), change.addAliases),
    ...replaced(m.storySynopsis(), change.synopsis, draft?.scene?.synopsis),
    ...replaced(m.storyBeats(), change.beats?.join("\n"), draft?.scene?.beats.join("\n")),
    ...replaced(
      draft?.kind === "scene" || change.kind === "scene" ? m.storyScript() : m.storyBody(),
      change.body,
      draft?.body,
    ),
    ...added(
      m.storyKeep(),
      change.addFacts?.map((fact) =>
        fact.truth === "believed" ? `${fact.text} (${m.storyBelieved()})` : fact.text,
      ),
    ),
    ...added(
      m.storyFindsOn(),
      change.addClues?.map(({ text }) => text),
    ),
    ...added(
      m.storyLinesSaid(),
      change.addLines?.map(({ text }) => text),
    ),
  ];
}

/** Something AI wrote, for the person to use or decline. */
export function SuggestionCard({
  suggestion,
  draft,
  onAnswer,
}: {
  suggestion: StorySuggestion;
  draft?: StoryContent | undefined;
  onAnswer: (use: boolean) => Promise<void>;
}) {
  const [busy, setBusy] = useState(false);
  const answer = (use: boolean) => {
    setBusy(true);
    void onAnswer(use).finally(() => setBusy(false));
  };
  return (
    <section data-story-suggestion={suggestion.id} aria-label={m.storySuggestion()} tabIndex={-1}>
      <div data-story-hint="">
        {suggestion.by === "writer"
          ? m.storyFromWriter({ model: modelWord(suggestion.model ?? "") })
          : m.storyFromHelper()}
      </div>
      {suggestion.note ? <p>{suggestion.note}</p> : null}
      {shownParts(suggestion.change, draft).map((part) => (
        <div key={part.title} data-story-part="">
          <div data-story-label="">{part.title}</div>
          {part.now ? (
            <details>
              <summary>{m.storySuggestedNow()}</summary>
              <div data-story-words="now">{part.now}</div>
            </details>
          ) : null}
          <div data-story-words="next">{part.next}</div>
        </div>
      ))}
      <div data-story-row="">
        <Button size="sm" variant="primary" disabled={busy} onClick={() => answer(true)}>
          {m.storySuggestionUse()}
        </Button>
        <Button size="sm" variant="ghost" disabled={busy} onClick={() => answer(false)}>
          {m.storySuggestionDecline()}
        </Button>
      </div>
      <div data-story-hint="">{m.storySuggestionUseHint()}</div>
    </section>
  );
}
