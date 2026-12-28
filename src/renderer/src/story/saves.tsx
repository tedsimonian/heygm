import * as m from "@shared/i18n/messages.generated";
import {
  type StoryBook,
  type StoryContent,
  type StoryPage,
  storyPageState,
} from "@shared/story/types";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Button } from "../design";
import { focusWithRing } from "../design/focus";
import { kindWord } from "./storyWords";
import { useAutosave } from "./useAutosave";

/** What each open field saves, so a press that reads the story reads what is typed. */
export type Saves = Set<() => Promise<number | null>>;
export const SavesContext = createContext<Saves>(new Set());

/** Saves every page that is being typed on: false when one did not land. */
export async function saveAll(saves: Saves): Promise<boolean> {
  const kept = await Promise.all([...saves].map((save) => save()));
  return kept.every((revision) => revision !== null);
}

/** One page's draft, typed here and saved as typing rests. */
export function usePageDraft(projectId: string, page: StoryPage) {
  const draft = useAutosave(
    { value: page.draft, revision: page.revision },
    async (value: StoryContent, revision) => {
      // A name being typed over is empty for a moment; the page keeps one.
      const title = value.title.trim() || m.storyUntitled({ kind: kindWord(value.kind) });
      const answer = await window.heygm.story.savePage({
        projectId,
        page: { id: page.id, revision },
        draft: { ...value, title },
      });
      return answer.saved ? { saved: true, revision: answer.revision } : { saved: false };
    },
  );
  const { value, change, flush } = draft;
  const saves = useContext(SavesContext);
  useEffect(() => {
    saves.add(flush);
    return () => {
      saves.delete(flush);
    };
  }, [saves, flush]);
  return { ...draft, set: (part: Partial<StoryContent>) => change({ ...value, ...part }) };
}

/** Changes a page as it stands now, after everything typed is saved. */
export async function changePage(
  saves: Saves,
  projectId: string,
  pageId: string,
  next: (draft: StoryContent) => StoryContent,
): Promise<boolean> {
  if (!(await saveAll(saves))) return false;
  const { story } = window.heygm;
  const page = (await story.book(projectId)).pages.find(({ id }) => id === pageId);
  if (!page) return false;
  const answer = await story.savePage({
    projectId,
    page: { id: pageId, revision: page.revision },
    draft: next(page.draft),
  });
  return answer.saved;
}

let outlineSave: Promise<unknown> = Promise.resolve();

/** Changes the book's own shape as it stands now, one change after another, so quick presses all land. */
export function changeOutline(
  projectId: string,
  next: (outline: StoryBook["outline"]) => StoryBook["outline"],
): Promise<boolean> {
  const { story } = window.heygm;
  const change = async () => {
    for (let tries = 0; tries < 3; tries++) {
      const { outline, revision } = await story.book(projectId);
      const answer = await story.saveOutline({ projectId, outline: next(outline), revision });
      if (answer.saved) return true;
    }
    return false;
  };
  const saved = outlineSave.then(change, change);
  outlineSave = saved;
  return saved;
}

/** What went wrong with a save, and the person's choice when the words moved under them. */
export function SaveTrouble({
  trouble,
  onKeep,
  onTake,
}: {
  trouble: "moved" | "failed" | null;
  onKeep: () => void;
  onTake: () => void;
}) {
  if (trouble === "failed") return <p role="alert">{m.storySaveFailed()}</p>;
  if (trouble !== "moved") return null;
  return (
    <div role="alert" data-story-row="wrap">
      <span>{m.storyMoved()}</span>
      <Button size="sm" variant="secondary" onClick={onKeep}>
        {m.storyMovedKeep()}
      </Button>
      <Button size="sm" variant="ghost" onClick={onTake}>
        {m.storyMovedTake()}
      </Button>
    </div>
  );
}

/** The click that lets helpers see a page as it stands; gone once they do. */
export function ApprovePage({
  page,
  flush,
  disabled = false,
  size,
}: {
  page: StoryPage;
  flush: () => Promise<number | null>;
  disabled?: boolean;
  size?: "sm";
}) {
  if (page.draft.kind === "note" || storyPageState(page) === "approved") return null;
  return <Approve page={page} flush={flush} disabled={disabled} size={size} />;
}

/** The button goes once it is pressed, and the keyboard goes on beside it. */
const besideApprove = (gone: HTMLElement | null) => {
  const near = gone?.closest("[data-story-box], article, section");
  return (
    near?.querySelector<HTMLElement>("[data-story-edit], [data-story-roll]") ??
    near?.querySelector<HTMLElement>("button")
  );
};

function Approve({
  page,
  flush,
  disabled,
  size,
}: {
  page: StoryPage;
  flush: () => Promise<number | null>;
  disabled: boolean;
  size: "sm" | undefined;
}) {
  const [busy, setBusy] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const approve = async () => {
    const next = besideApprove(button.current);
    setBusy(true);
    try {
      const revision = await flush();
      if (revision === null) return;
      await window.heygm.story.approve({ pageId: page.id, revision });
      const held = document.activeElement;
      if (next && (held === document.body || held === button.current)) focusWithRing(next);
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button
      ref={button}
      variant={size ? "secondary" : "primary"}
      {...(size ? { size, "aria-label": m.storyApproveNamed({ name: page.draft.title }) } : {})}
      data-story-approve=""
      disabled={disabled}
      pending={busy}
      onClick={() => void approve()}
    >
      {size
        ? m.storyApprove()
        : page.draft.kind === "scene"
          ? m.storyApproveScene()
          : m.storyApprovePage()}
    </Button>
  );
}
