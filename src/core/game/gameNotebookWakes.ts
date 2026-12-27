/** A page of the game's notebook changed under a helper that works on it (docs/game-notebook.md). */
export type GameNotebookChangedFacts = {
  kind: "game-notebook-changed";
  area: string;
  /** The key of the task that wrote the change. */
  by: string;
  /** One line for each change. */
  lines: string[];
};

export function renderGameNotebookChanged(facts: GameNotebookChangedFacts): string {
  // i18n-exempt: a wake served to the crewmate, never shown to a person
  return `The game's notebook changed under "${facts.area}", which your work touches (written by ${facts.by}):\n${facts.lines.map((line) => `- ${line}`).join("\n")}\nThis is the newest word: keep your work in line with it. If nothing you do is affected, carry on.`;
}
