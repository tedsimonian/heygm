/** A page of the game's notebook, or a file, changed under a helper that works on it (docs/game-notebook.md). */
export type GameNotebookChangedFacts = {
  kind: "game-notebook-changed";
  /** The page that changed; absent when a job's work changed the helper's files and no page. */
  area?: string;
  /** The key of the task that wrote the change. */
  by: string;
  /** One line for each change of the page. */
  lines: string[];
  /** The files and parts the writer's work changed, once that work is in the game. */
  where?: string;
};

export function renderGameNotebookChanged(facts: GameNotebookChangedFacts): string {
  const where = facts.where
    ? // i18n-exempt: a wake served to the helper, never shown to a person
      `${facts.by}'s work is in the game now: ${facts.where}. Your copy does not have it yet.`
    : undefined;
  if (!facts.area)
    // i18n-exempt: a wake served to the helper, never shown to a person
    return `${where} You changed a file it changed too: keep your edits there small, and bring its version in before you finish. If nothing you do is affected, carry on.`;
  // i18n-exempt: a wake served to the helper, never shown to a person
  return `The game's notebook changed under "${facts.area}", which your work touches (written by ${facts.by}):\n${facts.lines.map((line) => `- ${line}`).join("\n")}\n${where ? `${where}\n` : ""}This is the newest word: keep your work in line with it. If nothing you do is affected, carry on.`;
}
