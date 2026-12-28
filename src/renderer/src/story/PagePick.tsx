import * as m from "@shared/i18n/messages.generated";
import {
  emptyContent,
  type StoryBook,
  type StoryContent,
  type StoryPageKind,
} from "@shared/story/types";
import { useState } from "react";
import { Input } from "../design";
import { changePage, type Saves } from "./saves";
import { kindWord } from "./storyWords";

/** A page that is there, or a new one with a name. */
export type PickedPage = { id: string } | { kind: StoryPageKind; name: string };

export const picked = (page: PickedPage): boolean =>
  "id" in page ? page.id !== "" : page.name.trim() !== "";

/** Changes the picked page, or makes it first. */
export async function changePicked(
  saves: Saves,
  projectId: string,
  page: PickedPage,
  next: (draft: StoryContent) => StoryContent,
): Promise<boolean> {
  if ("id" in page) return changePage(saves, projectId, page.id, next);
  const draft = next(emptyContent(page.kind, page.name.trim()));
  return (await window.heygm.story.savePage({ projectId, draft })).saved;
}

/** Picks one of the story's pages, or names a new one on the spot. */
export function PagePick({
  label,
  kinds,
  book,
  page,
  onPage,
}: {
  label: string;
  kinds: readonly StoryPageKind[];
  book: StoryBook;
  page: PickedPage;
  onPage: (page: PickedPage) => void;
}) {
  const [name, setName] = useState("");
  return (
    <>
      <select
        data-story-select=""
        aria-label={label}
        value={"id" in page ? page.id : `new ${page.kind}`}
        onChange={(event) => {
          const { value } = event.target;
          const kind = kinds.find((held) => value === `new ${held}`);
          onPage(kind ? { kind, name } : { id: value });
        }}
      >
        <option value="">{label}</option>
        <optgroup label={m.storyPickNew()}>
          {kinds.map((kind) => (
            <option key={kind} value={`new ${kind}`}>
              {m.storyPickNewKind({ kind: kindWord(kind) })}
            </option>
          ))}
        </optgroup>
        {kinds.map((kind) => {
          const held = book.pages.filter(({ draft }) => draft.kind === kind);
          return held.length ? (
            <optgroup key={kind} label={kindWord(kind)}>
              {held.map(({ id, draft }) => (
                <option key={id} value={id}>
                  {draft.title}
                </option>
              ))}
            </optgroup>
          ) : null;
        })}
      </select>
      {"id" in page ? null : (
        <Input
          autoFocus
          aria-label={m.storyPageTitle()}
          placeholder={m.storyPickName()}
          value={name}
          onChange={(event) => {
            setName(event.target.value);
            onPage({ ...page, name: event.target.value });
          }}
        />
      )}
    </>
  );
}
