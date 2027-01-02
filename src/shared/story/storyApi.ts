import type {
  StoryBook,
  StoryBuild,
  StoryChecked,
  StoryModelRef,
  StoryOnPurpose,
  StoryOutline,
  StoryPageSave,
  StorySaved,
  StoryShelf,
  StorySorted,
  StoryTasteAsk,
  StoryTasted,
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
  /** Approves pages and notes that the person wants them in the game; asking the GM is the window's. */
  build: (build: StoryBuild) => Promise<{ saved: boolean }>;
  remove: (page: { pageId: string; removed: boolean }) => Promise<{ ok: true }>;
  answerSuggestion: (answer: {
    suggestionId: string;
    use: boolean;
  }) => Promise<{ pageId: string | null }>;
  /** Asks the writing model; `untitled` names a new page it leaves unnamed. */
  write: (ask: StoryWriteAsk, untitled: string) => Promise<StoryWritten>;
  check: (pageId: string) => Promise<StoryChecked>;
  /** Asks the writing model what must stay true and what a player can find in a page's words. */
  sort: (pageId: string) => Promise<StorySorted>;
  /** The same moment from several models, for the person to pick without the names. */
  taste: (ask: StoryTasteAsk) => Promise<StoryTasted>;
  sayOnPurpose: (said: { projectId: string; said: StoryOnPurpose }) => Promise<{ ok: true }>;
  writer: () => Promise<StoryWriterView>;
  setWriter: (model: StoryModelRef | null) => Promise<StoryWriterView>;
  onChange: (listener: () => void) => () => void;
};
