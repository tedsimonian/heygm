import type {
  StoryBook,
  StoryChecked,
  StoryModelRef,
  StoryOnPurpose,
  StoryOutline,
  StoryPageSave,
  StorySaved,
  StoryShelf,
  StoryWriteAsk,
  StoryWriterView,
  StoryWritten,
} from "./types";

/** Each project's story, as the window asks the core for it (docs/story.md). */
export type StoryApi = {
  shelf: () => Promise<StoryShelf>;
  book: (projectId: string) => Promise<StoryBook>;
  saveOutline: (save: {
    projectId: string;
    outline: StoryOutline;
    revision: number;
  }) => Promise<StorySaved>;
  savePage: (save: StoryPageSave) => Promise<StorySaved>;
  approve: (page: { pageId: string; revision: number }) => Promise<StorySaved>;
  remove: (page: { pageId: string; removed: boolean }) => Promise<{ ok: true }>;
  answerSuggestion: (answer: {
    suggestionId: string;
    use: boolean;
  }) => Promise<{ pageId: string | null }>;
  /** Asks the writing model; `untitled` names a new page it leaves unnamed. */
  write: (ask: StoryWriteAsk, untitled: string) => Promise<StoryWritten>;
  check: (pageId: string) => Promise<StoryChecked>;
  sayOnPurpose: (said: { projectId: string; said: StoryOnPurpose }) => Promise<{ ok: true }>;
  writer: () => Promise<StoryWriterView>;
  setWriter: (model: StoryModelRef | null) => Promise<StoryWriterView>;
  onChange: (listener: () => void) => () => void;
};
